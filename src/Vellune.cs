using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Threading;
using System.Web.Script.Serialization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Runtime.InteropServices;
using System.Diagnostics;

class Track {
 public string id,title,artist,album,path,lyrics,image,song;
 public double seconds;
 public long stamp;
 public bool cover,nativeLocal;
}
partial class Vellune:Form {
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int k,ref int v,int len);
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int cmd);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 static Mutex appMutex;
 static bool appMutexOwned,appMutexReady;
 static string activeLogPath;
 [STAThread] static void Main(){
  try{
   try{
    appMutex=new Mutex(false,InstanceMutexName());
    appMutexReady=true;
    try{appMutexOwned=appMutex.WaitOne(0);}catch(AbandonedMutexException){appMutexOwned=true;}
   }catch(Exception ex){LogStartup(ex);}
   if(appMutexReady&&!appMutexOwned){ActivateExistingInstance();return;}
   SetProcessDPIAware(); Application.EnableVisualStyles();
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
   foreach(var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Application.ExecutablePath))){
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
 WebView2 home=new WebView2(),apple;
 Panel cloud=new Panel();
 string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows");
 JavaScriptSerializer json=new JavaScriptSerializer(){MaxJsonLength=int.MaxValue};
 Dictionary<string,Track> tracks=new Dictionary<string,Track>();
 bool busy,testing=Environment.GetEnvironmentVariable("VELLUNE_SELFTEST")=="1";
 CoreWebView2Environment env;
 bool webProfileFallback;
 string startupStage="starting";
 bool loggedProfileOverride;
 const string url="https://desktop.sonora.invalid/";
 Vellune(){
  if(testing){
   root=Path.Combine(Application.StartupPath,Environment.GetEnvironmentVariable("VELLUNE_EMPTY")=="1"?"empty":"test");
  }else{
   string preferred=Environment.GetEnvironmentVariable("VELLUNE_DATA_DIR");
   if(String.IsNullOrEmpty(preferred))preferred=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SonoraWindows");
   if(!CanWriteDirectory(preferred)){
    string portable=Path.Combine(Application.StartupPath,"VelluneData");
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
  Text="Vellune"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  BackColor=Color.FromArgb(19,18,24); MinimumSize=new Size(880,620); Size=new Size(1240,810);
  using(var g=CreateGraphics()){
   float scale=g.DpiX/96f;
   var area=Screen.PrimaryScreen.WorkingArea;
   MinimumSize=new Size(Math.Min(area.Width,(int)(880*scale)),Math.Min(area.Height,(int)(620*scale)));
   Size=new Size(Math.Min(area.Width,(int)(1240*scale)),Math.Min(area.Height,(int)(810*scale)));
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
 void Serve(object sender,CoreWebView2WebResourceRequestedEventArgs e){
  try{
   string p=new Uri(e.Request.Uri).AbsolutePath.Trim('/');
   if(p=="icon.png"){e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("icon.png"),200,"OK","Content-Type: image/png");return;}
   if(p=="music.js"){
    e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("music.js"),200,"OK","Content-Type: application/javascript; charset=utf-8");return;
   }
   if(p==""){
    var page=typeof(Vellune).Assembly.GetManifestResourceStream("index.html");
    e.Response=env.CreateWebResourceResponse(page,200,"OK","Content-Type: text/html; charset=utf-8");return;
   }
   var parts=p.Split('/');
   Track t=tracks[parts[1]];
   if(parts[0]=="art"){
    e.Response=env.CreateWebResourceResponse(new MemoryStream(File.ReadAllBytes(Path.Combine(root,t.id+".jpg"))),200,"OK","Content-Type: image/jpeg");return;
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
  try{if(home.CoreWebView2!=null)home.CoreWebView2.PostWebMessageAsJson(json.Serialize(data));}catch{}
 }
 void Save(string name,string data){
  string dest=Path.Combine(root,name+".json");File.WriteAllText(dest+".tmp",data);
  if(File.Exists(dest))File.Replace(dest+".tmp",dest,null);else File.Move(dest+".tmp",dest);
 }
 string LoadData(string name,string fallback){
  try{return File.ReadAllText(Path.Combine(root,name+".json"));}catch{return fallback;}
 }
 async void MessageFromPage(string msg){
  try{
   if(msg=="ready"){
    TestLog("page ready");
    var raw=await Task.Run(()=>LoadData("library","[]"));
    var rows=await Task.Run(()=>new JavaScriptSerializer(){MaxJsonLength=int.MaxValue}.Deserialize<Track[]>(raw));
    foreach(var t in rows)tracks[t.id]=t;
    Send(new {kind="init",state=LoadData("state","{}"),rows,configured=HasAppleWebSession(),appleCache=LoadData("apple-library",""),webFallback=webProfileFallback});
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
   else if(msg.StartsWith("cacheAM:"))Save("apple-library",msg.Substring(8));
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
    string id=msg.Substring(7);tracks.Remove(id);Save("library",json.Serialize(tracks.Values));
    Send(new {kind="remove",id});
   }else if(msg.StartsWith("show:")){
    Process.Start("explorer.exe","/select,\""+tracks[msg.Substring(5)].path+"\"");
   }else if(msg.StartsWith("test:")&&testing){
    File.AppendAllText(Path.Combine(root,"log.txt"),msg+"\n");
    if(msg=="test:start")await home.CoreWebView2.CallDevToolsProtocolMethodAsync("Runtime.evaluate","{\"expression\":\"selfTest()\",\"userGesture\":true}");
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
  Track t=new Track(){path=path,id=old==null?Guid.NewGuid().ToString("N"):old.id,title=Path.GetFileNameWithoutExtension(path),artist="Unknown artist",album="Unknown album",stamp=info.LastWriteTimeUtc.Ticks};
  try{
   using(var file=TagLib.File.Create(path)){
    var tag=file.Tag;
    t.title=tag.Title??t.title;t.artist=tag.FirstPerformer??t.artist;t.album=tag.Album??t.album;
    t.seconds=file.Properties.Duration.TotalSeconds;t.lyrics=tag.Lyrics;
    if(tag.Pictures.Length>0){
     using(var m=new MemoryStream(tag.Pictures[0].Data.Data))
     using(var im=Image.FromStream(m))
     using(var thumb=new Bitmap(im,320,320)){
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
   await Task.Run(()=>Save("library",new JavaScriptSerializer(){MaxJsonLength=int.MaxValue}.Serialize(snapshot)));
   Send(new {kind="added",rows=added,testing});
  }finally{busy=false;Send(new{kind="idle"});}
 }
}
