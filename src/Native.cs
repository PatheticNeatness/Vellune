using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

partial class Vellune {
 class HelperOutput {
  public int ExitCode;
  public string Stdout="",Stderr="";
  public bool TimedOut;
 }
 class NativeProcessState {
  public int Generation;
  public string Mode="",Config="";
  public readonly StringBuilder Error=new StringBuilder();
  public bool ErrorSent;
 }

 readonly object nativeStateLock=new object(),nativeLoginLock=new object(),nativeDownloadLock=new object(),nativeWriteLock=new object();
 readonly SemaphoreSlim nativeStatusGate=new SemaphoreSlim(1,1);
 readonly SemaphoreSlim nativeDownloadGate=new SemaphoreSlim(1,1);
 readonly HashSet<string> nativeDownloading=new HashSet<string>();
 Process nativePlayer, nativeLogin, nativeJob;
 StreamWriter nativePlayerInput, nativeLoginInput;
 TaskCompletionSource<string> nativeCode;
 NativeProcessState nativePlayerState;
 int nativeGeneration, nativeLoginGeneration;
 string nativePlayerConfig="", nativePlayerSerial="";
 bool nativeActive, nativeBitPerfect;
 bool nativeSignedIn, nativeClosing;
 string nativeName="", nativeRegion="";
 string customDownloadDirCached;
 bool customDownloadDirLoaded;
 string NativeStateDir {get{return Path.Combine(root,"native");}}
 string NativeHomeDir {get{return Path.Combine(root,"nativeHome");}}
 string CustomDownloadDirConfigPath {get{return Path.Combine(root,"download-dir.txt");}}
 string DefaultDownloadDir {
  get{
   if(testing)return Path.Combine(root,"downloads");
   try{
    string music=Environment.GetFolderPath(Environment.SpecialFolder.MyMusic);
    if(!String.IsNullOrEmpty(music)){
     string target=Path.Combine(music,"Vellune");
     if(CanWriteDirectory(target))return target;
    }
   }catch{}
   return Path.Combine(root,"downloads");
  }
 }
 string DownloadDir {
  get{
   if(!customDownloadDirLoaded){
    customDownloadDirLoaded=true;
    try{
     if(File.Exists(CustomDownloadDirConfigPath)){
      string saved=File.ReadAllText(CustomDownloadDirConfigPath,Encoding.UTF8).Trim();
      if(!String.IsNullOrEmpty(saved)&&CanWriteDirectory(saved))customDownloadDirCached=saved;
     }
    }catch{}
   }
   if(!String.IsNullOrEmpty(customDownloadDirCached))return customDownloadDirCached;
   return DefaultDownloadDir;
  }
 }
 void SetCustomDownloadDir(string path){
  customDownloadDirLoaded=true;
  if(String.IsNullOrWhiteSpace(path)){
   customDownloadDirCached="";
   try{if(File.Exists(CustomDownloadDirConfigPath))File.Delete(CustomDownloadDirConfigPath);}catch{}
   return;
  }
  string trimmed=path.Trim();
  Directory.CreateDirectory(trimmed);
  customDownloadDirCached=trimmed;
  File.WriteAllText(CustomDownloadDirConfigPath,trimmed,Encoding.UTF8);
 }
 bool NativeAvailable {get{return File.Exists(HelperPath);}}
 string HelperPath {get{return Path.Combine(AppDir,"VelluneHelper.exe");}}

