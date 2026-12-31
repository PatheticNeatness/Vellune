let connected=false,configured=false,amLists=[],amSongs=[],results=[],cloudTitle='',storefront='',progress='',session=0
let remote={paused:true,currentTime:0,duration:0},serial=0,requestId=0,pending=new Map()
const am=(cmd,props={})=>send('am:'+JSON.stringify({cmd,...props})),isAM=()=>!!track()?.apple
const media=()=>isAM()?remote:a
function getApple(path){
 return new Promise((resolve,reject)=>{
  const id=String(++requestId)
  pending.set(id,{resolve,reject})
  am('get',{path,id})
  setTimeout(()=>{if(pending.delete(id))reject(Error('Apple Music request timed out.'))},35000)
 })
}
async function pages(path){
 let data=[],seen=new Set(),sid=session
 while(path&&!seen.has(path)){
 seen.add(path);let r=await getApple(path)
 if(sid!==session)throw Error('Session changed.')
 data.push(...r.data);path=r.next
 }
 return data
}
function importAM(rows,library=false){
 let ids=[]
 for(let item of rows){
 if(!['library-songs','songs'].includes(item.type))continue
 let x=item.attributes||{},cat=item.type=='songs'?item.id:x.playParams?.catalogId||item.relationships?.catalog?.data?.[0]?.id
 let id='am_'+item.id
 let url=x.artwork?.url?.replace('{w}','256').replace('{h}','256')
 if(url&&!/^https:\/\/[\w.-]+\.mzstatic\.com\//i.test(url))url=null
 db.set(id,{id,apple:true,inLibrary:library||db.get(id)?.inLibrary,song:cat||db.get(id)?.song,title:x.name||'Untitled',artist:x.artistName||'Unknown artist',album:x.albumName||'Unknown album',seconds:(x.durationInMillis||0)/1000,image:url})
 ids.push(id)
 }
 return ids
}
function cloudHome(){
 let v=$('view')
 shown=[]
 let buttons=connected?btn('recent','Refresh','syncAM()','primary','Sync library')+btn('close','Disconnect',"am('forget')",'secondary','Disconnect'):btn('apple','Connect','setupAM()','primary',configured?'Reconnect':'Connect Apple Music')
 v.innerHTML='<div id=hero><div id=disc></div><div class=cap>Vellune &nbsp; / &nbsp; MusicKit</div><h1>Apple Music</h1><p>'+esc(progress||(connected?amSongs.length+' songs · '+amLists.length+' playlists':'Your library, playlists and queue in Vellune.'))+'</p><div class=line>'+buttons+'</div></div><div class="line toolbar"><h2>'+(connected?'Library':'Connect your library')+'</h2></div>'
 if(!connected){
 v.innerHTML+='<p>Use an Apple Music developer token and sign in with Apple. Your account stays with Apple.</p><p>MusicKit handles protected playback. Lossless streaming is unavailable in this player.</p>'+(configured?'<button onclick="setupAM(true)">Replace developer token</button><button onclick="am(\'forget\')">Forget token</button>':'')
 return
 }
 v.innerHTML+=btn('songs','Apple Music songs',"go('amsongs')",'secondary','Songs · '+amSongs.length)+'<div class="line toolbar"><h2>Apple Music playlists</h2></div><div class=groups>'+amLists.map((l,i)=>'<button class=group onclick="openAM('+i+')"><div class=art>'+icon('list')+'</div><b>'+esc(l.attributes?.name||'Playlist')+'</b></button>').join('')+'</div>'
}
function setupAM(change=false){
 if(configured&&!change)return am('connect',{token:''})
 modal('Connect Apple Music','<p>Enter a signed Apple Music developer token (JWT). Vellune stores it using Windows data protection. Never enter your private key or Apple password here.</p><form id=auth><input type=password required autocomplete=off id=jwt placeholder="Developer token"><button class=primary>Continue to Apple</button></form>')
 $('auth').onsubmit=e=>{e.preventDefault();let token=$('jwt').value.trim();$('jwt').value='';$('modal').close();am('connect',{token})}
}
async function syncAM(){
 let sid=++session;progress='Syncing library…';if(page=='apple')cloudHome()
 try{
 let [songs,lists]=await Promise.all([pages('/v1/me/library/songs?limit=100&include=catalog'),pages('/v1/me/library/playlists?limit=100')])
 if(session!=sid)return
 for(let t of db.values())if(t.apple)t.inLibrary=false
 amSongs=importAM(songs,true);amLists=lists
 progress='';note('Synced '+amSongs.length+' songs and '+lists.length+' playlists')
 }catch(e){if(sid==session){progress='Sync failed · try again';note(e.message)}}
 if(sid==session)render()
}
async function openAM(i){
 const l=amLists[i];note('Loading playlist…')
 try{
 let rows=await pages('/v1/me/library/playlists/'+encodeURIComponent(l.id)+'/tracks?limit=100')
 results=importAM(rows);cloudTitle=l.attributes.name;go('amresults');note(results.length+' songs')
 }catch(e){note(e.message)}
}
async function searchAM(q){
 if(!connected){go('apple');return}
 try{
 if(!storefront)storefront=(await getApple('/v1/me/storefront')).data[0].id
 let r=await getApple('/v1/catalog/'+storefront+'/search?types=songs&limit=25&term='+encodeURIComponent(q))
 results=importAM(r.results.songs?.data||[]);cloudTitle='Search · '+q;go('amresults')
 }catch(e){note(e.message)}
}
function cloudEvent(m){
 switch(m.kind){
 case 'response':{
 let p=pending.get(m.id);if(!p)return
 pending.delete(m.id)
 try{if(m.error)throw Error(m.error);p.resolve(JSON.parse(m.body))}catch(e){p.reject(e)}return}
 case 'connected':connected=configured=true;go('apple');syncAM();return
 case 'disconnected':
 serial++;
 session++;connected=configured=false;progress=storefront='';amSongs=[];amLists=[];results=[]
 if(isAM()){current='';S.idx=-1;a.removeAttribute('src');a.load()}
 for(let [id,t] of db)if(t.apple)db.delete(id)
 S.idx=S.queue.slice(0,S.idx+1).filter(id=>db.has(id)).length-1
 S.queue=S.queue.filter(id=>db.has(id));save();go('apple');player();return
 case 'status':
 if(!isAM()||String(serial)!=m.serial)return
 let before=remote.paused;remote={paused:!m.playing,currentTime:m.position,duration:m.duration||track().seconds}
 if(before&&!remote.paused)a.onplaying()
 if(before!=remote.paused)player();else tick();return
 case 'ended':if(isAM()&&String(serial)==m.serial){remote.paused=true;a.onended()}return
 case 'kitError':remote.paused=true;player();note(m.text);return
 }
}
function quality(){
 modal('Audio quality','<h3>Apple Music</h3><p>Vellune requests the High setting from MusicKit when available. Apple selects the delivered stream. Vellune cannot verify the output bitrate or provide FairPlay lossless playback on Windows.</p><h3>Local music</h3><p>Play your own FLAC or WAV files with the five-band equalizer. Windows audio settings can affect output.</p>'+btn('eq','Equalizer','sound()','secondary','Equalizer'))
}
async function cloudPlay(){
 if(!connected)return go('apple')
 let t=track(),n=++serial
 if(!t.song&&t.id.startsWith('am_i.')){
 try{
 let r=await getApple('/v1/me/library/songs/'+encodeURIComponent(t.id.slice(3))+'?include=catalog')
 t.song=r.data[0]?.relationships?.catalog?.data?.[0]?.id
 }catch{}
 }
 if(n!==serial||t!==track()||!connected)return
 if(!t.song)return note('No Apple catalog match for this track.')
 remote={paused:true,currentTime:0,duration:track().seconds}
 am('play',{serial:String(n),song:String(track().song),volume:String(a.muted?0:a.volume)})
}
function seekTo(t){if(isAM())am('seek',{seconds:String(t)});else a.currentTime=t}
function cloudVolume(){if(isAM())am('volume',{volume:String(a.muted?0:a.volume)})}

