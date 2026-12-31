using System;
using System.IO;
using System.Threading.Tasks;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class Vellune {
 const string KitOrigin="https://kit.sonora.invalid/";
 string TokenPath {get{return Path.Combine(root,"developer.bin");}}
 string developer,userToken;
 HttpClient api=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(30)};
 void KitMessage(object message){apple.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));}
 void ShowKit(bool show){
  cloud.Visible=show;
  if(show){cloud.BringToFront();apple.Focus();}else home.Focus();
 }
 async Task StartKit(string jwt){
  if(jwt.Length>0){
   if(jwt.Length>8192||!Regex.IsMatch(jwt,@"^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$"))throw new Exception("Use a signed developer JWT, never a private key.");
   File.WriteAllBytes(TokenPath,ProtectedData.Protect(Encoding.UTF8.GetBytes(jwt),null,DataProtectionScope.CurrentUser));
  }
  developer=Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(TokenPath),null,DataProtectionScope.CurrentUser));
  if(apple!=null){apple.Dispose();cloud.Controls.Clear();}
  userToken=null;
  var view=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
  apple=view;cloud.Controls.Add(view);
  var back=new Button{Text="‹   Return to Vellune",Dock=DockStyle.Top,Height=45,FlatStyle=FlatStyle.Flat,ForeColor=System.Drawing.Color.White};
  back.Click+=(s,e)=>ShowKit(false);cloud.Controls.Add(back);ShowKit(true);
  await view.EnsureCoreWebView2Async(env);
  var web=view.CoreWebView2;
  web.NavigationStarting+=(s,e)=>e.Cancel=e.Uri!=KitOrigin;
  web.AddWebResourceRequestedFilter(KitOrigin,CoreWebView2WebResourceContext.Document);
  web.WebResourceRequested+=(s,e)=>e.Response=env.CreateWebResourceResponse(typeof(Vellune).Assembly.GetManifestResourceStream("kit.html"),200,"OK","Content-Type: text/html; charset=utf-8");
  web.WebMessageReceived+=(s,e)=>{
   if(view!=apple||e.Source!=KitOrigin||developer==null)return;
   try{
    var m=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
    string type=(string)m["kind"];
    if(type=="sdk"){
     if(testing){File.AppendAllText(Path.Combine(root,"log.txt"),"MusicKit SDK loaded "+m["info"]+"\n");ShowKit(false);return;}
     KitMessage(new{cmd="configure",token=developer});
    }else if(type=="authorized"){
     userToken=(string)m["token"];if(String.IsNullOrEmpty(userToken))return;
     ShowKit(false);Send(new{kind="connected"});
    }else if(type=="status"||type=="kitError"||type=="ended")Send(m);
    else if(type=="signedOut"){ShowKit(false);}
   }catch{Send(new{kind="note",text="Could not read MusicKit response."});}
  };
  web.Navigate(KitOrigin);
 }
 async Task AppleRequest(string request){
  var m=json.Deserialize<Dictionary<string,object>>(request);
  var cmd=Str(m,"cmd");
  if(cmd=="connect"){await StartKit(Str(m,"token"));return;}
  if(cmd=="forget"){
   userToken=developer=null;
   if(File.Exists(TokenPath))File.Delete(TokenPath);
   if(apple!=null){if(apple.CoreWebView2!=null)KitMessage(new{cmd="logout"});ShowKit(false);}
   Send(new{kind="disconnected"});return;
  }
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
  if(cmd=="pause"||cmd=="resume"||cmd=="seek"||cmd=="volume"||cmd=="stop"){
   bool useNative;
   lock(nativeStateLock)useNative=nativeActive||(cmd=="stop"&&nativePlayer!=null&&!nativePlayer.HasExited);
   if(useNative&&NativeTransport(m))return;
   KitMessage(m);return;
  }
  if(String.IsNullOrEmpty(userToken)){Send(new{kind="kitError",text="Connect Apple Music first."});return;}
  if(cmd=="get"){
   string path=Str(m,"path"),session=userToken;
   try{
    if(!(path.StartsWith("/v1/me/")||path.StartsWith("/v1/catalog/"))||path.Contains(".."))throw new Exception("Invalid library path.");
    using(var req=new HttpRequestMessage(HttpMethod.Get,"https://api.music.apple.com"+path)){
     req.Headers.Add("Authorization","Bearer "+developer);
     req.Headers.Add("Music-User-Token",session);
     using(var result=await api.SendAsync(req)){
      if(!result.IsSuccessStatusCode)throw new Exception("Apple Music returned "+(int)result.StatusCode+". Check your subscription and developer token.");
      string body=await result.Content.ReadAsStringAsync();
      if(session!=userToken)throw new Exception("Session changed.");
      Send(new{kind="response",id=Str(m,"id"),body});
     }
    }
   }catch(Exception ex){Send(new{kind="response",id=Str(m,"id"),error=ex.Message});}
  }
 }
}
