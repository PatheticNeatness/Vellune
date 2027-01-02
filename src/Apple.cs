using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class Vellune {
 const string AppleWebLoginUrl="https://music.apple.com/us/login";
 class AppleWebSession {
  public string MediaUserToken="",DeveloperToken="";
 }
 class AppleWebCheck {
  public string State="missing",Error="";
 }
 class AppleWebReply {
  public bool Ok;
  public string Body="",Error="",DeveloperToken="";
  public int Status;
 }
 readonly object appleWebSessionLock=new object();
 readonly SemaphoreSlim appleWebGate=new SemaphoreSlim(1,1);
 AppleWebSession appleWebSession;
 System.Windows.Forms.Timer appleLoginTimer;
 Label appleLoginStatus;
 bool appleLoginActive,appleLoginPolling;
 string appleLoginRejected="";
 string AppleWebSessionPath {get{return Path.Combine(root,"apple-web.bin");}}
 string AppleWebClearMarker {get{return Path.Combine(root,"apple-web-clear");}}

 AppleWebSession LoadAppleWebSession(){
  lock(appleWebSessionLock){
   if(appleWebSession!=null)return appleWebSession;
   try{
    if(!File.Exists(AppleWebSessionPath))return null;
    byte[] raw=ProtectedData.Unprotect(File.ReadAllBytes(AppleWebSessionPath),null,DataProtectionScope.CurrentUser);
    var data=json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(raw));
    string media=Str(data,"mediaUserToken"),developer=Str(data,"developerToken");
    if(media.Length==0)return null;
    appleWebSession=new AppleWebSession{MediaUserToken=media,DeveloperToken=developer};
    return appleWebSession;
   }catch{appleWebSession=null;return null;}
  }
 }
 void SaveAppleWebSessionLocked(AppleWebSession session){
  string raw=json.Serialize(new{mediaUserToken=session.MediaUserToken,developerToken=session.DeveloperToken});
  byte[] blob=ProtectedData.Protect(Encoding.UTF8.GetBytes(raw),null,DataProtectionScope.CurrentUser);
  string temp=AppleWebSessionPath+".tmp";
  File.WriteAllBytes(temp,blob);
  if(File.Exists(AppleWebSessionPath))File.Replace(temp,AppleWebSessionPath,null);else File.Move(temp,AppleWebSessionPath);
 }
 void StoreAppleWebSession(string media,string developer){
  lock(appleWebSessionLock){
   appleWebSession=new AppleWebSession{MediaUserToken=media,DeveloperToken=developer};
   SaveAppleWebSessionLocked(appleWebSession);
  }
  try{if(File.Exists(Path.Combine(root,"developer.bin")))File.Delete(Path.Combine(root,"developer.bin"));}catch{}
 }
 void UpdateAppleWebDeveloperToken(string media,string developer){
  if(String.IsNullOrEmpty(developer))return;
  lock(appleWebSessionLock){
   AppleWebSession session=appleWebSession;
   if(session==null||session.MediaUserToken!=media||session.DeveloperToken==developer)return;
   session.DeveloperToken=developer;
   try{SaveAppleWebSessionLocked(session);}catch{}
  }
 }
 void ClearAppleWebSession(){
  lock(appleWebSessionLock){
   appleWebSession=null;
   try{if(File.Exists(AppleWebSessionPath))File.Delete(AppleWebSessionPath);}catch{}
   try{if(File.Exists(Path.Combine(root,"developer.bin")))File.Delete(Path.Combine(root,"developer.bin"));}catch{}
   try{if(File.Exists(Path.Combine(root,"apple-library.json")))File.Delete(Path.Combine(root,"apple-library.json"));}catch{}
  }
 }
 bool HasAppleWebSession(){return LoadAppleWebSession()!=null;}

 async Task<AppleWebReply> RunWebGetAsync(string path,AppleWebSession session){
  var reply=new AppleWebReply();
  if(!NativeAvailable){reply.Error="VelluneHelper.exe is missing. Restore it to use Apple Music.";return reply;}
  try{
   using(var p=new Process{StartInfo=NativeStartInfo("webget",true)}){
    p.Start();
    string input=json.Serialize(new{path=path,mediaUserToken=session.MediaUserToken,developerToken=session.DeveloperToken});
    p.StandardInput.Write(input);p.StandardInput.Close();
    Task<string> outTask=p.StandardOutput.ReadToEndAsync(),errTask=p.StandardError.ReadToEndAsync();
    bool exited=await Task.Run(()=>p.WaitForExit(50000));
    if(!exited){try{p.Kill();}catch{};try{await Task.Run(()=>p.WaitForExit(2000));}catch{}}
    string stdout=await outTask,stderr=await errTask;
    if(!exited){reply.Error="Apple Music request timed out.";return reply;}
    try{
     var data=json.Deserialize<Dictionary<string,object>>(stdout);
     if(data!=null){
      object body;
      if(data.TryGetValue("body",out body)&&body!=null)reply.Body=json.Serialize(body);
      reply.Error=Str(data,"error");
      reply.Status=(int)Num(data,"status");
      reply.DeveloperToken=Str(data,"developerToken");
     }
    }catch{reply.Error="Could not read the Apple Music response.";}
    if(reply.Error.Length==0&&reply.Body.Length==0)reply.Error=p.ExitCode==0?"Apple Music returned an empty response.":SafeError(stderr,p.ExitCode);
    reply.Ok=reply.Error.Length==0&&reply.Body.Length>0;
    return reply;
   }
  }catch(Exception ex){reply.Error=ex.Message;return reply;}
 }

 async Task<AppleWebCheck> CheckAppleWebSession(bool announce){
  var result=new AppleWebCheck();
  AppleWebSession session=LoadAppleWebSession();
  if(session==null)return result;
  var reply=await RunWebGetAsync("/v1/me/storefront",session);
  if(reply.Ok){
   UpdateAppleWebDeveloperToken(session.MediaUserToken,reply.DeveloperToken);
   result.State="valid";
   if(announce)Send(new{kind="connected"});
   return result;
  }
  result.Error=reply.Error;
  if(reply.Status==401||reply.Status==403){
   ClearAppleWebSession();
   result.State="invalid";
   if(announce)Send(new{kind="authExpired",text="Apple Music web session expired. Connect Apple Music again to refresh your library."});
  }else{
   result.State="failed";
   if(announce)Send(new{kind="note",text="Could not verify Apple Music: "+reply.Error,timeout=7000});
  }
  return result;
 }
 async void ResumeAppleWebSessionLater(){
  try{
   await appleWebGate.WaitAsync();
   try{if(HasAppleWebSession())await CheckAppleWebSession(true);}finally{appleWebGate.Release();}
  }catch{}
 }

 void ShowAppleWebLogin(bool show){
  cloud.Visible=show;
  if(show){cloud.BringToFront();if(apple!=null)apple.Focus();}else home.Focus();
 }
 void SetAppleLoginStatus(string text,bool error){
  if(appleLoginStatus==null)return;
  appleLoginStatus.Text=text??"";
  appleLoginStatus.ForeColor=error?System.Drawing.Color.FromArgb(255,182,168):System.Drawing.Color.FromArgb(198,190,201);
  appleLoginStatus.Visible=!String.IsNullOrEmpty(text);
 }
 void StopAppleWebLogin(){
  appleLoginActive=false;appleLoginPolling=false;
  if(appleLoginTimer!=null)appleLoginTimer.Stop();
 }
 static bool IsAppleHttps(string url){
  Uri uri;
  return Uri.TryCreate(url,UriKind.Absolute,out uri)&&uri.Scheme=="https"&&(uri.Host=="apple.com"||uri.Host.EndsWith(".apple.com",StringComparison.OrdinalIgnoreCase));
 }
 async Task<string> ReadMediaUserToken(CoreWebView2 web){
  string[] urls={"https://music.apple.com/","https://music.apple.com/us/","https://beta.music.apple.com/"};
  foreach(string url in urls){
   try{
    var cookies=await web.CookieManager.GetCookiesAsync(url);
    foreach(var cookie in cookies){
     if(cookie.Name=="media-user-token"&&!String.IsNullOrWhiteSpace(cookie.Value))return cookie.Value;
    }
   }catch{}
  }
  return "";
 }
 async void AppleLoginTick(object sender,EventArgs e){await PollAppleWebLogin();}
 async Task PollAppleWebLogin(){
  if(!appleLoginActive||appleLoginPolling)return;
  var view=apple;
  if(view==null||view.CoreWebView2==null)return;
  appleLoginPolling=true;
  try{
   string token=await ReadMediaUserToken(view.CoreWebView2);
   if(String.IsNullOrEmpty(token)||token==appleLoginRejected||!appleLoginActive||apple!=view)return;
   if(appleLoginTimer!=null)appleLoginTimer.Stop();
   SetAppleLoginStatus("Session found — verifying with Apple Music…",false);
   AppleWebSession session=LoadAppleWebSession();
   if(session==null)session=new AppleWebSession();
   session=new AppleWebSession{MediaUserToken=token,DeveloperToken=session.DeveloperToken};
   var reply=await RunWebGetAsync("/v1/me/storefront",session);
   if(!appleLoginActive||apple!=view)return;
   if(reply.Ok){
    try{StoreAppleWebSession(token,String.IsNullOrEmpty(reply.DeveloperToken)?session.DeveloperToken:reply.DeveloperToken);}
    catch{
     appleLoginRejected=token;
     SetAppleLoginStatus("Could not save the Apple web session. Check write access to the active data folder.",true);
     return;
    }
    try{if(File.Exists(AppleWebClearMarker))File.Delete(AppleWebClearMarker);}catch{}
    StopAppleWebLogin();SetAppleLoginStatus("",false);ShowAppleWebLogin(false);
    Send(new{kind="connected"});
    return;
   }
   appleLoginRejected=token;
   string message=reply.Status==401||reply.Status==403?
    "Apple did not accept this web session yet. Finish signing in or return to Vellune and connect again.":
    "Could not verify Apple Music: "+reply.Error;
   SetAppleLoginStatus(message,true);
  }catch(Exception ex){
   SetAppleLoginStatus("Could not check the Apple web session: "+ex.Message,true);
  }finally{
   appleLoginPolling=false;
   if(appleLoginActive&&appleLoginTimer!=null)appleLoginTimer.Start();
  }
 }
 async Task ShowAppleWebLogin(){
  if(!NativeAvailable){Send(new{kind="note",text="VelluneHelper.exe is missing. Restore it before signing in to Apple Music.",timeout=7000});return;}
  if(appleLoginActive)return;
  appleLoginActive=true;appleLoginPolling=false;appleLoginRejected="";
  try{
   if(apple!=null){try{apple.Dispose();}catch{};apple=null;}
   cloud.Controls.Clear();appleLoginStatus=null;
   var view=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
   apple=view;cloud.Controls.Add(view);
   var status=new Label{Dock=DockStyle.Top,Height=42,Visible=false,Padding=new Padding(16,0,16,0),TextAlign=System.Drawing.ContentAlignment.MiddleLeft,BackColor=Color.FromArgb(25,23,30),ForeColor=Color.FromArgb(198,190,201)};
   appleLoginStatus=status;cloud.Controls.Add(status);
   var back=new Button{Text="‹   Return to Vellune",Dock=DockStyle.Top,Height=45,FlatStyle=FlatStyle.Flat,ForeColor=System.Drawing.Color.White};
   back.Click+=(s,e)=>{StopAppleWebLogin();ShowAppleWebLogin(false);};
   cloud.Controls.Add(back);ShowAppleWebLogin(true);
   await view.EnsureCoreWebView2Async(env);
   if(!appleLoginActive||apple!=view)return;
   var web=view.CoreWebView2;
   web.NavigationStarting+=(s,e)=>{
    Uri uri;
    if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out uri)){e.Cancel=true;return;}
    if(uri.Scheme=="about")return;
    if(uri.Scheme!="https"||!(uri.Host=="apple.com"||uri.Host.EndsWith(".apple.com",StringComparison.OrdinalIgnoreCase)))e.Cancel=true;
   };
   web.NewWindowRequested+=(s,e)=>{
    e.Handled=true;
    if(IsAppleHttps(e.Uri)){try{web.Navigate(e.Uri);}catch{}}
   };
   if(File.Exists(AppleWebClearMarker)){
    try{web.CookieManager.DeleteAllCookies();}catch{}
    try{File.Delete(AppleWebClearMarker);}catch{}
   }
   if(appleLoginTimer==null){
    appleLoginTimer=new System.Windows.Forms.Timer{Interval=650};
    appleLoginTimer.Tick+=AppleLoginTick;
   }
   SetAppleLoginStatus("Sign in with your Apple Music account. Vellune only keeps the web session token, never your password.",false);
   web.Navigate(AppleWebLoginUrl);
   appleLoginTimer.Start();
  }catch(Exception ex){
   StopAppleWebLogin();SetAppleLoginStatus("Could not open Apple's sign-in page: "+ex.Message,true);
   Send(new{kind="note",text="Could not open Apple's sign-in page: "+ex.Message,timeout=7000});
  }
 }
 async Task StartAppleWebLogin(){
  var check=new AppleWebCheck();
  await appleWebGate.WaitAsync();
  try{check=await CheckAppleWebSession(false);}
  finally{appleWebGate.Release();}
  if(check.State=="valid"){Send(new{kind="connected"});return;}
  if(check.State=="invalid"){Send(new{kind="authExpired",text="Apple Music web session expired. Connect Apple Music again to refresh your library."});await ShowAppleWebLogin();return;}
  if(check.State=="failed"){Send(new{kind="note",text="Could not verify Apple Music: "+check.Error,timeout=7000});return;}
  await ShowAppleWebLogin();
 }

 void DisconnectAppleWeb(){
  StopAppleWebLogin();ClearAppleWebSession();
  bool cleared=false;
  if(home!=null&&home.CoreWebView2!=null){
   try{home.CoreWebView2.CookieManager.DeleteAllCookies();cleared=true;}catch{}
  }
  if(apple!=null&&apple.CoreWebView2!=null){
   try{apple.CoreWebView2.CookieManager.DeleteAllCookies();cleared=true;}catch{}
  }
  if(!cleared){try{File.WriteAllText(AppleWebClearMarker,"1");}catch{}}
  SetAppleLoginStatus("",false);ShowAppleWebLogin(false);
  Send(new{kind="disconnected"});
 }
 async Task AppleRequest(string request){
  var m=json.Deserialize<Dictionary<string,object>>(request);
  var cmd=Str(m,"cmd");
  if(cmd=="connect"){await StartAppleWebLogin();return;}
  if(cmd=="forget"){DisconnectAppleWeb();return;}
  if(cmd=="nativeStatus"){await RefreshNativeStatus();return;}
  if(cmd=="nativeLogin"){await StartNativeLogin(Str(m,"username"),Str(m,"password"));return;}
  if(cmd=="nativeLoginCode"){SendNativeLoginCode(Str(m,"code"));return;}
  if(cmd=="nativeLoginResend"){SendNativeLoginResend();return;}
  if(cmd=="nativeLoginCancel"){EndNativeLogin();await RefreshNativeStatus();Send(new{kind="nativeLoginDone"});return;}
  if(cmd=="nativeLogout"){await SignOutNative();return;}
  if(cmd=="nativeDevices"){await SendNativeDevices();return;}
  if(cmd=="nativeDownload"){
   var meta=m.ContainsKey("meta")?m["meta"] as Dictionary<string,object>:null;
   await DownloadNativeSong(Str(m,"song"),Str(m,"quality"),meta);return;
  }
  if(cmd=="play"){await NativePlay(m);return;}
  if(cmd=="playfile"){NativePlayFile(m);return;}
  if(cmd=="pause"||cmd=="resume"||cmd=="seek"||cmd=="volume"||cmd=="stop"||cmd=="dsp"){
   NativeTransport(m);return;
  }
  if(cmd=="get"){
   string path=Str(m,"path"),id=Str(m,"id");
   AppleWebSession session=LoadAppleWebSession();
   if(session==null){Send(new{kind="response",id=id,error="Connect Apple Music first."});return;}
   try{
    if(!(path.StartsWith("/v1/me/")||path.StartsWith("/v1/catalog/"))||path.Contains("..")||path.Contains("\\")||path.Contains("#"))throw new Exception("Invalid library path.");
    var reply=await RunWebGetAsync(path,session);
    if(!reply.Ok){
     string message=reply.Status==401||reply.Status==403?"Apple Music web session expired. Reconnect Apple Music to continue.":reply.Error;
     Send(new{kind="response",id=id,error=message});
     return;
    }
    UpdateAppleWebDeveloperToken(session.MediaUserToken,reply.DeveloperToken);
    Send(new{kind="response",id=id,body=reply.Body});
   }catch(Exception ex){Send(new{kind="response",id=id,error=ex.Message});}
  }
 }
}
