let connected=false,configured=false,amLists=[],amSongs=[],amListIndex=-1,results=[],cloudTitle='',storefront='',progress='',session=0
let remote={paused:true,currentTime:0,duration:0,quality:null},serial=0,requestId=0,pending=new Map()
let native={available:false,loading:true,signedIn:false,name:'',region:''},nativeDevices=null,downloads={}
let downloadRefresh=0
const QUALITIES=[['hires','Hi-Res Lossless','ALAC up to 24-bit / 192 kHz'],['lossless','Lossless','ALAC up to 24-bit / 48 kHz'],['high','High quality','AAC 256 kbps'],['efficient','High efficiency','HE-AAC 64 kbps']]
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(+v)?+v:0))
const SOUND_CLASSIC_BANDS=[60,250,1000,4000,12000]
const SOUND_AURORA_BANDS=[31,63,125,250,500,1000,2000,4000,8000,16000]
const SOUND_CLASSIC_PRESETS={
 flat:{label:'Flat',gains:[0,0,0,0,0]},
 clarity:{label:'Clarity',gains:[1.5,.8,1.2,3.2,2.2]},
 vocals:{label:'Vocals',gains:[-2,-1,3,4,1]},
 bass:{label:'Bass boost',gains:[7,4,1,0,1]},
 old:{label:'Old recordings',gains:[2,0,2,-1,-3]}
}
const SOUND_AURORA_STYLES={
 original:{label:'Aurora 1.0',note:'Warm adaptive tone',intensity:55,bass:60,presence:55,width:55,detail:40},
 adaptive:{label:'Adaptive',note:'Balanced detail and dynamics',intensity:60,bass:58,presence:58,width:60,detail:50},
 reference:{label:'Reference',note:'Narrow, restrained tone',intensity:25,bass:50,presence:50,width:20,detail:30},
 immersive:{label:'Immersive',note:'Wide stereo stage',intensity:70,bass:62,presence:55,width:90,detail:45},
 studio:{label:'Studio',note:'Vocal presence without heavy bass',intensity:55,bass:35,presence:80,width:35,detail:50},
 restore:{label:'Restore',note:'Lift quiet detail and air',intensity:55,bass:55,presence:58,width:50,detail:85},
 impact:{label:'Impact',note:'Full low end and punch',intensity:75,bass:90,presence:55,width:45,detail:40},
 custom:{label:'Custom',note:'Your own Aurora tuning'}
}
function newSoundSettings(){
 return {enabled:false,mode:'classic',compareDry:false,classic:{preset:'clarity',strength:100,bass:0,clarity:0,eq:[0,0,0,0,0]},aurora:{style:'adaptive',intensity:60,bass:58,presence:58,width:60,detail:50,eq:[0,0,0,0,0,0,0,0,0,0]}}
}
function ensureSound(){
 if(!S.sound||typeof S.sound!=='object'){
  const migrated=newSoundSettings()
  if(Array.isArray(S.eq)){migrated.classic.eq=S.eq.slice(0,5).map(v=>clamp(v,-10,10));migrated.enabled=S.eq.some(v=>Math.abs(+v||0)>.001)}
  S.sound=migrated
 }
 const d=S.sound,c=d.classic||{},a=d.aurora||{}
 d.mode=d.mode==='aurora'?'aurora':'classic';d.enabled=!!d.enabled;d.compareDry=!!d.compareDry
 d.classic={preset:SOUND_CLASSIC_PRESETS[c.preset]?c.preset:'clarity',strength:clamp(c.strength??100,0,100),bass:clamp(c.bass??0,-100,100),clarity:clamp(c.clarity??0,-100,100),eq:Array.from({length:5},(_,i)=>clamp(c.eq?.[i]??0,-10,10))}
 d.aurora={style:SOUND_AURORA_STYLES[a.style]?a.style:'adaptive',intensity:clamp(a.intensity??60,0,100),bass:clamp(a.bass??58,0,100),presence:clamp(a.presence??58,0,100),width:clamp(a.width??60,0,100),detail:clamp(a.detail??50,0,100),eq:Array.from({length:10},(_,i)=>clamp(a.eq?.[i]??0,-9,9))}
 return d
}
function classicGains(){
 const d=ensureSound().classic,p=(SOUND_CLASSIC_PRESETS[d.preset]||SOUND_CLASSIC_PRESETS.flat).gains
 return p.map((g,i)=>clamp(g*d.strength/100+(i<2?d.bass*.04:0)+(i>=3?d.clarity*.03:0)+d.eq[i],-12,12))
}
function auroraGains(){
 const d=ensureSound().aurora,scale=d.intensity/55
 const low=(d.bass-50)/50*4.5*scale,pres=(d.presence-50)/50*4*scale,det=(d.detail-40)/60*4*scale
 const tone=[0,0,0,0,0,0,0,0,0,0]
 for(let i=0;i<4;i++)tone[i]+=low*(1-i*.18)
 tone[6]+=pres*.55;tone[7]+=pres;tone[8]+=det*.65;tone[9]+=det
 return tone.map((v,i)=>clamp(v+d.eq[i],-12,12))
}
function auroraWidth(w){return clamp(.4+clamp(w,0,100)*.012,.4,1.6)}
function soundActive(){const d=ensureSound();return d.enabled&&!d.compareDry}
function soundSummary(){
 const d=ensureSound();if(!d.enabled)return 'Sound off';if(d.compareDry)return 'Compare dry'
 return d.mode==='aurora'?'Aurora · '+SOUND_AURORA_STYLES[d.aurora.style].label:'Classic · '+SOUND_CLASSIC_PRESETS[d.classic.preset].label
}
function dspConfig(){
 const d=ensureSound()
 if(!d.enabled||d.compareDry)return {mode:'off',preampDb:0,bands:[]}
 const aurora=d.mode==='aurora',gains=aurora?auroraGains():classicGains(),centers=aurora?SOUND_AURORA_BANDS:SOUND_CLASSIC_BANDS
 const bands=centers.map((hz,i)=>({frequency:hz,q:aurora?1.4:(i==0||i==4?0.8:1),gainDb:gains[i]}))
 const maxGain=Math.max(0,...gains)
 return {mode:aurora?'aurora':'classic',preampDb:+(maxGain? -maxGain*(aurora?.7:1)-.2:0).toFixed(3),bands,width:aurora?auroraWidth(d.aurora.width):1,intensity:aurora?d.aurora.intensity:0}
}
function restoreAppleCache(raw){
 try{
  const cache=typeof raw==='string'?JSON.parse(raw||''):raw
  if(!cache||!Array.isArray(cache.songs)||!Array.isArray(cache.lists))return false
  for(const t of cache.songs)if(t&&t.id)db.set(t.id,t)
  amSongs=cache.songs.map(t=>t.id).filter(Boolean);amLists=cache.lists
  return true
 }catch{return false}
}
function saveAppleCache(){
 try{send('cacheAM:'+JSON.stringify({songs:amSongs.map(id=>db.get(id)).filter(Boolean),lists:amLists}))}catch{}
}
let nativeDspTimer=0
function scheduleNativeDsp(){
 clearTimeout(nativeDspTimer)
 nativeDspTimer=setTimeout(()=>{if(isAM()&&native.signedIn)am('dsp',{dsp:dspConfig()})},120)
}
const am=(cmd,props={})=>send('am:'+JSON.stringify({cmd,...props}))
const isAM=()=>{let t=track();return !!t?.apple||!!t?.nativeLocal}
const media=()=>isAM()?remote:a
function effectiveQuality(){return S.quality||'lossless'}
function wantsBitPerfect(t){if(!S.bitPerfect)return false;if(t?.nativeLocal)return true;return ['lossless','hires'].includes(effectiveQuality())}
function volumeLocked(){return isAM()&&remote.quality?.output?.bitPerfect===true}
const qualityNames={hires:'Hi-Res Lossless',lossless:'Lossless',high:'High quality',efficient:'High efficiency',aac:'AAC',alac:'ALAC'}
function qualityTag(q,rate,bits,codec){
 let name=qualityNames[q]||q||codec||'Audio',r=Number(rate)||0,b=Number(bits)||0
 if((codec||'').toLowerCase()==='alac'&&r){return 'ALAC '+b+'-bit / '+(r/1000).toFixed(r%1000?1:0)+' kHz'}
 return name
}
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
function nativeSection(){
 if(!native.available)return '<p>VelluneHelper.exe is missing from the app folder. Restore it to use native FairPlay playback and downloads.</p>'
 if(native.loading)return '<p>Checking native FairPlay sign-in…</p>'
 if(native.signedIn)return '<p>Signed in as '+esc(native.name||'Apple ID')+(native.region?' · '+esc(native.region):'')+'. Lossless ALAC is decrypted on this PC.</p>'+btn('close','Sign out','nativeLogout()','secondary','Sign out')
 return '<p>Sign in to Apple\'s native FairPlay service to play and download Lossless and Hi-Res Lossless. This is separate from the Apple Music web library sign-in and supports two-factor authentication.</p>'+btn('apple','Sign in','nativeSignIn()','primary','Sign in for FairPlay')
}
function cloudHome(){
 let v=$('view');shown=[]
 let buttons=connected?btn('recent','Refresh','syncAM()','primary','Sync library')+btn('close','Disconnect',"am('forget')",'secondary','Disconnect'):btn('apple','Connect','setupAM()','primary',configured?'Reconnect':'Connect Apple Music')
 let html='<div id=hero><div id=disc></div><div class=cap>Vellune &nbsp; / &nbsp; Apple Music &amp; FairPlay</div><h1>Apple Music</h1><p>'+esc(progress||(connected?amSongs.length+' songs · '+amLists.length+' playlists':'Your library, playlists and queue in Vellune.'))+'</p><div class=line>'+buttons+'</div></div>'
 html+='<div class="line toolbar"><h2>'+(connected?'Library':'Connect your library')+'</h2></div>'
 if(!connected)html+='<p>Sign in with your Apple Music account on Apple\'s own web page. Vellune keeps the web session for library and catalog access, then uses native FairPlay for all Apple Music playback and downloads.</p>'
 else html+=btn('songs','Apple Music songs',"go('amsongs')",'secondary','Songs · '+amSongs.length)+'<div class="line toolbar"><h2>Apple Music playlists</h2></div><div class=groups>'+amLists.map((l,i)=>'<button class=group onclick="openAM('+i+')"><div class=art>'+icon('list')+'</div><b>'+esc(l.attributes?.name||'Playlist')+'</b></button>').join('')+'</div>'
 html+='<div class="line toolbar"><h2>Native FairPlay</h2></div>'+nativeSection()
 if(native.signedIn)html+='<div class="line">'+btn('eq','Sound & quality and downloads','quality()','secondary','Sound & quality')+'</div>'
 v.innerHTML=html
}
function setupAM(){am('connect')}
function nativeSignIn(error=''){
 modal('FairPlay sign-in','<p>Use your Apple ID to let Vellune request native ALAC keys from Apple. Two-factor authentication is supported. Your password goes only to Vellune\'s helper process and Apple over TLS; it is not saved. The native Apple session is stored in the native folder of Vellune\'s active data folder.</p>'+(error?'<p style="color:#ffb6a8">'+esc(error)+'</p>':'')+'<form id=nativeSignInForm><input id=appleId type=email required autocomplete=username placeholder="Apple ID"><input id=applePassword type=password required autocomplete=current-password placeholder="Apple ID password"><button class=primary>Continue</button></form>')
 $('modal').dataset.kind='nativeSignIn'
 $('nativeSignInForm').onsubmit=e=>{
  e.preventDefault();let u=$('appleId').value.trim(),p=$('applePassword').value;$('applePassword').value=''
  if(!u||!p)return;$('modal').close();note('Contacting Apple…');am('nativeLogin',{username:u,password:p})
 }
}
function nativeCode(resent=false){
 modal('Two-factor authentication','<p>'+(resent?'A new code was requested. ':'')+'Enter the verification code Apple sent to your devices.</p><form id=nativeCodeForm><input id=appleCode required inputmode=numeric autocomplete=one-time-code maxlength=8 placeholder="Verification code"><button class=primary>Verify</button></form><div class="line"><button class=secondary onclick="am(\'nativeLoginResend\')">Resend code</button><button onclick="nativeLoginCancel()">Cancel sign-in</button></div>')
 $('modal').dataset.kind='nativeCode'
 $('nativeCodeForm').onsubmit=e=>{e.preventDefault();let code=$('appleCode').value.trim();if(!code)return;$('modal').close();note('Verifying with Apple…');am('nativeLoginCode',{code})}
 $('appleCode').focus()
}
function nativeLoginCancel(){$('modal').close();am('nativeLoginCancel')}
function nativeLogout(){
 if(Object.values(downloads).some(d=>d.state=='downloading'||d.state=='queued')){note('Wait for downloads to finish before signing out.');return}
 if(isAM()){serial++;am('stop')}
 native.signedIn=false;native.name='';native.region='';am('nativeLogout');if(page=='apple')cloudHome();player()
}
function qualityRefresh(){if($('modal').open&&$('modal').dataset.kind=='quality')quality()}
function qualityNow(){
 let q=remote.quality;if(!q?.path)return ''
 let p=q.path,src=q.source||{},out=q.output||{},name=qualityNames[p.quality]||p.quality||'Native audio'
 let delivered=qualityTag(p.quality,src.sampleRate,src.bitDepth,src.codec)
 let output=out.format?('<p><b>Output</b> '+esc((out.backend||'audio')+(out.exclusive?' · exclusive':' · shared'))+' · '+esc(out.format)+' · '+esc(String(out.sampleRate||out.hardwareRate||0))+' Hz'+(out.bitPerfect?' · bit-perfect':'')+'</p>'):''
 let line='<p><b>Now playing</b> '+esc(delivered)+(p.requestedQuality&&p.requestedQuality!=p.quality?' <span class="by">(requested '+esc(qualityNames[p.requestedQuality]||p.requestedQuality)+')</span>':'')+'</p>'+output
 if(p.bitPerfect)line+='<p>Bit-perfect exclusive WASAPI at the source format. Digital volume is fixed at 100%.</p>'
 else if(p.resampled)line+='<p>The Windows audio path is resampling the decoded audio.</p>'
 return line
}
function downloadProgressHtml(){
 let rows=Object.entries(downloads).filter(([,d])=>d.state=='downloading'||d.state=='queued')
 if(!rows.length)return ''
 return '<h3>Downloads in progress</h3>'+rows.map(([id,d])=>'<div style="margin:10px 0"><div class="line"><span class="cut">'+esc(d.title||id)+'</span><div class=spacer></div><span class=by>'+Math.round((d.progress||0)*100)+'%</span></div><div class=progress><span style="width:'+Math.round((d.progress||0)*100)+'%"></span></div></div>').join('')
}
function soundRange(section,key,label,value,min,max,unit=''){
 return '<div class="soundSlider"><div class="line"><span>'+esc(label)+'</span><div class=spacer></div><output>'+esc(value+unit)+'</output></div><input type=range aria-label="'+esc(label)+'" min='+min+' max='+max+' value='+value+' data-unit="'+esc(unit)+'" oninput="setSoundValue(\''+section+'\',\''+key+'\',this.value,this)" onchange="save();player()"></div>'
}
function soundBandRange(section,index,label,value,min,max){
 return '<div class="soundSlider"><div class="line"><span>'+esc(label)+'</span><div class=spacer></div><output>'+esc(value+' dB')+'</output></div><input type=range aria-label="'+esc(label)+'" min='+min+' max='+max+' value='+value+' data-unit=" dB" oninput="setSoundBand(\''+section+'\','+index+',this.value,this)" onchange="save();player()"></div>'
}
function soundPanel(){
 const d=ensureSound(),c=d.classic,a=d.aurora,cls=id=>d.mode===id?'on':''
 let h='<h3>Sound engine</h3><p class=by>Classic and Aurora are Vellune\'s Windows implementations of the two Takt-style engines. Classic shapes tone with EQ and tone controls. Aurora adds adaptive dynamics, stereo width and a 10-band EQ.</p>'
 h+='<div class="line">'+'<button id=soundToggle class="'+(d.enabled?'primary':'secondary')+'" onclick="toggleSound()">'+icon('eq')+'Sound processing: '+(d.enabled?'On':'Off')+'</button>'+'<button id=soundCompare class="secondary '+(d.compareDry?'on':'')+'" onclick="toggleCompareDry()">Compare dry: '+(d.compareDry?'On':'Off')+'</button></div>'
 h+='<div class=groups style="grid-template-columns:1fr 1fr;gap:10px"><button class="choice '+cls('classic')+'" onclick="setSoundMode(\'classic\')"><b>Classic</b><br><span class=by>EQ presets, strength and tone controls</span></button><button class="choice '+cls('aurora')+'" onclick="setSoundMode(\'aurora\')"><b>Aurora</b><br><span class=by>Styles, adaptive dynamics, width and 10-band EQ</span></button></div>'
 if(d.mode==='classic'){
  h+='<h3>Classic tone</h3><div style="display:flex;flex-wrap:wrap;gap:8px">'+Object.entries(SOUND_CLASSIC_PRESETS).map(([key,p])=>'<button class="secondary '+(c.preset===key?'on':'')+'" onclick="setClassicPreset(\''+key+'\')">'+esc(p.label)+'</button>').join('')+'</div>'
  h+=soundRange('classic','strength','Effect strength',c.strength,0,100,'%')
  h+=soundRange('classic','bass','Bass boost',c.bass,-100,100,'%')
  h+=soundRange('classic','clarity','Clarity boost',c.clarity,-100,100,'%')
  h+='<h4>Five-band EQ</h4>'+SOUND_CLASSIC_BANDS.map((hz,i)=>soundBandRange('classic',i,hz+' Hz',c.eq[i],-10,10)).join('')
 }else{
  const style=SOUND_AURORA_STYLES[a.style]
  h+='<h3>Aurora style</h3><div style="display:flex;flex-wrap:wrap;gap:8px">'+Object.entries(SOUND_AURORA_STYLES).map(([key,s])=>'<button class="secondary '+(a.style===key?'on':'')+'" onclick="setAuroraStyle(\''+key+'\')">'+esc(s.label)+'</button>').join('')+'</div><p class=by>'+esc(style.note)+'</p>'
  h+=soundRange('aurora','intensity','Intensity',a.intensity,0,100,'%')
  h+=soundRange('aurora','bass','Fullness / bass',a.bass,0,100,'%')
  h+=soundRange('aurora','presence','Vocal presence',a.presence,0,100,'%')
  h+=soundRange('aurora','width','Stereo width',a.width,0,100,'%')
  h+=soundRange('aurora','detail','Detail',a.detail,0,100,'%')
  h+='<h4>Aurora graphic EQ</h4>'+SOUND_AURORA_BANDS.map((hz,i)=>soundBandRange('aurora',i,hz+' Hz',a.eq[i],-9,9)).join('')
 }
 h+='<p class=by>Bit-perfect exclusive playback bypasses all DSP. Other Apple Music streams use the native DSP path; local files use Web Audio. Sound changes take effect live while a native player is active. Compare dry temporarily bypasses processing.</p>'
 return h
}
function setSoundMode(mode){const d=ensureSound();d.mode=mode==='aurora'?'aurora':'classic';d.enabled=true;save();applySound();quality();player()}
function toggleSound(){const d=ensureSound();d.enabled=!d.enabled;save();applySound();quality();player()}
function toggleCompareDry(){const d=ensureSound();d.compareDry=!d.compareDry;save();applySound();quality();player()}
function setClassicPreset(preset){const d=ensureSound();if(!SOUND_CLASSIC_PRESETS[preset])return;d.mode='classic';d.classic.preset=preset;d.enabled=true;save();applySound();quality();player()}
function setAuroraStyle(style){const d=ensureSound();if(!SOUND_AURORA_STYLES[style])return;d.mode='aurora';d.aurora.style=style;if(style!=='custom'){const s=SOUND_AURORA_STYLES[style];Object.assign(d.aurora,{intensity:s.intensity,bass:s.bass,presence:s.presence,width:s.width,detail:s.detail})}d.enabled=true;save();applySound();quality();player()}
function setSoundValue(section,key,value,input){
 const d=ensureSound(),min=+input.min,max=+input.max
 d[section][key]=clamp(value,min,max);if(section==='aurora')d.aurora.style='custom';d.enabled=true
 let out=input.closest('.soundSlider')?.querySelector('output');if(out)out.textContent=Math.round(+value)+(input.dataset.unit||'');paint(input)
 let b=$('soundToggle');if(b){b.className='primary';b.innerHTML=icon('eq')+'Sound processing: On'}
 applySound();player()
}
function setSoundBand(section,index,value,input){
 const d=ensureSound(),min=+input.min,max=+input.max
 d[section].eq[index]=clamp(value,min,max);if(section==='aurora')d.aurora.style='custom';d.enabled=true
 let out=input.closest('.soundSlider')?.querySelector('output');if(out)out.textContent=Math.round(+value)+' dB';paint(input)
 let b=$('soundToggle');if(b){b.className='primary';b.innerHTML=icon('eq')+'Sound processing: On'}
 applySound();player()
}
function quality(){
 let q=S.quality||'lossless',selected=effectiveQuality(),h='<div id=qualityDialog>'
 if(remote.quality)h+=qualityNow()
 h+='<h3>Apple Music playback</h3>'
 if(!native.available)h+='<p>Native FairPlay is unavailable because VelluneHelper.exe is missing.</p>'
 else if(native.loading)h+='<p>Checking the native FairPlay sign-in…</p>'
 else if(!native.signedIn)h+='<p>Sign in to native FairPlay to play and download Lossless and Hi-Res Lossless.</p>'+btn('apple','Sign in for FairPlay','nativeSignIn()','primary','Sign in for FairPlay')
 else h+='<p>Native FairPlay is signed in'+(native.region?' · '+esc(native.region):'')+'. Quality and output changes apply to the next track.</p>'
 h+=QUALITIES.map(([id,label,detail])=>{let locked=(id=='lossless'||id=='hires')&&!native.signedIn;return '<button class="choice '+(selected==id?'on':'')+'" style="display:block;text-align:left" onclick="chooseQuality(\''+id+'\')"><b>'+esc(label)+'</b>'+(locked?' <span class="by">(requires FairPlay sign-in)</span>':'')+'<br><span class="by">'+esc(detail)+'</span></button>'}).join('')
 if(native.signedIn){
  h+='<h3>Output</h3>'
  if(nativeDevices===null){h+='<p>Loading audio outputs…</p>';am('nativeDevices')}
  else{
   h+='<select id=nativeDevice onchange="setNativeDevice(this.value)" style="width:100%;margin-bottom:12px"><option value="">System default</option>'+nativeDevices.filter(d=>d.exclusive).map(d=>'<option value="'+esc(d.id)+'" '+(S.device==d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
   h+='<button class="secondary '+(S.bitPerfect?'on':'')+'" onclick="toggleBitPerfect()">'+icon('wave')+'Bit-perfect exclusive: '+(S.bitPerfect?'On':'Off')+'</button>'
   h+='<p>A named device uses WASAPI shared mode unless Bit-perfect is On and the delivered track is stereo lossless. Bit-perfect sends decoded ALAC directly to the device at its source rate and depth, with unity volume and no DSP. AAC stays shared. Shared mode can resample to the Windows mix format. If the device or track cannot satisfy bit-perfect, playback reports an error.</p>'
  }
  h+=downloadProgressHtml()
 }else if(Object.keys(downloads).length)h+=downloadProgressHtml()
 h+=soundPanel()
 h+='<h3>Local files</h3><p>Local tracks use the Web Audio path. Apple Music and downloaded ALAC use the native DSP path; bit-perfect exclusive playback bypasses both.</p>'
 h+='<p class="by">Apple decides which rendition is available. A Hi-Res request can fall back; playback and every download display the actual delivered format. DRM-protected audio is decrypted into app data for this PC only; respect Apple\'s terms.</p></div>'
 modal('Sound & quality',h);$('modal').dataset.kind='quality'
}
function sound(){quality()}
function chooseQuality(q){
 if((q=='lossless'||q=='hires')&&!native.signedIn){note('Sign in to native FairPlay for lossless playback.');nativeSignIn();return}
 S.quality=q;save();quality();player()
}
function setNativeDevice(id){S.device=id||'';save();quality()}
function toggleBitPerfect(){S.bitPerfect=!S.bitPerfect;save();quality();player()}
function nativeEvent(m){
 if(m.kind=='native'){
  native=Object.assign(native,m);if(!native.available)native.signedIn=false
  if(page=='apple')cloudHome();player();qualityRefresh();return true
 }
 if(m.kind=='nativeLoginStarted'){note('Contacting Apple…');return true}
 if(m.kind=='native2fa'){nativeCode(m.resent);return true}
 if(m.kind=='nativeLoginDone'){
  if(['nativeSignIn','nativeCode'].includes($('modal').dataset.kind))$('modal').close()
  native.loading=false;note('FairPlay connected.');if(page=='apple')cloudHome();qualityRefresh();player();return true
 }
 if(m.kind=='nativeLoginError'){
  native.loading=false
  if($('modal').dataset.kind=='nativeCode')$('modal').close()
  if(native.available)nativeSignIn(m.text);else note(m.text);return true
 }
 if(m.kind=='nativeDevices'){nativeDevices=Array.isArray(m.devices)?m.devices:[];if(m.error)note(m.error);qualityRefresh();return true}
 if(m.kind=='nativeQuality'){
  if(String(m.serial)!=String(serial))return true
  remote.quality=m;qualityRefresh();player();return true
 }
 if(m.kind=='download'){
  let old=downloads[m.id]||{};downloads[m.id]=Object.assign(old,m)
  if(m.state=='downloading'&&old.state!='downloading')note('Downloading '+m.title+'…')
  if(m.state=='error')note('Download failed: '+m.text,6000)
  if(page=='downloads'){
   if(m.state=='downloading'){
    if(!downloadRefresh)downloadRefresh=setTimeout(()=>{downloadRefresh=0;if(page=='downloads')render()},250)
   }else render()
  }
  qualityRefresh();return true
 }
 if(m.kind=='downloaded'){
  db.set(m.row.id,m.row)
  note('Downloaded '+m.row.title+' · '+qualityTag(m.actualQuality,m.sampleRate,m.bitDepth,m.codec),5000)
  if(page=='downloads'||page=='songs')render()
  qualityRefresh();return true
 }
 return false
}
async function syncAM(){
 let sid=++session;progress='Syncing library…';if(page=='apple')cloudHome()
 try{
  let [songs,lists]=await Promise.all([pages('/v1/me/library/songs?limit=100&include=catalog'),pages('/v1/me/library/playlists?limit=100')])
  if(session!=sid)return
  for(let t of db.values())if(t.apple)t.inLibrary=false
  amSongs=importAM(songs,true);amLists=lists
  if(amListIndex>=amLists.length)amListIndex=-1
  saveAppleCache()
  progress='';note('Synced '+amSongs.length+' songs and '+lists.length+' playlists')
 }catch(e){if(sid==session){progress='Sync failed · try again';note(e.message)}}
  if(sid==session){
   if(!current&&S.idx>=0&&db.has(S.queue[S.idx]))load(S.idx,false)
   else{render();player()}
  }
}
async function openAM(i){
 const l=amLists[i];note('Loading playlist…')
 try{
  let rows=await pages('/v1/me/library/playlists/'+encodeURIComponent(l.id)+'/tracks?limit=100')
  results=importAM(rows);amListIndex=i;cloudTitle=l.attributes.name;go('amresults');note(results.length+' songs')
 }catch(e){note(e.message)}
}
async function searchAM(q){
 if(!connected){go('apple');return}
 try{
  if(!storefront)storefront=(await getApple('/v1/me/storefront')).data[0].id
  let r=await getApple('/v1/catalog/'+storefront+'/search?types=songs&limit=25&term='+encodeURIComponent(q))
  results=importAM(r.results.songs?.data||[]);amListIndex=-1;cloudTitle='Search · '+q;go('amresults')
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
  case 'authExpired':{
   serial++;session++;connected=configured=false;progress=storefront='';amSongs=[];amLists=[];amListIndex=-1;results=[]
   let t=track();if(t&&!t.nativeLocal){serial++;am('stop');remote.paused=true;remote.quality=null;current='';S.idx=-1;a.removeAttribute('src');a.load()}
   for(let [id,t] of db)if(t.apple)db.delete(id)
   S.idx=S.queue.slice(0,S.idx+1).filter(id=>db.has(id)).length-1
   S.queue=S.queue.filter(id=>db.has(id));save();go('apple');player()
   if(m.kind=='authExpired')note(m.text||'Apple Music web session expired. Connect Apple Music again.',7000)
   return}
  case 'status':
   if(!isAM()||String(serial)!=m.serial)return
   let before=remote.paused,oldQuality=remote.quality
   remote={paused:!m.playing,currentTime:m.position,duration:m.duration||track().seconds,quality:oldQuality}
   if(before&&!remote.paused)a.onplaying()
   if(before!=remote.paused)player();else tick();return
  case 'ended':if(isAM()&&String(serial)==m.serial){remote.paused=true;remote.currentTime=remote.duration;a.onended()}return
  case 'appleError':remote.paused=true;remote.quality=null;player();note(m.text,6000);return
 }
}
async function resolveCatalog(t){
 if(t.song)return t.song
 if(t.id.startsWith('am_i.')&&connected){
  try{
   let r=await getApple('/v1/me/library/songs/'+encodeURIComponent(t.id.slice(3))+'?include=catalog')
   let row=r.data?.[0]
   t.song=row?.relationships?.catalog?.data?.[0]?.id||row?.attributes?.playParams?.catalogId||''
  }catch{}
 }
 return t.song||''
}
async function downloadSong(id,quality){
 let t=db.get(id);if(!t)return
 if(!native.available){note('VelluneHelper.exe is missing from the app folder.');return}
 if(!native.signedIn){note('Sign in to native FairPlay to download lossless music.');nativeSignIn();return}
 if(quality!='lossless'&&quality!='hires')return
 let song=await resolveCatalog(t)
 if(!song){note('No Apple catalog match is available for this track.');return}
 if(downloads[song]?.state=='downloading'||downloads[song]?.state=='queued')return note('That song is already downloading.')
 downloads[song]=Object.assign(downloads[song]||{},{state:'queued',id:song,title:t.title,quality})
 am('nativeDownload',{song:String(song),quality,meta:{title:t.title,artist:t.artist,album:t.album,seconds:t.seconds,image:t.image||''}})
}
async function cloudPlay(){
 let t=track();if(!t)return
 let n=++serial
 if(t.nativeLocal){
  remote={paused:true,currentTime:0,duration:t.seconds||0,quality:null}
  let bp=wantsBitPerfect(t)
  am('playfile',{serial:String(n),id:t.id,volume:String(bp?1:(a.muted?0:a.volume)),device:S.device||'',bitPerfect:bp,dsp:dspConfig()});return
 }
 if(!connected)return go('apple')
 if(!t.song)await resolveCatalog(t)
 if(n!==serial||t!==track()||!connected)return
 if(!t.song)return note('No Apple catalog match for this track.')
 if(!native.available){note('VelluneHelper.exe is missing. Native FairPlay is required for Apple Music playback.');return}
 if(!native.signedIn){note('Sign in to native FairPlay to play Apple Music.');nativeSignIn();return}
 remote={paused:true,currentTime:0,duration:t.seconds||0,quality:null}
 let bp=wantsBitPerfect(t)
 am('play',{serial:String(n),song:String(t.song),quality:effectiveQuality(),device:S.device||'',bitPerfect:bp,volume:String(bp?1:(a.muted?0:a.volume)),dsp:dspConfig()})
}
function seekTo(t){if(isAM())am('seek',{seconds:String(t)});else a.currentTime=t}
function cloudVolume(){
 if(!isAM())return
 if(volumeLocked())return
 am('volume',{volume:String(a.muted?0:a.volume)})
}