 static string Str(Dictionary<string,object> d,string key,string fallback=""){
  object v;return d!=null&&d.TryGetValue(key,out v)&&v!=null?Convert.ToString(v,CultureInfo.InvariantCulture):fallback;
 }
 static bool Flag(Dictionary<string,object> d,string key){
  object v;if(d==null||!d.TryGetValue(key,out v)||v==null)return false;
  try{return Convert.ToBoolean(v,CultureInfo.InvariantCulture);}catch{return false;}
 }
 static double Num(Dictionary<string,object> d,string key,double fallback=0){
  object v;if(d==null||!d.TryGetValue(key,out v)||v==null)return fallback;
  try{return Convert.ToDouble(v,CultureInfo.InvariantCulture);}catch{return fallback;}
 }
 static Dictionary<string,object> Obj(object value){return value as Dictionary<string,object>;}
 static string Q(string s){return "\""+(s??"").Replace("\"","\\\"")+"\"";}
 string NativeDsp(Dictionary<string,object> m){
  if(m==null||!m.ContainsKey("dsp"))return "";
  var d=m["dsp"] as Dictionary<string,object>;
  return d==null?"":ToJson(d);
 }
 static bool ValidNativeQuality(string q){return q=="efficient"||q=="high"||q=="lossless"||q=="hires";}
 static double Clamp(double v,double lo,double hi){return v<lo?lo:v>hi?hi:v;}
 static string CleanMeta(object value,int max){
  string s=(Convert.ToString(value,CultureInfo.InvariantCulture)??"").Trim();
  return s.Length>max?s.Substring(0,max):s;
 }
 static string SafeImageUrl(object value){
  string s=CleanMeta(value,1600);
  if(s.StartsWith("//"))s="https:"+s;
  else if(s.StartsWith("http://",StringComparison.OrdinalIgnoreCase))s="https://"+s.Substring(7);
  Uri uri;
  if(!Uri.TryCreate(s,UriKind.Absolute,out uri)||uri.Scheme!="https")return "";
  string host=uri.Host??"";
  bool allowed=IsAllowedArtHost(host,"mzstatic.com")
   ||IsAllowedArtHost(host,"apple.com")
   ||IsAllowedArtHost(host,"cdn-apple.com")
   ||IsAllowedArtHost(host,"icloud.com")
   ||IsAllowedArtHost(host,"icloud-content.com");
  return allowed?uri.AbsoluteUri:"";
 }
 static bool IsAllowedArtHost(string host,string domain){
  return host.Equals(domain,StringComparison.OrdinalIgnoreCase)
   ||host.EndsWith("."+domain,StringComparison.OrdinalIgnoreCase);
 }
 static readonly HashSet<string> ReservedWinNames=new HashSet<string>(StringComparer.OrdinalIgnoreCase){
  "CON","PRN","AUX","NUL","COM1","COM2","COM3","COM4","COM5","COM6","COM7","COM8","COM9",
  "LPT1","LPT2","LPT3","LPT4","LPT5","LPT6","LPT7","LPT8","LPT9"
 };
 static string SanitizePathSegment(string raw,int maxLen,string fallback){
  string s=(raw??"").Trim();
  var sb=new StringBuilder(s.Length);
  char[] invalid=Path.GetInvalidFileNameChars();
  for(int i=0;i<s.Length;i++){
   char c=s[i];
   if(c<32||Array.IndexOf(invalid,c)>=0||c=='/'||c=='\\'||c==':')sb.Append(' ');
   else sb.Append(c);
  }
  string clean=Regex.Replace(sb.ToString(),@"\s+"," ").Trim().TrimEnd('.',' ');
  if(clean.Length>maxLen)clean=clean.Substring(0,maxLen).Trim().TrimEnd('.',' ');
  if(clean.Length==0||ReservedWinNames.Contains(clean))clean=fallback;
  return clean;
 }
 string BuildDownloadTargetPath(string song,Dictionary<string,object> meta,out string targetDir){
  string artist=SanitizePathSegment(meta!=null&&meta.ContainsKey("artist")?Convert.ToString(meta["artist"],CultureInfo.InvariantCulture):"",48,"Unknown Artist");
  string album=SanitizePathSegment(meta!=null&&meta.ContainsKey("album")?Convert.ToString(meta["album"],CultureInfo.InvariantCulture):"",54,"Singles");
  string title=SanitizePathSegment(meta!=null&&meta.ContainsKey("title")?Convert.ToString(meta["title"],CultureInfo.InvariantCulture):"",68,song);
  targetDir=Path.Combine(DownloadDir,artist,album);
  Directory.CreateDirectory(targetDir);
  string candidate=Path.Combine(targetDir,title+".m4a");
  // Avoid colliding with a different song ID that happens to share the same Artist/Album/Title
  string myId="dl_"+song;
  bool collision=false;
  foreach(var kv in tracks){
   if(kv.Key!=myId&&kv.Value!=null&&!String.IsNullOrEmpty(kv.Value.path)&&String.Equals(kv.Value.path,candidate,StringComparison.OrdinalIgnoreCase)){
    collision=true;break;
   }
  }
  if(collision)candidate=Path.Combine(targetDir,title+" ("+song+").m4a");
  return candidate;
 }
 static string SafeError(string stderr,int exit){
  var lines=new List<string>();
  foreach(string raw in (stderr??"").Split(new[]{"\r\n","\n"},StringSplitOptions.RemoveEmptyEntries)){
   string line=raw.Trim();
   if(line.Length==0||line=="PROGRESS"||line.StartsWith("PROGRESS ")||line.StartsWith("META ")||line.StartsWith("2FA_")||line.StartsWith("warning:",StringComparison.OrdinalIgnoreCase))continue;
   lines.Add(line);
  }
  string text=String.Join(" | ",lines.ToArray());
  string low=text.ToLowerInvariant();
  if(low.Contains("no matching login")||low.Contains("no account"))return "Native Apple session expired — sign in again";
  if(low.Contains("two-factor")||low.Contains("2fa")||low.Contains("two step")||low.Contains("invalid two")||low.Contains("verification code"))return "Two-factor code was rejected — sign in again";
  if(low.Contains("authorized device slot")||low.Contains("slot limit")||low.Contains("3058"))return "Authorized device slot limit reached";
  if(low.Contains("invalid credentials")||low.Contains("authentication failed")||low.Contains("invalid password")||low.Contains("incorrect password")||low.Contains("err_invalid_credentials")||((low.Contains("apple id")||low.Contains("username")||low.Contains("password"))&&low.Contains("invalid")))return "Apple ID or password was rejected";
  if(low.Contains("http 429"))return "Apple rate-limited the request — try again shortly";
  if(low.Contains("http 401")||low.Contains("http 403"))return "Apple rejected the request";
  if(low.Contains("http 5"))return "Apple server error — try again shortly";
  if(low.Contains("timeout")||low.Contains("deadline exceeded"))return "Network timeout while contacting Apple";
  if(low.Contains("no such host")||low.Contains("connection refused")||low.Contains("network is unreachable")||low.Contains("tls")||low.Contains("certificate")||low.Contains("i/o"))return "Network error while contacting Apple";
  if(low.Contains("context canceled"))return "Request cancelled";
  string first=lines.Count>0?lines[0]:"";
  if(first.StartsWith("error:",StringComparison.OrdinalIgnoreCase))first=first.Substring(6).Trim();
  first=Regex.Replace(first,@"https?://\S+","<url>");
  first=Regex.Replace(first,@"(?i)(bearer|token|password|dsid)=\S+","$1=<redacted>");
  if(first.Length>180)first=first.Substring(0,177)+"…";
  return first.Length>0?first:"Native Apple request failed (exit "+exit.ToString(CultureInfo.InvariantCulture)+")";
 }
 ProcessStartInfo NativeStartInfo(string args,bool input,IDictionary<string,string> extra=null){
  Directory.CreateDirectory(NativeHomeDir);Directory.CreateDirectory(NativeStateDir);
  var psi=new ProcessStartInfo{FileName=HelperPath,Arguments=args,UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=NativeHomeDir,RedirectStandardInput=input,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
  psi.EnvironmentVariables["HOME"]=NativeHomeDir;psi.EnvironmentVariables["USERPROFILE"]=NativeHomeDir;
  if(extra!=null)foreach(var pair in extra)psi.EnvironmentVariables[pair.Key]=pair.Value;
  return psi;
 }
 async Task<HelperOutput> RunNativeCapture(string args,int timeoutMs,IDictionary<string,string> extra=null){
  var result=new HelperOutput();
  if(!NativeAvailable){result.ExitCode=-1;result.Stderr="VelluneHelper.exe is missing";return result;}
  try{
   using(var p=new Process{StartInfo=NativeStartInfo(args,false,extra)}){
    p.Start();
    Task<string> stdout=p.StandardOutput.ReadToEndAsync(),stderr=p.StandardError.ReadToEndAsync();
    bool exited=await Task.Run(()=>p.WaitForExit(timeoutMs));
    result.TimedOut=!exited;
    if(!exited){try{p.Kill();}catch{}}
    result.Stdout=await stdout;result.Stderr=await stderr;
    if(exited){result.ExitCode=p.ExitCode;}else{result.ExitCode=-1;try{await Task.Run(()=>p.WaitForExit(2000));}catch{}}
   }
  }catch(Exception ex){result.ExitCode=-1;result.Stderr=ex.Message;}
  return result;
 }
 void ReportNativeStatus(bool loading){
  Send(new{kind="native",available=NativeAvailable,loading=loading,signedIn=nativeSignedIn,name=nativeName,region=nativeRegion});
 }
 async Task RefreshNativeStatus(){
  await nativeStatusGate.WaitAsync();
  try{
   ReportNativeStatus(true);
   if(!NativeAvailable){nativeSignedIn=false;nativeName=nativeRegion="";ReportNativeStatus(false);return;}
   HelperOutput r=await RunNativeCapture("accounts --state "+Q(NativeStateDir),20000);
   bool found=false;string name="",region="";
   if(r.ExitCode==0){
    try{
     object[] rows=ParseJsonObject(r.Stdout) as object[];
     if(rows!=null){
      foreach(object row in rows){
       var d=row as Dictionary<string,object>;if(d==null||!Flag(d,"ready")||Flag(d,"locked"))continue;
       string n=Str(d,"name"),reg=Str(d,"region");
       if(!found||Flag(d,"default")){found=true;name=n;region=reg;if(Flag(d,"default"))break;}
      }
     }
    }catch{nativeSignedIn=false;nativeName=nativeRegion="";ReportNativeStatus(false);return;}
   }
   nativeSignedIn=found;nativeName=name;nativeRegion=region;
   ReportNativeStatus(false);
  }finally{nativeStatusGate.Release();}
 }
 async void RefreshNativeStatusLater(){try{await RefreshNativeStatus();}catch{}}
 void EndNativeLogin(){
  int gen;
  Process p;
  lock(nativeLoginLock){gen=++nativeLoginGeneration;nativeCode=null;p=nativeLogin;nativeLogin=null;nativeLoginInput=null;}
  if(p!=null){try{try{p.StandardInput.Close();}catch{}if(!p.WaitForExit(250))p.Kill();}catch{}}
 }
 void WriteNativeLogin(string line){
  StreamWriter w;
  lock(nativeLoginLock)w=nativeLoginInput;
  if(w==null)return;
  lock(nativeWriteLock){try{w.WriteLine(line);w.Flush();}catch{}}
 }
 void NativeLoginLine(int gen,Process p,string line){
  if(String.IsNullOrEmpty(line))return;
  lock(nativeLoginLock){
   if(gen!=nativeLoginGeneration||nativeLogin!=p)return;
   if(line=="2FA_PROMPT"||line=="2FA_RESENT"){
    if(nativeCode!=null)nativeCode.TrySetCanceled();
    var waiter=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
    nativeCode=waiter;
    int codeGen=gen;
    Task.Run(async()=>{
     try{
      string code=await waiter.Task;
      if(codeGen!=nativeLoginGeneration||nativeLogin!=p)return;
      WriteNativeLogin(code);
     }catch{}
    });
   }
  }
  if(line=="2FA_PROMPT"||line=="2FA_RESENT"){
   Send(new{kind="native2fa",text=line=="2FA_RESENT"?"A new verification code was requested. Enter it below.":"Enter the six-digit verification code Apple sent to your devices.",resent=line=="2FA_RESENT"});
  }
 }
 void SendNativeLoginCode(string code){
  TaskCompletionSource<string> waiter=null;
  lock(nativeLoginLock)waiter=nativeCode;
  if(waiter==null)return;
  code=CleanMeta(code,16);
  if(code.Length>0)waiter.TrySetResult(code);
 }
 void SendNativeLoginResend(){WriteNativeLogin("resend");}
 async Task StartNativeLogin(string username,string password){
  if(!NativeAvailable){Send(new{kind="nativeLoginError",text="VelluneHelper.exe is missing"});return;}
  username=CleanMeta(username,320);password=password??"";
  if(username.Length==0||password.Length==0){Send(new{kind="nativeLoginError",text="Enter your Apple ID and password."});return;}
  EndNativeLogin();
  int gen;Process p;
  var errors=new StringBuilder();
  lock(nativeLoginLock){
   gen=++nativeLoginGeneration;
   var psi=NativeStartInfo("login --state "+Q(NativeStateDir),true,new Dictionary<string,string>{{"VELLUNE_APPLE_USERNAME",username},{"VELLUNE_APPLE_PASSWORD",password}});
   p=new Process{StartInfo=psi};
   p.OutputDataReceived+=(s,e)=>{};
   p.ErrorDataReceived+=(s,e)=>{if(e.Data==null)return;lock(nativeLoginLock)errors.AppendLine(e.Data);NativeLoginLine(gen,p,e.Data);};
   nativeLogin=p;nativeCode=null;
   Send(new{kind="native",available=true,loading=true,signedIn=false,name="",region=""});
   try{p.Start();}catch(Exception ex){nativeLogin=null;Send(new{kind="nativeLoginError",text="Could not start native FairPlay: "+ex.Message});ReportNativeStatus(false);return;}
   nativeLoginInput=p.StandardInput;p.BeginOutputReadLine();p.BeginErrorReadLine();
  }
  Send(new{kind="nativeLoginStarted"});
  bool exited=await Task.Run(()=>p.WaitForExit(300000));
  if(!exited){try{p.Kill();}catch{}}
  else{try{await Task.Run(()=>p.WaitForExit());}catch{}}
  lock(nativeLoginLock){if(nativeLogin!=p)return;nativeLogin=null;nativeLoginInput=null;if(nativeCode!=null){nativeCode.TrySetCanceled();nativeCode=null;}}
  string err="";lock(nativeLoginLock)err=errors.ToString();
  bool loginOk=exited&&p.ExitCode==0,stoppedPlayer=false;
  if(loginOk){
   lock(nativeStateLock)stoppedPlayer=nativeActive||(nativePlayer!=null&&!nativePlayer.HasExited);
   if(stoppedPlayer)StopNativePlayer();
  }
  await RefreshNativeStatus();
  if(loginOk)Send(new{kind="nativeLoginDone",stopped=stoppedPlayer});
  else Send(new{kind="nativeLoginError",text=!exited?"Native sign-in timed out":SafeError(err,p.ExitCode)});
  try{p.Dispose();}catch{}
 }
 async Task SignOutNative(){
  bool downloading;lock(nativeDownloadLock)downloading=nativeDownloading.Count>0;
  if(downloading){Send(new{kind="note",text="Wait for native downloads to finish before signing out."});ReportNativeStatus(false);return;}
  EndNativeLogin();StopNativePlayer();
  try{await Task.Run(()=>{if(Directory.Exists(NativeStateDir))Directory.Delete(NativeStateDir,true);});}catch{}
  nativeSignedIn=false;nativeName=nativeRegion="";ReportNativeStatus(false);
 }
 bool SendNativePlayer(object command){
  StreamWriter w;lock(nativeStateLock)w=nativePlayerInput;
  if(w==null)return false;
  string line=ToJson(command);
  lock(nativeWriteLock){try{w.WriteLine(line);w.Flush();return true;}catch{return false;}}
 }
 void StopNativePlayer(){
  Process p;StreamWriter w;
  lock(nativeStateLock){nativeGeneration++;p=nativePlayer;w=nativePlayerInput;nativePlayer=null;nativePlayerState=null;nativePlayerInput=null;nativeActive=false;nativePlayerConfig="";nativePlayerSerial="";}
  if(p==null)return;
  try{lock(nativeWriteLock){try{if(w!=null&&!p.HasExited){w.WriteLine("{\"cmd\":\"quit\"}");w.Flush();}}catch{}}Task.Run(()=>{try{if(!p.WaitForExit(1200))p.Kill();}catch{}try{p.Dispose();}catch{}});}catch{}
 }
 void NativeProcessLine(NativeProcessState state,string line){
  if(String.IsNullOrWhiteSpace(line))return;
  Dictionary<string,object> m;
  try{m=ParseJsonDict(line);}catch{return;}
  if(m==null)return;
  string kind=Str(m,"event");
  string evSerial=Str(m,"serial");
  if(kind=="state"){
   string serial;
   lock(nativeStateLock){
    if(!nativeActive||nativePlayerState!=state||state.Generation!=nativeGeneration)return;
    serial=nativePlayerSerial;
    if(state.Mode=="stream"&&evSerial.Length>0&&evSerial!=serial)return;
   }
   Send(new{kind="status",serial=serial,playing=Flag(m,"playing"),loading=Flag(m,"loading"),position=Num(m,"position"),duration=Num(m,"duration")});
  }else if(kind=="ended"){
   string serial;
   lock(nativeStateLock){
    if(!nativeActive||nativePlayerState!=state||state.Generation!=nativeGeneration)return;
    serial=nativePlayerSerial;
    if(state.Mode=="stream"&&evSerial.Length>0&&evSerial!=serial)return;
    nativeActive=false;
   }
   Send(new{kind="ended",serial=serial});
   if(state.Mode=="file")StopNativePlayer();
  }else if(kind=="info"){
   string serial;
   lock(nativeStateLock){
    if(!nativeActive||nativePlayerState!=state||state.Generation!=nativeGeneration)return;
    serial=nativePlayerSerial;
    if(state.Mode=="stream"&&evSerial.Length>0&&evSerial!=serial)return;
   }
   var path=Obj(m.ContainsKey("path")?m["path"]:null);
   Send(new{kind="nativeQuality",serial=serial,path=path,source=path==null?null:Obj(path["source"]),decoded=path==null?null:Obj(path["decoded"]),output=path==null?null:Obj(path["output"])});
  }else if(kind=="warn"){
   lock(nativeStateLock){
    if(!nativeActive||nativePlayerState!=state||state.Generation!=nativeGeneration)return;
    if(state.Mode=="stream"&&evSerial.Length>0&&evSerial!=nativePlayerSerial)return;
   }
   string msg=Str(m,"message");
   if(msg.Length>0)Send(new{kind="note",text=msg,timeout=4500});
  }else if(kind=="error"){
   lock(nativeStateLock){
    if(!nativeActive||nativePlayerState!=state||state.Generation!=nativeGeneration)return;
    if(state.Mode=="stream"&&evSerial.Length>0&&evSerial!=nativePlayerSerial)return;
    nativeActive=false;
   }
   state.ErrorSent=true;
   Send(new{kind="appleError",text=Str(m,"message","Native playback failed")});
  }
 }
 void NativeProcessExited(NativeProcessState state,Process p,int exit){
  Task.Run(async()=>{
   await Task.Delay(180);
   lock(nativeStateLock){
    if(state.Generation!=nativeGeneration||nativePlayerState!=state)return;
    bool wasActive=nativeActive;
    if(exit==0&&!wasActive)return;
    if(state.ErrorSent)return;
    state.ErrorSent=true;
   }
   string text;lock(nativeStateLock)text=state.Error.ToString();
   string message=SafeError(text,exit);
   if(exit==0)message="Native playback stopped unexpectedly";
   Send(new{kind="appleError",text=message});
  });
 }
 NativeProcessState StartNativePlayerProcess(string args,string mode,string config,IDictionary<string,string> extra=null){
  StopNativePlayer();
  var state=new NativeProcessState{Mode=mode,Config=config};
  var psi=NativeStartInfo(args,true,extra);
  var p=new Process{StartInfo=psi,EnableRaisingEvents=true};
  int gen;
  lock(nativeStateLock){
   gen=++nativeGeneration;state.Generation=gen;
   p.OutputDataReceived+=(s,e)=>{if(e.Data!=null&&state.Generation==nativeGeneration)NativeProcessLine(state,e.Data);};
   p.ErrorDataReceived+=(s,e)=>{if(e.Data==null)return;lock(state.Error)state.Error.AppendLine(e.Data);};
   p.Exited+=(s,e)=>{try{NativeProcessExited(state,p,p.ExitCode);}catch{}};
   p.Start();
   nativePlayer=p;nativePlayerState=state;nativePlayerInput=p.StandardInput;
   p.BeginOutputReadLine();p.BeginErrorReadLine();
  }
  return state;
 }
 async Task NativePlay(Dictionary<string,object> m){
  string serial=Str(m,"serial"),song=Str(m,"song");
  string quality=Str(m,"quality","high");if(!ValidNativeQuality(quality))quality="high";
  string device=CleanMeta(m.ContainsKey("device")?m["device"]:"",260);
  string dsp=NativeDsp(m);
  bool bitPerfect=Flag(m,"bitPerfect")&&(quality=="lossless"||quality=="hires");
  double volume=Clamp(Num(m,"volume",1),0,1);
  if(!nativeSignedIn){
   Send(new{kind="appleError",text="Sign in to native FairPlay to play Apple Music."});return;
  }
  if(!NativeAvailable){Send(new{kind="appleError",text="VelluneHelper.exe is missing. Rebuild or restore the native helper."});return;}
  if(!Regex.IsMatch(song??"",@"^[0-9]+$")||serial.Length==0){Send(new{kind="appleError",text="This Apple Music track has no usable catalog ID."});return;}
  string config=quality+"|"+(bitPerfect?"1":"0")+"|"+device;
  bool reuse;
  lock(nativeStateLock)reuse=nativePlayer!=null&&!nativePlayer.HasExited&&nativePlayerState!=null&&nativePlayerState.Mode=="stream"&&nativePlayerConfig==config;
  if(!reuse){
   string args="play --state "+Q(NativeStateDir)+" --quality "+quality;
   if(device.Length>0)args+=" --device "+Q(device);
   if(bitPerfect)args+=" --bitperfect";
   StartNativePlayerProcess(args,"stream",config,dsp.Length>0?new Dictionary<string,string>{{"VELLUNE_DSP",dsp}}:null);
  }else{
   lock(nativeStateLock)if(nativePlayerState!=null)nativePlayerState.ErrorSent=false;
  }
  double startSeconds=Math.Max(0,Num(m,"seconds",0));
  lock(nativeStateLock){nativePlayerConfig=config;nativeBitPerfect=bitPerfect;nativeActive=true;nativePlayerSerial=serial;}
  var playMsg=new Dictionary<string,object>{{"cmd","play"},{"serial",serial},{"song",song},{"volume",volume}};
  if(startSeconds>0)playMsg["seconds"]=startSeconds;
  SendNativePlayer(playMsg);
  Send(new{kind="note",text="Loading Apple Music in "+quality+(bitPerfect?" · bit-perfect":"")+"…"});
  await Task.CompletedTask;
 }
 void NativePlayFile(Dictionary<string,object> m){
  string serial=Str(m,"serial"),id=Str(m,"id"),song=Str(m,"song");
  Track t=null;
  lock(nativeStateLock){
   if(!String.IsNullOrEmpty(id))tracks.TryGetValue(id,out t);
   if((t==null||!t.nativeLocal)&&!String.IsNullOrEmpty(song))tracks.TryGetValue("dl_"+song,out t);
  }
  if(t==null||!t.nativeLocal||!File.Exists(t.path)){Send(new{kind="appleError",text="The downloaded audio file is missing."});return;}
  if(!NativeAvailable){Send(new{kind="appleError",text="VelluneHelper.exe is missing. Rebuild or restore the native helper."});return;}
  string device=CleanMeta(m.ContainsKey("device")?m["device"]:"",260);
  string dsp=NativeDsp(m);
  bool bitPerfect=Flag(m,"bitPerfect");double volume=bitPerfect?1:Clamp(Num(m,"volume",1),0,1);
  double startSeconds=Math.Max(0,Num(m,"seconds",0));
  string args="playfile --file "+Q(t.path)+" --volume "+volume.ToString("0.###",CultureInfo.InvariantCulture);
  if(startSeconds>0)args+=" --start "+startSeconds.ToString("0.###",CultureInfo.InvariantCulture);
  if(device.Length>0)args+=" --device "+Q(device);
  if(bitPerfect)args+=" --bitperfect";
  StartNativePlayerProcess(args,"file","",dsp.Length>0?new Dictionary<string,string>{{"VELLUNE_DSP",dsp}}:null);
  lock(nativeStateLock){nativeBitPerfect=bitPerfect;nativeActive=true;nativePlayerSerial=serial;}
 }
 bool NativeTransport(Dictionary<string,object> m){
  string cmd=Str(m,"cmd");
  var message=new Dictionary<string,object>{{"cmd",cmd}};
  if(cmd=="seek")message["seconds"]=Num(m,"seconds");
  else if(cmd=="volume")message["volume"]=Clamp(Num(m,"volume",1),0,1);
  else if(cmd=="dsp"){if(!m.ContainsKey("dsp"))return false;message["dsp"]=m["dsp"];}
  if(cmd!="seek"&&cmd!="volume"&&cmd!="pause"&&cmd!="resume"&&cmd!="stop"&&cmd!="dsp")return false;
  if(cmd=="volume"){
   lock(nativeStateLock)if(nativeBitPerfect)return true;
  }
  bool sent=SendNativePlayer(message);
  if(!sent)return false;
  if(cmd=="stop")lock(nativeStateLock)nativeActive=false;
  return true;
 }
 async Task SendNativeDevices(){
  if(!NativeAvailable){Send(new{kind="nativeDevices",devices=new object[0],error="VelluneHelper.exe is missing"});return;}
  HelperOutput r=await RunNativeCapture("devices",12000);
  object devices=new object[0];string error="";
  if(r.ExitCode==0){try{devices=ParseJsonObject(r.Stdout);}catch{devices=new object[0];error="Could not read the audio device list.";}}
  else error=SafeError(r.Stderr,r.ExitCode);
  Send(new{kind="nativeDevices",devices=devices,error=error});
 }
 string NativeQualityText(Dictionary<string,object> meta){
  string title=CleanMeta(meta==null?null:meta.ContainsKey("title")?meta["title"]:"",300);
  return title.Length>0?title:"Apple Music";
 }
 async Task DownloadNativeSong(string song,string quality,Dictionary<string,object> meta){
  string title=NativeQualityText(meta);
  if(!NativeAvailable){Send(new{kind="download",id=song,title=title,quality=quality,state="error",text="VelluneHelper.exe is missing"});return;}
  if(!nativeSignedIn){Send(new{kind="download",id=song,title=title,quality=quality,state="error",text="Sign in to native FairPlay first."});return;}
  if(!Regex.IsMatch(song??"",@"^[0-9]+$")||(quality!="lossless"&&quality!="hires")){Send(new{kind="download",id=song,title=title,quality=quality,state="error",text="Invalid download request."});return;}
  lock(nativeDownloadLock){if(nativeDownloading.Contains(song)){Send(new{kind="note",text="That song is already downloading."});return;}nativeDownloading.Add(song);}
  Directory.CreateDirectory(DownloadDir);
  string targetDir;
  string fixedPath=BuildDownloadTargetPath(song,meta,out targetDir);
  string part=Path.Combine(targetDir,song+"."+Guid.NewGuid().ToString("N")+".part.m4a");
  string finalPath=fixedPath;
  bool success=false;
  await nativeDownloadGate.WaitAsync();
  try{
   if(nativeClosing)throw new Exception("Vellune is closing.");
   if(!Directory.Exists(targetDir))Directory.CreateDirectory(targetDir);
   Send(new{kind="download",id=song,title=title,quality=quality,state="downloading",progress=0});
   var psi=NativeStartInfo("download --state "+Q(NativeStateDir)+" --quality "+quality+" --out "+Q(part)+" --overwrite "+song,false);
   string errorsText="";
   using(var p=new Process{StartInfo=psi}){
    var errors=new StringBuilder();int last=-1;
    p.ErrorDataReceived+=(s,e)=>{
     if(e.Data==null)return;
     lock(errors)errors.AppendLine(e.Data);
     if(e.Data.StartsWith("PROGRESS ")){
      int pct;if(int.TryParse(e.Data.Substring(9).Trim(),NumberStyles.Integer,CultureInfo.InvariantCulture,out pct)){
       lock(errors)if(pct!=last){last=pct;Send(new{kind="download",id=song,title=title,quality=quality,state="downloading",progress=Clamp(pct/100.0,0,1)});}
      }
     }
    };
    p.Start();lock(nativeDownloadLock)nativeJob=p;
    p.BeginErrorReadLine();
    Task<string> stdout=p.StandardOutput.ReadToEndAsync();
    bool exited=await Task.Run(()=>p.WaitForExit(900000));
    if(!exited){try{p.Kill();}catch{}try{p.WaitForExit(2500);}catch{}}
    else{try{p.WaitForExit();}catch{}}
    string output=await stdout;lock(errors)errorsText=errors.ToString();
    if(!exited)throw new Exception("The Apple Music download timed out.");
    if(p.ExitCode!=0)throw new Exception(SafeError(errorsText,p.ExitCode));
    Dictionary<string,object> rootObj;try{rootObj=ParseJsonDict(output);}catch{rootObj=null;}
    var selection=rootObj==null?null:Obj(rootObj.ContainsKey("Selection")?rootObj["Selection"]:null);
    if(selection==null)throw new Exception("The Apple Music helper returned no audio format information.");
    string codec=Str(selection,"Codec"),actual=Str(selection,"ActualQuality");
    if(!(codec.Equals("alac",StringComparison.OrdinalIgnoreCase)||actual.Equals("lossless",StringComparison.OrdinalIgnoreCase)||actual.Equals("hires",StringComparison.OrdinalIgnoreCase)))throw new Exception("Apple delivered "+(codec.Length>0?codec:actual.Length>0?actual:"an unknown format")+", not ALAC. Nothing was downloaded.");
    if(!File.Exists(part)||new FileInfo(part).Length==0)throw new Exception("The Apple Music helper returned no audio file.");
    try{
     if(File.Exists(fixedPath))File.Replace(part,fixedPath,null);
     else File.Move(part,fixedPath);
    }catch{
     finalPath=Path.Combine(targetDir,SanitizePathSegment(title,50,song)+"-"+DateTime.UtcNow.ToString("yyyyMMddHHmmssfff",CultureInfo.InvariantCulture)+".m4a");
     File.Move(part,finalPath);
    }
    success=true;
    int sampleRate=(int)Num(selection,"SampleRate"),bitDepth=(int)Num(selection,"BitDepth"),bitRate=(int)Num(selection,"BitRate");
    if(bitRate>10000)bitRate/=1000;
    long bytes=rootObj.ContainsKey("Bytes")?(long)Num(rootObj,"Bytes"):new FileInfo(finalPath).Length;
    if(codec.Length==0)codec="ALAC";
    Send(new{kind="download",id=song,title=title,quality=quality,state="done",progress=1.0,codec=codec.ToUpperInvariant(),actualQuality=actual,sampleRate=sampleRate,bitDepth=bitDepth,bitRate=bitRate,bytes=bytes});
    FinishNativeDownload(song,title,finalPath,quality,meta,codec.ToUpperInvariant(),actual,sampleRate,bitDepth,bitRate,bytes);
   }
  }catch(Exception ex){
   Send(new{kind="download",id=song,title=title,quality=quality,state="error",text=ex.Message});
  }finally{
   try{if(!success&&File.Exists(part))File.Delete(part);}catch{}
   lock(nativeDownloadLock)nativeJob=null;
   nativeDownloadGate.Release();
   lock(nativeDownloadLock)nativeDownloading.Remove(song);
  }
 }
 void FinishNativeDownload(string song,string title,string path,string quality,Dictionary<string,object> meta,string codec,string actual,int sampleRate,int bitDepth,int bitRate,long bytes){
  if(home.InvokeRequired){try{home.BeginInvoke(new Action(()=>FinishNativeDownload(song,title,path,quality,meta,codec,actual,sampleRate,bitDepth,bitRate,bytes)));}catch{}return;}
  string id="dl_"+song;Track t;
  if(!tracks.TryGetValue(id,out t)){t=new Track{id=id};tracks[id]=t;}
  t.nativeLocal=true;t.song=song;t.path=path;t.stamp=File.GetLastWriteTimeUtc(path).Ticks;
  t.title=CleanMeta(meta!=null&&meta.ContainsKey("title")?meta["title"]:title,500);if(t.title.Length==0)t.title=title;
  t.artist=CleanMeta(meta!=null&&meta.ContainsKey("artist")?meta["artist"]:"Unknown artist",500);if(t.artist.Length==0)t.artist="Unknown artist";
  t.album=CleanMeta(meta!=null&&meta.ContainsKey("album")?meta["album"]:"Unknown album",500);if(t.album.Length==0)t.album="Unknown album";
  string image=SafeImageUrl(meta!=null&&meta.ContainsKey("image")?meta["image"]:null);if(image.Length>0)t.image=image;
  double seconds=meta==null?0:Num(meta,"seconds");if(seconds>0)t.seconds=seconds;
  t.artistId=CleanMeta(meta!=null&&meta.ContainsKey("artistId")?meta["artistId"]:"",120);
  t.albumId=CleanMeta(meta!=null&&meta.ContainsKey("albumId")?meta["albumId"]:"",120);
  t.codec=codec;t.actualQuality=actual;t.sampleRate=sampleRate;t.bitDepth=bitDepth;t.bitRate=bitRate;t.bytes=bytes;
  try{Save("library",ToJson(tracks.Values));}catch{}
  Send(new{kind="downloaded",row=t,song=song,quality=quality,codec=codec,actualQuality=actual,sampleRate=sampleRate,bitDepth=bitDepth,bitRate=bitRate,bytes=bytes});
 }
 protected override void OnFormClosed(FormClosedEventArgs e){
  nativeClosing=true;
  try{EndNativeLogin();}catch{}
  try{StopNativePlayer();}catch{}
  try{lock(nativeDownloadLock)if(nativeJob!=null)nativeJob.Kill();}catch{}
  base.OnFormClosed(e);
 }
}
