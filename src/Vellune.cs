using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Threading;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Security.Cryptography;
using System.Text;
using System.Net;
using System.Net.Http;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;
using System.Diagnostics;

class Track {
 public string id,title,artist,album,path,lyrics,image,song;
 public string codec,actualQuality,artistId,albumId;
 public double seconds;
 public long stamp,bytes;
 public int sampleRate,bitDepth,bitRate,trackNumber,discNumber;
 public bool cover,nativeLocal;
}
partial class Vellune:Form {
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int k,ref int v,int len);
 [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int cmd);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 static Mutex appMutex;
 static bool appMutexOwned,appMutexReady;
 static string activeLogPath;
 static string AppDir {get{return AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar,Path.AltDirectorySeparatorChar);}}
 static string ExePath {get{return Environment.ProcessPath??Application.ExecutablePath;}}
 static readonly JsonSerializerOptions JsonOpts=new JsonSerializerOptions{
  IncludeFields=true,
  PropertyNameCaseInsensitive=true,
  NumberHandling=JsonNumberHandling.AllowReadingFromString
 };
 static string ToJson(object value){return JsonSerializer.Serialize(value,JsonOpts);}
 static T FromJson<T>(string raw){return JsonSerializer.Deserialize<T>(raw,JsonOpts);}
 static object ConvertJsonElement(JsonElement el){
  switch(el.ValueKind){
   case JsonValueKind.Object:
    var dict=new Dictionary<string,object>(StringComparer.Ordinal);
    foreach(var prop in el.EnumerateObject())dict[prop.Name]=ConvertJsonElement(prop.Value);
    return dict;
   case JsonValueKind.Array:
    var list=new List<object>();
    foreach(var item in el.EnumerateArray())list.Add(ConvertJsonElement(item));
    return list.ToArray();
   case JsonValueKind.String:return el.GetString();
   case JsonValueKind.True:return true;
   case JsonValueKind.False:return false;
   case JsonValueKind.Number:
    long l;
    if(el.TryGetInt64(out l))return l;
    return el.GetDouble();
   default:return null;
  }
 }
 static object ParseJsonObject(string raw){
  if(String.IsNullOrWhiteSpace(raw))return null;
  using(var doc=JsonDocument.Parse(raw))return ConvertJsonElement(doc.RootElement);
 }
 static Dictionary<string,object> ParseJsonDict(string raw){
  return ParseJsonObject(raw) as Dictionary<string,object>;
 }
 static readonly HttpClient sharedHttp=CreateHttpClient();
 static HttpClient CreateHttpClient(){
  var handler=new SocketsHttpHandler{
   AutomaticDecompression=DecompressionMethods.All,
   AllowAutoRedirect=true,
   MaxConnectionsPerServer=32,
   PooledConnectionLifetime=TimeSpan.FromMinutes(10),
   ConnectTimeout=TimeSpan.FromSeconds(10)
  };
  var c=new HttpClient(handler){
   Timeout=TimeSpan.FromSeconds(18),
   DefaultRequestVersion=HttpVersion.Version20,
   DefaultVersionPolicy=HttpVersionPolicy.RequestVersionOrLower
  };
  try{c.DefaultRequestHeaders.UserAgent.ParseAdd("Vellune/0.8.3 (https://github.com/PatheticNeatness/Vellune)");}catch{}
  return c;
 }
 [STAThread] static void Main(){
  try{
   try{
    appMutex=new Mutex(false,InstanceMutexName());
    appMutexReady=true;
    try{appMutexOwned=appMutex.WaitOne(0);}catch(AbandonedMutexException){appMutexOwned=true;}
   }catch(Exception ex){LogStartup(ex);}
   if(appMutexReady&&!appMutexOwned){ActivateExistingInstance();return;}
   Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
   Application.EnableVisualStyles();
   Application.SetCompatibleTextRenderingDefault(false);
   Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
   Application.ThreadException+=(s,e)=>LogStartup(e.Exception);
   AppDomain.CurrentDomain.UnhandledException+=(s,e)=>LogStartup(e.ExceptionObject as Exception);
   Application.Run(new Vellune());
  }catch(Exception ex){LogStartup(ex);MessageBox.Show("Vellune could not start.\n"+ex.Message);}
  finally{
   if(appMutexReady){
    if(appMutexOwned){try{appMutex.ReleaseMutex();}catch{}}
    try{appMutex.Dispose();}catch{}
    appMutex=null;appMutexReady=false;appMutexOwned=false;
   }
  }
 }
 static string InstanceMutexName(){
  string material=(testingFlag()?"selftest|":"release|")+Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)+"|"+(Environment.UserName??"");
  using(var sha=SHA256.Create()){
   byte[] hash=sha.ComputeHash(Encoding.UTF8.GetBytes(material));
   return "Local\\Vellune."+BitConverter.ToString(hash).Replace("-","").Substring(0,24);
  }
 }
 static bool testingFlag(){return Environment.GetEnvironmentVariable("VELLUNE_SELFTEST")=="1";}
 static void ActivateExistingInstance(){
  try{
   foreach(var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(ExePath))){
    try{
     IntPtr h=p.MainWindowHandle;
     if(h!=IntPtr.Zero){ShowWindowAsync(h,9);SetForegroundWindow(h);break;}
    }finally{p.Dispose();}
   }
  }catch{}
 }
 static void LogStartup(Exception ex){
  if(ex==null)return;
  LogStartupText(ex.ToString());
 }
 static void LogStartupText(string text){
  try{
   string path=activeLogPath;
   if(String.IsNullOrEmpty(path))path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows","crash.log");
   Directory.CreateDirectory(Path.GetDirectoryName(path));
   File.AppendAllText(path,DateTime.UtcNow.ToString("o")+" "+text+"\r\n\r\n");
  }catch{}
 }
 static bool CanWriteDirectory(string path){
  try{
   Directory.CreateDirectory(path);
   string probe=Path.Combine(path,".write-test-"+Guid.NewGuid().ToString("N"));
   using(var f=new FileStream(probe,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.WriteByte(0);}
   File.Delete(probe);
   return true;
  }catch{return false;}
 }
 static string Sha256Hex(string input){
  using(var sha=SHA256.Create()){
   byte[] hash=sha.ComputeHash(Encoding.UTF8.GetBytes(input??""));
   return BitConverter.ToString(hash).Replace("-","").ToLowerInvariant();
  }
 }
 static string SafeCacheFileName(string key){
  string clean=key??"";
  var sb=new StringBuilder(clean.Length);
  for(int i=0;i<clean.Length;i++){
   char ch=clean[i];
   if((ch>='a'&&ch<='z')||(ch>='A'&&ch<='Z')||(ch>='0'&&ch<='9')||ch=='.'||ch=='_'||ch=='-')sb.Append(ch);
   else sb.Append('_');
  }
  string s=sb.ToString();
  if(s.Length==0||s.Length>88||s!=clean){
   string prefix=s.Length>48?s.Substring(0,48):s;
   return prefix+"_"+Sha256Hex(clean).Substring(0,16)+".json";
  }
  return s+".json";
 }
 WebView2 home=new WebView2(),apple;
 Panel cloud=new Panel();
 string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows");
 Dictionary<string,Track> tracks=new Dictionary<string,Track>();
 readonly object cacheIoLock=new object();
 bool busy,testing=Environment.GetEnvironmentVariable("VELLUNE_SELFTEST")=="1";
 CoreWebView2Environment env;
 bool webProfileFallback;
 string startupStage="starting";
 bool loggedProfileOverride;
 bool isFullScreen;
 FormBorderStyle prevBorderStyle=FormBorderStyle.Sizable;
 FormWindowState prevWindowState=FormWindowState.Normal;
 Rectangle prevBounds;
 const string url="https://desktop.sonora.invalid/";
 string CacheDir {get{return Path.Combine(root,"cache");}}
 string ArtCacheDir {get{return Path.Combine(root,"artcache");}}
 string LyricsCacheDir {get{return Path.Combine(root,"cache","lyrics");}}
 Vellune(){
  if(testing){
   root=Path.Combine(AppDir,Environment.GetEnvironmentVariable("VELLUNE_EMPTY")=="1"?"empty":"test");
  }else{
   string preferred=Environment.GetEnvironmentVariable("VELLUNE_DATA_DIR");
   if(String.IsNullOrEmpty(preferred))preferred=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows");
   if(!CanWriteDirectory(preferred)){
    string portable=Path.Combine(AppDir,"VelluneData");
    if(CanWriteDirectory(portable))preferred=portable;
    else{
     string temporary=Path.Combine(Path.GetTempPath(),"VelluneData");
     if(CanWriteDirectory(temporary))preferred=temporary;
    }
   }
   root=preferred;
  }
  Directory.CreateDirectory(root);
  activeLogPath=Path.Combine(root,"crash.log");
  Text="Vellune"; Icon=Icon.ExtractAssociatedIcon(ExePath);
  BackColor=Color.FromArgb(15,14,19); MinimumSize=new Size(880,620); Size=new Size(1280,840);
  using(var g=CreateGraphics()){
   float scale=g.DpiX/96f;
   var area=Screen.PrimaryScreen.WorkingArea;
   MinimumSize=new Size(Math.Min(area.Width,(int)(880*scale)),Math.Min(area.Height,(int)(620*scale)));
   Size=new Size(Math.Min(area.Width,(int)(1280*scale)),Math.Min(area.Height,(int)(840*scale)));
  }
  StartPosition=FormStartPosition.CenterScreen;
  home.Dock=cloud.Dock=DockStyle.Fill; home.DefaultBackgroundColor=BackColor;
  Controls.Add(home);Controls.Add(cloud);cloud.Visible=false;
  Shown+=async (s,e)=>{
   int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);
   TestLog("window shown");
   try{
    await StartWebView();
    var web=home.CoreWebView2;
    web.Settings.AreDefaultContextMenusEnabled=false;
    web.NavigationStarting+=(o,a)=>a.Cancel=a.Uri!=url;
    web.AddWebResourceRequestedFilter(url+"*",CoreWebView2WebResourceContext.All);
    web.WebResourceRequested+=Serve;
    web.WebMessageReceived+=(o,a)=>{if(a.Source==url)MessageFromPage(a.TryGetWebMessageAsString());};
    if(testing){
     web.NavigationCompleted+=(o,a)=>TestLog("navigation "+(a.IsSuccess?"ok":"failed "+a.WebErrorStatus));
     web.ProcessFailed+=(o,a)=>TestLog("webview process failed "+a.ProcessFailedKind);
    }
    TestLog("navigating");
    web.Navigate(url);
   }catch(Exception ex){
    LogStartup(ex);
    try{LogStartupText("WebView2 runtime "+CoreWebView2Environment.GetAvailableBrowserVersionString());}catch{}
    string hint="Check Microsoft Edge WebView2 Runtime.";
    string logPath=activeLogPath??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows","crash.log");
    var com=ex as COMException;
    if(com!=null&&com.HResult==unchecked((int)0x800700AA)){
     hint="WebView2 could not start a controller with a fresh profile. Close other Vellune or Sonora windows and check "+logPath+"; if it persists, repair or reinstall Microsoft Edge WebView2 Runtime.";
    }
    MessageBox.Show("Could not start Vellune while "+startupStage+". "+hint+"\n"+ex.Message+"\n\nDetails: "+logPath);
    Close();
   }
  };
 }
 void ToggleFullScreenWindow(bool? forceState=null){
  bool want=forceState.HasValue?forceState.Value:!isFullScreen;
  if(want==isFullScreen)return;
  if(want){
   prevBorderStyle=FormBorderStyle;
   prevWindowState=WindowState;
   prevBounds=Bounds;
   FormBorderStyle=FormBorderStyle.None;
   WindowState=FormWindowState.Normal;
   Bounds=Screen.FromHandle(Handle).Bounds;
   isFullScreen=true;
  }else{
   FormBorderStyle=prevBorderStyle;
   WindowState=prevWindowState;
   if(prevWindowState==FormWindowState.Normal&&prevBounds.Width>0&&prevBounds.Height>0)Bounds=prevBounds;
   isFullScreen=false;
  }
  Send(new{kind="fullscreen",active=isFullScreen});
 }
 WebView2 NewHome(){
  var v=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
  Controls.Add(v);Controls.SetChildIndex(v,0);
  return v;
 }
 void ReplaceHome(){
  try{Controls.Remove(home);home.Dispose();}catch{}
  home=NewHome();
 }
 async Task<CoreWebView2Environment> TryCreateWebEnvironment(string folder,int attempts){
  string inherited=Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER");
  if(!loggedProfileOverride&&!String.IsNullOrEmpty(inherited)){
   loggedProfileOverride=true;
   LogStartupText("WEBVIEW2_USER_DATA_FOLDER was inherited as "+inherited+"; Vellune is overriding it per profile.");
  }
  Environment.SetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER",folder,EnvironmentVariableTarget.Process);
  Exception lastBusy=null;
  for(int attempt=0;attempt<attempts;attempt++){
   try{
    var created=await CoreWebView2Environment.CreateAsync(null,folder);
    try{
     string actual=created.UserDataFolder;
     if(!String.IsNullOrEmpty(actual)&&!String.Equals(Path.GetFullPath(actual),Path.GetFullPath(folder),StringComparison.OrdinalIgnoreCase))
      LogStartupText("WebView2 used user data folder "+actual+" instead of "+folder+".");
    }catch{}
    return created;
   }
   catch(COMException ex){
    if(ex.HResult!=unchecked((int)0x800700AA))throw;
    lastBusy=ex;
   }
   if(attempt+1<attempts)await Task.Delay(400);
  }
  throw lastBusy;
 }
 async Task StartWebView(){
  string[] profiles={
   Path.Combine(root,"Web"),
   Path.Combine(root,"WebFallback"),
   Path.Combine(root,"WebTemporary-"+Guid.NewGuid().ToString("N"))
  };
  Exception lastBusy=null;
  for(int p=0;p<profiles.Length;p++){
   if(p>0)webProfileFallback=true;
   string label=Path.GetFileName(profiles[p]);
   startupStage="creating the WebView2 environment ("+label+")";
   try{env=await TryCreateWebEnvironment(profiles[p],p==0?5:p==1?3:1);}
   catch(COMException ex){
    if(ex.HResult!=unchecked((int)0x800700AA))throw;
    lastBusy=ex;
    LogStartupText("WebView2 environment creation stayed busy for "+label+".");
    continue;
   }
   startupStage="creating the WebView2 controller ("+label+")";
   try{
    await home.EnsureCoreWebView2Async(env);
    TestLog("using webview profile "+label);
    return;
   }catch(COMException ex){
    if(ex.HResult!=unchecked((int)0x800700AA))throw;
    lastBusy=ex;
    LogStartupText("WebView2 controller creation stayed busy for "+label+".");
    ReplaceHome();
   }
  }
  throw lastBusy??new COMException("WebView2 remained busy after all profile attempts.",unchecked((int)0x800700AA));
 }
 void TestLog(string text){
  if(!testing)return;
  try{File.AppendAllText(Path.Combine(root,"log.txt"),text+"\n");}catch{}
 }
 static string DetectImageMime(byte[] bytes){
  if(bytes!=null&&bytes.Length>=12){
   if(bytes[0]==0xFF&&bytes[1]==0xD8&&bytes[2]==0xFF)return "image/jpeg";
   if(bytes[0]==0x89&&bytes[1]==0x50&&bytes[2]==0x4E&&bytes[3]==0x47)return "image/png";
   if(bytes[0]==0x52&&bytes[1]==0x49&&bytes[2]==0x46&&bytes[3]==0x46&&bytes[8]==0x57&&bytes[9]==0x45&&bytes[10]==0x42&&bytes[11]==0x50)return "image/webp";
   if(bytes[0]==0x47&&bytes[1]==0x49&&bytes[2]==0x46)return "image/gif";
   if(bytes[4]==0x66&&bytes[5]==0x74&&bytes[6]==0x79&&bytes[7]==0x70)return "image/avif";
  }
  return "";
 }
 static string ParseQueryParam(string query,string key){
  if(String.IsNullOrEmpty(query))return "";
  string q=query.StartsWith("?")?query.Substring(1):query;
  foreach(string pair in q.Split('&')){
   int eq=pair.IndexOf('=');
   if(eq<=0)continue;
   if(String.Equals(Uri.UnescapeDataString(pair.Substring(0,eq)),key,StringComparison.OrdinalIgnoreCase)){
    return Uri.UnescapeDataString(pair.Substring(eq+1));
   }
  }
  return "";
 }
 void ServeCachedImage(CoreWebView2WebResourceRequestedEventArgs e,Uri reqUri){
  string target=ParseQueryParam(reqUri.Query,"u");
  string safe=SafeImageUrl(target);
  if(String.IsNullOrEmpty(safe)){
   e.Response=env.CreateWebResourceResponse(null,400,"Bad Request","");
   return;
  }
  string hash=Sha256Hex(safe);
  string cacheFile=Path.Combine(ArtCacheDir,hash+".img");
  try{
   if(File.Exists(cacheFile)){
    byte[] cached=File.ReadAllBytes(cacheFile);
    string mime=DetectImageMime(cached);
    if(cached.Length>0&&mime.Length>0){
     e.Response=env.CreateWebResourceResponse(new MemoryStream(cached),200,"OK","Content-Type: "+mime+"\r\nContent-Length: "+cached.Length+"\r\nCache-Control: public, max-age=604800\r\nAccess-Control-Allow-Origin: *");
     return;
    }
    try{File.Delete(cacheFile);}catch{}
   }
  }catch{}
  var deferral=e.GetDeferral();
  Task.Run(async ()=>{
   byte[] data=null;
   string mime="image/jpeg";
   try{
    using(var req=new HttpRequestMessage(HttpMethod.Get,safe)){
     req.Headers.TryAddWithoutValidation("Accept","image/webp,image/png,image/jpeg,image/*,*/*;q=0.8");
     using(var resp=await sharedHttp.SendAsync(req)){
      if(resp.IsSuccessStatusCode){
       byte[] raw=await resp.Content.ReadAsByteArrayAsync();
       string detected=DetectImageMime(raw);
       string ct=resp.Content.Headers.ContentType!=null?(resp.Content.Headers.ContentType.MediaType??""):"";
       if(raw!=null&&raw.Length>0&&raw.Length<12*1024*1024&&(detected.Length>0||ct.StartsWith("image/",StringComparison.OrdinalIgnoreCase))){
        data=raw;
        mime=detected.Length>0?detected:(ct.Length>0?ct:"image/jpeg");
        try{
         Directory.CreateDirectory(ArtCacheDir);
         string tmp=cacheFile+"."+Guid.NewGuid().ToString("N")+".tmp";
         File.WriteAllBytes(tmp,data);
         if(File.Exists(cacheFile))File.Replace(tmp,cacheFile,null);
         else File.Move(tmp,cacheFile);
        }catch{}
       }else{
        TestLog("img bad payload ct="+ct+" len="+(raw==null?0:raw.Length)+" "+safe);
       }
      }else{
       TestLog("img http "+(int)resp.StatusCode+" "+safe);
      }
     }
    }
   }catch(Exception ex){
    TestLog("img err "+ex.GetType().Name+": "+ex.Message);
   }
   Action finish=()=>{
    try{
     if(data!=null&&data.Length>0&&env!=null){
      e.Response=env.CreateWebResourceResponse(new MemoryStream(data),200,"OK","Content-Type: "+mime+"\r\nContent-Length: "+data.Length+"\r\nCache-Control: public, max-age=604800\r\nAccess-Control-Allow-Origin: *");
     }else if(env!=null){
      e.Response=env.CreateWebResourceResponse(null,404,"Missing","");
     }
    }catch{}
    finally{try{deferral.Complete();}catch{}}
   };
   try{
    if(!IsDisposed&&IsHandleCreated)BeginInvoke(finish);
    else deferral.Complete();
   }catch{try{deferral.Complete();}catch{}}
  });
 }
 void Serve(object sender,CoreWebView2WebResourceRequestedEventArgs e){
  try{
   var reqUri=new Uri(e.Request.Uri);
   string p=reqUri.AbsolutePath.Trim('/');
   if(p=="icon.png"){e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("icon.png"),200,"OK","Content-Type: image/png");return;}
   if(p=="styles.css"){e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("styles.css"),200,"OK","Content-Type: text/css; charset=utf-8");return;}
   if(p=="music.js"){e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("music.js"),200,"OK","Content-Type: application/javascript; charset=utf-8");return;}
   if(p=="player.js"){e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("player.js"),200,"OK","Content-Type: application/javascript; charset=utf-8");return;}
   if(p==""){
    var page=typeof(Vellune).Assembly.GetManifestResourceStream("index.html");
    e.Response=env.CreateWebResourceResponse(page,200,"OK","Content-Type: text/html; charset=utf-8");return;
   }
   if(p=="img"){ServeCachedImage(e,reqUri);return;}
   var parts=p.Split('/');
   if(parts.Length<2){e.Response=env.CreateWebResourceResponse(null,404,"Missing","");return;}
   Track t=tracks[parts[1]];
   if(parts[0]=="art"){
    e.Response=env.CreateWebResourceResponse(new MemoryStream(File.ReadAllBytes(Path.Combine(root,t.id+".jpg"))),200,"OK","Content-Type: image/jpeg\r\nCache-Control: public, max-age=86400");return;
   }
   var f=File.Open(t.path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);
   string ext=Path.GetExtension(t.path).ToLower().Substring(1);
   string mime=ext=="m4a"?"mp4":ext=="mp3"?"mpeg":ext;
   string range=e.Request.Headers.Contains("Range")?e.Request.Headers.GetHeader("Range"):"";
   long start=0;
   bool partial=range.StartsWith("bytes=")&&long.TryParse(range.Substring(6).Split('-')[0],out start);
   if(start<0||start>=f.Length){f.Dispose();throw new IOException();}
   f.Position=start;
   string headers="Content-Type: audio/"+mime+"\r\nAccept-Ranges: bytes\r\nContent-Length: "+(f.Length-start);
   if(partial)headers+="\r\nContent-Range: bytes "+start+"-"+(f.Length-1)+"/"+f.Length;
   e.Response=env.CreateWebResourceResponse(f,partial?206:200,partial?"Partial Content":"OK",headers);
  }catch{e.Response=env.CreateWebResourceResponse(null,404,"Missing","");}
 }
 void Send(object data){
  if(home.IsDisposed)return;
  if(home.InvokeRequired){
   try{home.BeginInvoke(new Action(()=>Send(data)));}catch{}
   return;
  }
  try{if(home.CoreWebView2!=null)home.CoreWebView2.PostWebMessageAsJson(ToJson(data));}catch{}
 }
 void Save(string name,string data){
  lock(cacheIoLock){
   string dest=Path.Combine(root,name+".json");
   string tmp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
   File.WriteAllText(tmp,data,Encoding.UTF8);
   if(File.Exists(dest))File.Replace(tmp,dest,null);else File.Move(tmp,dest);
  }
 }
 string LoadData(string name,string fallback){
  try{return File.ReadAllText(Path.Combine(root,name+".json"),Encoding.UTF8);}catch{return fallback;}
 }
 string ReadCacheEntry(string key){
  try{
   string path=Path.Combine(CacheDir,SafeCacheFileName(key));
   if(!File.Exists(path))return "";
   return File.ReadAllText(path,Encoding.UTF8);
  }catch{return "";}
 }
 void WriteCacheEntry(string key,string data){
  lock(cacheIoLock){
   try{
    Directory.CreateDirectory(CacheDir);
    string dest=Path.Combine(CacheDir,SafeCacheFileName(key));
    string tmp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
    File.WriteAllText(tmp,data??"",Encoding.UTF8);
    if(File.Exists(dest))File.Replace(tmp,dest,null);else File.Move(tmp,dest);
   }catch{}
  }
 }
 static long DirBytes(string dir,out int count){
  count=0;
  long total=0;
  try{
   if(!Directory.Exists(dir))return 0;
   foreach(string f in Directory.GetFiles(dir,"*",SearchOption.AllDirectories)){
    try{total+=new FileInfo(f).Length;count++;}catch{}
   }
  }catch{}
  return total;
 }
 object ComputeCacheStats(){
  int cacheFiles,artFiles,dlCount=0;
  long cacheBytes=DirBytes(CacheDir,out cacheFiles);
  try{string lib=Path.Combine(root,"apple-library.json");if(File.Exists(lib)){cacheBytes+=new FileInfo(lib).Length;cacheFiles++;}}catch{}
  long artBytes=DirBytes(ArtCacheDir,out artFiles);
  long dlBytes=0;
  foreach(var t in tracks.Values){
   if(t.nativeLocal){
    dlCount++;
    try{if(t.bytes>0)dlBytes+=t.bytes;else if(File.Exists(t.path))dlBytes+=new FileInfo(t.path).Length;}catch{}
   }
  }
  return new{
   cacheFiles=cacheFiles,
   cacheBytes=cacheBytes,
   artFiles=artFiles,
   artBytes=artBytes,
   downloadCount=dlCount,
   downloadBytes=dlBytes,
   downloadDir=DownloadDir,
   defaultDownloadDir=DefaultDownloadDir,
   dataDir=root
  };
 }
 void ClearAllCaches(){
  lock(cacheIoLock){
   try{if(Directory.Exists(CacheDir))Directory.Delete(CacheDir,true);}catch{}
   try{if(Directory.Exists(ArtCacheDir))Directory.Delete(ArtCacheDir,true);}catch{}
   try{string lib=Path.Combine(root,"apple-library.json");if(File.Exists(lib))File.Delete(lib);}catch{}
  }
 }
 async void MessageFromPage(string msg){
  try{
   if(msg=="ready"){
    TestLog("page ready");
    var raw=await Task.Run(()=>LoadData("library","[]"));
    var rows=await Task.Run(()=>FromJson<Track[]>(raw))??new Track[0];
    bool pruned=false;
    var validRows=new List<Track>();
    foreach(var t in rows){
     if(t==null||String.IsNullOrEmpty(t.id))continue;
     if(t.nativeLocal&&!String.IsNullOrEmpty(t.path)&&!File.Exists(t.path)){pruned=true;continue;}
     tracks[t.id]=t;
     validRows.Add(t);
    }
    if(pruned){
     var snap=validRows.ToArray();
     await Task.Run(()=>Save("library",ToJson(snap)));
    }
    var webSess=LoadAppleWebSession();
    string appleCacheRaw=await Task.Run(()=>LoadData("apple-library",""));
    Send(new {
     kind="init",
     state=LoadData("state","{}"),
     rows=validRows.ToArray(),
     configured=webSess!=null,
     sessionSavedAt=webSess!=null?webSess.SavedAt:0,
     appleCache=appleCacheRaw,
     webFallback=webProfileFallback,
     version="0.8.3",
     downloadDir=DownloadDir,
     defaultDownloadDir=DefaultDownloadDir,
     dataDir=root
    });
    RefreshNativeStatusLater();
    ResumeAppleWebSessionLater();
    if(testing&&Environment.GetEnvironmentVariable("VELLUNE_EMPTY")=="1"){
     await Task.Delay(850);
     using(var f=File.Create(Path.Combine(root,"screen.png")))await home.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
     Close();return;
    }
    if(testing)await Scan(new[]{Path.Combine(root,"sample.wav")});
   }
   else if(msg.StartsWith("save:"))Save("state",msg.Substring(5));
   else if(msg.StartsWith("cacheAM:")){string payload=msg.Substring(8);await Task.Run(()=>Save("apple-library",payload));}
   else if(msg.StartsWith("cacheGet:")){
    string rest=msg.Substring(9);
    int sep=rest.IndexOf(':');
    if(sep>0){
     string reqId=rest.Substring(0,sep),key=rest.Substring(sep+1);
     string data=await Task.Run(()=>ReadCacheEntry(key));
     Send(new{kind="cacheData",id=reqId,key=key,data=data});
    }
   }
   else if(msg.StartsWith("cacheSet:")){
    string rest=msg.Substring(9);
    int sep=rest.IndexOf(':');
    if(sep>0){
     string key=rest.Substring(0,sep),data=rest.Substring(sep+1);
     await Task.Run(()=>WriteCacheEntry(key,data));
    }
   }
   else if(msg=="cacheClear"){
    await Task.Run(()=>ClearAllCaches());
    var stats=await Task.Run(()=>ComputeCacheStats());
    Send(new{kind="cacheCleared",stats=stats});
   }
   else if(msg=="cacheStats"){
    var stats=await Task.Run(()=>ComputeCacheStats());
    Send(new{kind="cacheStats",stats=stats});
   }
   else if(msg=="openDownloads"){
    Directory.CreateDirectory(DownloadDir);
    Process.Start("explorer.exe","\""+DownloadDir+"\"");
   }
   else if(msg=="openDataDir"){
    Directory.CreateDirectory(root);
    Process.Start("explorer.exe","\""+root+"\"");
   }
   else if(msg=="pickDownloadDir"){
    using(var d=new FolderBrowserDialog(){Description="Choose where Vellune downloads Apple Music tracks",SelectedPath=DownloadDir,ShowNewFolderButton=true}){
     if(d.ShowDialog(this)==DialogResult.OK&&!String.IsNullOrWhiteSpace(d.SelectedPath)){
      SetCustomDownloadDir(d.SelectedPath);
      Send(new{kind="downloadDir",dir=DownloadDir,defaultDir=DefaultDownloadDir,isDefault=String.Equals(DownloadDir,DefaultDownloadDir,StringComparison.OrdinalIgnoreCase)});
     }
    }
   }
   else if(msg=="resetDownloadDir"){
    SetCustomDownloadDir("");
    Send(new{kind="downloadDir",dir=DownloadDir,defaultDir=DefaultDownloadDir,isDefault=true});
   }
   else if(msg=="toggleFullscreen"){ToggleFullScreenWindow(null);}
   else if(msg=="exitFullscreen"){ToggleFullScreenWindow(false);}
   else if(msg.StartsWith("am:"))await AppleRequest(msg.Substring(3));
   else if(msg=="folder"&&!busy){
    using(var d=new FolderBrowserDialog(){Description="Choose a music folder to import, including subfolders",ShowNewFolderButton=false}){
     if(d.ShowDialog(this)==DialogResult.OK)await Scan(new[]{d.SelectedPath});
    }
   }else if(msg=="files"&&!busy){
    using(var d=new OpenFileDialog(){Multiselect=true,Filter="Music|*.mp3;*.m4a;*.ogg;*.wav;*.flac;*.aac;*.opus"}){
     if(d.ShowDialog(this)==DialogResult.OK)await Scan(d.FileNames);
    }
   }else if(msg.StartsWith("remove:")&&!busy){
    string id=msg.Substring(7);tracks.Remove(id);Save("library",ToJson(tracks.Values));
    Send(new {kind="remove",id});
   }else if(msg.StartsWith("deleteDownload:")&&!busy){
    string id=msg.Substring(15);
    Track t;
    if(tracks.TryGetValue(id,out t)&&t.nativeLocal){
     tracks.Remove(id);
     Save("library",ToJson(tracks.Values));
     try{if(!String.IsNullOrEmpty(t.path)&&File.Exists(t.path))File.Delete(t.path);}catch{}
     Send(new {kind="remove",id=id,deletedFile=true});
    }
   }else if(msg.StartsWith("show:")){
    Track t;
    if(tracks.TryGetValue(msg.Substring(5),out t)&&!String.IsNullOrEmpty(t.path)&&File.Exists(t.path)){
     Process.Start("explorer.exe","/select,\""+t.path+"\"");
    }
   }else if(msg.StartsWith("test:")&&testing){
    File.AppendAllText(Path.Combine(root,"log.txt"),msg+"\n");
    if(msg=="test:start")await home.CoreWebView2.CallDevToolsProtocolMethodAsync("Runtime.evaluate","{\"expression\":\"selfTest()\",\"userGesture\":true}");
    if(msg.StartsWith("test:shot:")){
     string shotName=msg.Substring(10).Trim();
     if(shotName.Length>0&&!shotName.Contains("..")&&!shotName.Contains("\\")&&!shotName.Contains("/")){
      using(var f=File.Create(Path.Combine(root,shotName+".png")))await home.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
     }
    }
    if(msg=="test:done"){
     using(var f=File.Create(Path.Combine(root,"screen.png")))await home.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
     Close();
    }
   }
  }catch(Exception ex){Send(new {kind="note",text=ex.Message});}
 }
 IEnumerable<string> Walk(string path){
  if(File.Exists(path)){yield return path;yield break;}
  string[] files,dirs;
  try{files=Directory.GetFiles(path);dirs=Directory.GetDirectories(path);}catch{yield break;}
  foreach(var f in files)yield return f;
  foreach(var dir in dirs){
   bool skip=true;try{skip=(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0;}catch{}
   if(!skip)foreach(var f in Walk(dir))yield return f;
  }
 }
 Track ReadTrack(string path,Track old){
  var info=new FileInfo(path);
  Track t=new Track(){path=path,id=old==null?Guid.NewGuid().ToString("N"):old.id,title=Path.GetFileNameWithoutExtension(path),artist="Unknown artist",album="Unknown album",stamp=info.LastWriteTimeUtc.Ticks,bytes=info.Length};
  if(old!=null){
   t.nativeLocal=old.nativeLocal;t.song=old.song;t.codec=old.codec;t.actualQuality=old.actualQuality;
   t.sampleRate=old.sampleRate;t.bitDepth=old.bitDepth;t.bitRate=old.bitRate;t.image=old.image;
  }
  try{
   using(var file=TagLib.File.Create(path)){
    var tag=file.Tag;
    t.title=tag.Title??t.title;t.artist=tag.FirstPerformer??t.artist;t.album=tag.Album??t.album;
    t.seconds=file.Properties.Duration.TotalSeconds;t.lyrics=tag.Lyrics;
    t.trackNumber=(int)tag.Track;t.discNumber=(int)tag.Disc;
    if(tag.Pictures.Length>0){
     using(var m=new MemoryStream(tag.Pictures[0].Data.Data))
     using(var im=Image.FromStream(m))
     using(var thumb=new Bitmap(im,400,400)){
      thumb.Save(Path.Combine(root,t.id+".jpg"),System.Drawing.Imaging.ImageFormat.Jpeg);t.cover=true;
     }
    }
   }
  }catch{}
  try{string l=Path.ChangeExtension(path,"lrc");if(File.Exists(l)&&new FileInfo(l).Length<1000000)t.lyrics=File.ReadAllText(l);}catch{}
  return t;
 }
 async Task Scan(string[] paths){
  busy=true;Send(new {kind="busy"});
  try{
   var all=tracks.Values.ToDictionary(t=>t.path,StringComparer.OrdinalIgnoreCase);
   var added=await Task.Run(()=>{
    var result=new List<Track>();
    foreach(string f in paths.SelectMany(Walk).Distinct(StringComparer.OrdinalIgnoreCase)){
     if(!new[]{".mp3",".wav",".m4a",".ogg",".flac",".aac",".opus"}.Contains(Path.GetExtension(f).ToLowerInvariant()))continue;
     Track old;all.TryGetValue(f,out old);
     try{result.Add(ReadTrack(f,old));}catch{}
    }
    return result;
   });
   foreach(var t in added)tracks[t.id]=t;
   var snapshot=tracks.Values.ToArray();
   await Task.Run(()=>Save("library",ToJson(snapshot)));
   Send(new {kind="added",rows=added,testing});
  }finally{busy=false;Send(new{kind="idle"});}
 }
}
