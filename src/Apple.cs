using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class Vellune {
 const string AppleWebLoginUrl="https://music.apple.com/us/login";
 class AppleWebSession {
  public string MediaUserToken="",DeveloperToken="";
  public long SavedAt;
 }
 class AppleWebCheck {
  public string State="missing",Error="",Storefront="";
  public bool? SubscriptionActive;
  public long SavedAt;
 }
 class AppleWebReply {
  public bool Ok;
  public string Body="",Error="",DeveloperToken="";
  public int Status;
 }
 class LyricLineItem {
  public long startMs;
  public long endMs;
  public string text="";
 }
 readonly object appleWebSessionLock=new object();
 readonly SemaphoreSlim appleWebGate=new SemaphoreSlim(1,1);
 AppleWebSession appleWebSession;
 System.Windows.Forms.Timer appleLoginTimer;
 Label appleLoginStatus;
 bool appleLoginActive,appleLoginPolling,appleLoginClearCookies;
 string appleLoginRejected="";
 string AppleWebSessionPath {get{return Path.Combine(root,"apple-web.bin");}}
 string AppleWebClearMarker {get{return Path.Combine(root,"apple-web-clear");}}
 static long UnixMsNow(){
  return (long)(DateTime.UtcNow-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;
 }

 AppleWebSession LoadAppleWebSession(){
  lock(appleWebSessionLock){
   if(appleWebSession!=null)return appleWebSession;
   try{
    if(!File.Exists(AppleWebSessionPath))return null;
    byte[] raw=ProtectedData.Unprotect(File.ReadAllBytes(AppleWebSessionPath),null,DataProtectionScope.CurrentUser);
    var data=ParseJsonDict(Encoding.UTF8.GetString(raw));
    string media=Str(data,"mediaUserToken"),developer=Str(data,"developerToken");
    if(media.Length==0)return null;
    long savedAt=(long)Num(data,"savedAt",0);
    if(savedAt<=0){
     try{savedAt=(long)(File.GetLastWriteTimeUtc(AppleWebSessionPath)-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds;}catch{}
    }
    appleWebSession=new AppleWebSession{MediaUserToken=media,DeveloperToken=developer,SavedAt=savedAt};
    return appleWebSession;
   }catch{appleWebSession=null;return null;}
  }
 }
 void SaveAppleWebSessionLocked(AppleWebSession session){
  if(session.SavedAt<=0)session.SavedAt=UnixMsNow();
  string raw=ToJson(new{mediaUserToken=session.MediaUserToken,developerToken=session.DeveloperToken,savedAt=session.SavedAt});
  byte[] blob=ProtectedData.Protect(Encoding.UTF8.GetBytes(raw),null,DataProtectionScope.CurrentUser);
  string temp=AppleWebSessionPath+".tmp";
  File.WriteAllBytes(temp,blob);
  if(File.Exists(AppleWebSessionPath))File.Replace(temp,AppleWebSessionPath,null);else File.Move(temp,AppleWebSessionPath);
 }
 void StoreAppleWebSession(string media,string developer){
  lock(appleWebSessionLock){
   appleWebSession=new AppleWebSession{MediaUserToken=media,DeveloperToken=developer,SavedAt=UnixMsNow()};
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
    string input=ToJson(new{path=path,mediaUserToken=session.MediaUserToken,developerToken=session.DeveloperToken});
    p.StandardInput.Write(input);p.StandardInput.Close();
    Task<string> outTask=p.StandardOutput.ReadToEndAsync(),errTask=p.StandardError.ReadToEndAsync();
    bool exited=await Task.Run(()=>p.WaitForExit(50000));
    if(!exited){try{p.Kill();}catch{};try{await Task.Run(()=>p.WaitForExit(2000));}catch{}}
    string stdout=await outTask,stderr=await errTask;
    if(!exited){reply.Error="Apple Music request timed out.";return reply;}
    try{
     using(var doc=JsonDocument.Parse(stdout)){
      var rootEl=doc.RootElement;
      if(rootEl.ValueKind==JsonValueKind.Object){
       JsonElement bodyEl;
       if(rootEl.TryGetProperty("body",out bodyEl)&&bodyEl.ValueKind!=JsonValueKind.Null&&bodyEl.ValueKind!=JsonValueKind.Undefined)
        reply.Body=bodyEl.GetRawText();
       JsonElement errEl;
       if(rootEl.TryGetProperty("error",out errEl)&&errEl.ValueKind==JsonValueKind.String)reply.Error=errEl.GetString()??"";
       JsonElement stEl;
       if(rootEl.TryGetProperty("status",out stEl)&&stEl.ValueKind==JsonValueKind.Number)reply.Status=stEl.GetInt32();
       JsonElement dtEl;
       if(rootEl.TryGetProperty("developerToken",out dtEl)&&dtEl.ValueKind==JsonValueKind.String)reply.DeveloperToken=dtEl.GetString()??"";
      }
     }
    }catch{reply.Error="Could not read the Apple Music response.";}
    if(reply.Error.Length==0&&reply.Body.Length==0)reply.Error=p.ExitCode==0?"Apple Music returned an empty response.":SafeError(stderr,p.ExitCode);
    reply.Ok=reply.Error.Length==0&&reply.Body.Length>0;
    return reply;
   }
  }catch(Exception ex){reply.Error=ex.Message;return reply;}
 }
 string ParseStorefrontId(string body){
  try{
   var rootObj=ParseJsonDict(body);
   object dataObj;
   if(rootObj!=null&&rootObj.TryGetValue("data",out dataObj)){
    var arr=dataObj as object[];
    if(arr!=null&&arr.Length>0){
     var first=arr[0] as Dictionary<string,object>;
     if(first!=null)return Str(first,"id").ToLowerInvariant();
    }
   }
  }catch{}
  return "";
 }
 bool? ParseSubscriptionActive(string body){
  try{
   var rootObj=ParseJsonDict(body);
   object metaObj;
   if(rootObj!=null&&rootObj.TryGetValue("meta",out metaObj)){
    var meta=metaObj as Dictionary<string,object>;
    object subObj;
    if(meta!=null&&meta.TryGetValue("subscription",out subObj)){
     var sub=subObj as Dictionary<string,object>;
     object activeObj;
     if(sub!=null&&sub.TryGetValue("active",out activeObj)&&activeObj!=null){
      return Convert.ToBoolean(activeObj,CultureInfo.InvariantCulture);
     }
    }
   }
  }catch{}
  return null;
 }
 async Task<AppleWebCheck> CheckAppleWebSession(bool announce,bool isResume,bool deferSubscription=false){
  var result=new AppleWebCheck();
  AppleWebSession session=LoadAppleWebSession();
  if(session==null)return result;
  result.SavedAt=session.SavedAt;
  var reply=await RunWebGetAsync("/v1/me/storefront",session);
  if(reply.Ok){
   UpdateAppleWebDeveloperToken(session.MediaUserToken,reply.DeveloperToken);
   result.State="valid";
   result.Storefront=ParseStorefrontId(reply.Body);
   if(isResume&&deferSubscription){
    if(announce){
     Send(new{
      kind="sessionResumed",
      storefront=result.Storefront,
      subscriptionActive=(bool?)null,
      savedAt=result.SavedAt
     });
    }
    var freshSess=LoadAppleWebSession();
    string sfCopy=result.Storefront;
    long savedCopy=result.SavedAt;
    if(freshSess!=null){
     _=Task.Run(async ()=>{
      try{
       var subReply=await RunWebGetAsync("/v1/me/account?meta=subscription",freshSess);
       if(subReply.Ok){
        UpdateAppleWebDeveloperToken(freshSess.MediaUserToken,subReply.DeveloperToken);
        bool? subAct=ParseSubscriptionActive(subReply.Body);
        Send(new{kind="accountInfo",signedIn=true,verified=true,storefront=sfCopy,subscriptionActive=subAct,savedAt=savedCopy,error=""});
       }
      }catch{}
     });
    }
    return result;
   }
   try{
    var subReply=await RunWebGetAsync("/v1/me/account?meta=subscription",session);
    if(subReply.Ok){
     UpdateAppleWebDeveloperToken(session.MediaUserToken,subReply.DeveloperToken);
     result.SubscriptionActive=ParseSubscriptionActive(subReply.Body);
    }
   }catch{}
   if(announce){
    Send(new{
     kind=isResume?"sessionResumed":"connected",
     storefront=result.Storefront,
     subscriptionActive=result.SubscriptionActive,
     savedAt=result.SavedAt
    });
   }
   return result;
  }
  result.Error=reply.Error;
  if(reply.Status==401||reply.Status==403){
   ClearAppleWebSession();
   result.State="invalid";
   if(announce)Send(new{kind="authExpired",text="Apple Music web session expired. Connect Apple Music again to refresh your library."});
  }else{
   result.State="failed";
   if(announce&&!isResume)Send(new{kind="note",text="Could not verify Apple Music: "+reply.Error,timeout=7000});
   if(announce&&isResume)Send(new{kind="sessionOffline",error=reply.Error,savedAt=result.SavedAt});
  }
  return result;
 }
 async void ResumeAppleWebSessionLater(){
  try{
   await appleWebGate.WaitAsync();
   try{
    if(!HasAppleWebSession())return;
    var first=await CheckAppleWebSession(false,true,true);
    if(first.State=="valid"){
     Send(new{kind="sessionResumed",storefront=first.Storefront,subscriptionActive=first.SubscriptionActive,savedAt=first.SavedAt});
     return;
    }
    if(first.State=="invalid"){
     Send(new{kind="authExpired",text="Apple Music web session expired. Connect Apple Music again to refresh your library."});
     return;
    }
    // Transient startup failure — retry once automatically before falling back to offline mode
    await Task.Delay(1800);
    if(HasAppleWebSession())await CheckAppleWebSession(true,true,true);
   }finally{appleWebGate.Release();}
  }catch{}
 }
 async Task SendAccountInfo(){
  AppleWebSession session=LoadAppleWebSession();
  if(session==null){
   Send(new{kind="accountInfo",signedIn=false,storefront="",subscriptionActive=(bool?)null,savedAt=0L,error=""});
   return;
  }
  var check=await CheckAppleWebSession(false,true);
  Send(new{
   kind="accountInfo",
   signedIn=check.State=="valid"||check.State=="failed",
   verified=check.State=="valid",
   storefront=check.Storefront,
   subscriptionActive=check.SubscriptionActive,
   savedAt=check.SavedAt,
   error=check.Error
  });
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
    string sf=ParseStorefrontId(reply.Body);
    try{StoreAppleWebSession(token,String.IsNullOrEmpty(reply.DeveloperToken)?session.DeveloperToken:reply.DeveloperToken);}
    catch{
     appleLoginRejected=token;
     SetAppleLoginStatus("Could not save the Apple web session. Check write access to the active data folder.",true);
     return;
    }
    bool? subActive=null;
    try{
     var fresh=LoadAppleWebSession();
     if(fresh!=null){
      var subReply=await RunWebGetAsync("/v1/me/account?meta=subscription",fresh);
      if(subReply.Ok)subActive=ParseSubscriptionActive(subReply.Body);
     }
    }catch{}
    try{if(File.Exists(AppleWebClearMarker))File.Delete(AppleWebClearMarker);}catch{}
    StopAppleWebLogin();SetAppleLoginStatus("",false);ShowAppleWebLogin(false);
    var saved=LoadAppleWebSession();
    Send(new{kind="connected",storefront=sf,subscriptionActive=subActive,savedAt=saved!=null?saved.SavedAt:UnixMsNow()});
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
  bool forceClear=appleLoginClearCookies;appleLoginClearCookies=false;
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
   if(forceClear||File.Exists(AppleWebClearMarker)){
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
 async Task StartAppleWebLogin(bool forceLogin=false){
  if(forceLogin){
   if(appleLoginActive)return;
   appleLoginClearCookies=true;
   await ShowAppleWebLogin();
   return;
  }
  var check=new AppleWebCheck();
  await appleWebGate.WaitAsync();
  try{check=await CheckAppleWebSession(false,false);}
  finally{appleWebGate.Release();}
  if(check.State=="valid"){Send(new{kind="connected",storefront=check.Storefront,subscriptionActive=check.SubscriptionActive,savedAt=check.SavedAt});return;}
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

 // ---- Synced Lyrics (Apple Music TTML + LRCLIB fallback + disk cache, matching Takt) ----
 static readonly Regex TtmlPRegex=new Regex(@"<p\b([^>]*)>(.*?)</p>",RegexOptions.Singleline|RegexOptions.IgnoreCase);
 static readonly Regex TtmlAttrRegex=new Regex(@"([a-zA-Z0-9:_-]+)\s*=\s*(?:""([^""]*)""|'([^']*)')");
 static readonly Regex TtmlSpanBeginRegex=new Regex(@"<span\b[^>]*\bbegin\s*=\s*(?:""([^""]*)""|'([^']*)')",RegexOptions.Singleline|RegexOptions.IgnoreCase);
 static readonly Regex TtmlSpanEndRegex=new Regex(@"<span\b[^>]*\bend\s*=\s*(?:""([^""]*)""|'([^']*)')",RegexOptions.Singleline|RegexOptions.IgnoreCase);
 static readonly Regex TagStripRegex=new Regex(@"<[^>]+>");
 static readonly Regex MultiSpaceRegex=new Regex(@"\s+");
 static readonly Regex LrcTagRegex=new Regex(@"\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]");
 static readonly Regex XmlDecEntityRegex=new Regex(@"&#(\d+);");
 static readonly Regex XmlHexEntityRegex=new Regex(@"&#x([0-9a-fA-F]+);");

 static string DecodeXmlEntities(string text){
  if(String.IsNullOrEmpty(text))return "";
  string s=text.Replace("&amp;","&").Replace("&apos;","'").Replace("&quot;","\"").Replace("&lt;","<").Replace("&gt;",">");
  s=XmlDecEntityRegex.Replace(s,m=>{int code;return int.TryParse(m.Groups[1].Value,out code)?((char)code).ToString():m.Value;});
  s=XmlHexEntityRegex.Replace(s,m=>{int code;return int.TryParse(m.Groups[1].Value,NumberStyles.HexNumber,CultureInfo.InvariantCulture,out code)?((char)code).ToString():m.Value;});
  return s;
 }
 static long ParseTtmlTimestamp(string raw){
  if(String.IsNullOrWhiteSpace(raw))return -1;
  string v=raw.Trim();
  double d;
  if(v.EndsWith("ms",StringComparison.OrdinalIgnoreCase)){
   return double.TryParse(v.Substring(0,v.Length-2),NumberStyles.Float,CultureInfo.InvariantCulture,out d)?(long)d:-1;
  }
  if(v.EndsWith("min",StringComparison.OrdinalIgnoreCase)){
   return double.TryParse(v.Substring(0,v.Length-3),NumberStyles.Float,CultureInfo.InvariantCulture,out d)?(long)(d*60000.0):-1;
  }
  if(v.EndsWith("m",StringComparison.OrdinalIgnoreCase)){
   return double.TryParse(v.Substring(0,v.Length-1),NumberStyles.Float,CultureInfo.InvariantCulture,out d)?(long)(d*60000.0):-1;
  }
  if(v.EndsWith("s",StringComparison.OrdinalIgnoreCase)){
   return double.TryParse(v.Substring(0,v.Length-1),NumberStyles.Float,CultureInfo.InvariantCulture,out d)?(long)(d*1000.0):-1;
  }
  string[] parts=v.Split(':');
  if(parts.Length==1){
   return double.TryParse(parts[0],NumberStyles.Float,CultureInfo.InvariantCulture,out d)?(long)(d*1000.0):-1;
  }
  if(parts.Length==2){
   long m;double s;
   if(long.TryParse(parts[0],NumberStyles.Integer,CultureInfo.InvariantCulture,out m)&&double.TryParse(parts[1],NumberStyles.Float,CultureInfo.InvariantCulture,out s))
    return m*60000L+(long)(s*1000.0);
   return -1;
  }
  if(parts.Length>=3){
   long h,m;double s;
   if(long.TryParse(parts[0],NumberStyles.Integer,CultureInfo.InvariantCulture,out h)&&long.TryParse(parts[1],NumberStyles.Integer,CultureInfo.InvariantCulture,out m)&&double.TryParse(parts[2],NumberStyles.Float,CultureInfo.InvariantCulture,out s))
    return h*3600000L+m*60000L+(long)(s*1000.0);
   return -1;
  }
  return -1;
 }
 static List<LyricLineItem> ParseTtml(string ttml,out bool isSynced){
  var list=new List<LyricLineItem>();
  isSynced=false;
  if(String.IsNullOrEmpty(ttml))return list;
  foreach(Match m in TtmlPRegex.Matches(ttml)){
   string attrsRaw=m.Groups[1].Value;
   string inner=m.Groups[2].Value;
   long beginMs=-1,endMs=-1;
   foreach(Match am in TtmlAttrRegex.Matches(attrsRaw)){
    string k=am.Groups[1].Value;
    string val=am.Groups[2].Success?am.Groups[2].Value:am.Groups[3].Value;
    if(k=="begin")beginMs=ParseTtmlTimestamp(val);
    else if(k=="end")endMs=ParseTtmlTimestamp(val);
   }
   // Apple syllable-lyrics TTML often carries begin/end only on child <span> elements
   if(beginMs<0){
    var sb=TtmlSpanBeginRegex.Match(inner);
    if(sb.Success){
     string val=sb.Groups[1].Success?sb.Groups[1].Value:sb.Groups[2].Value;
     beginMs=ParseTtmlTimestamp(val);
    }
   }
   if(endMs<0){
    var seMatches=TtmlSpanEndRegex.Matches(inner);
    if(seMatches.Count>0){
     var last=seMatches[seMatches.Count-1];
     string val=last.Groups[1].Success?last.Groups[1].Value:last.Groups[2].Value;
     endMs=ParseTtmlTimestamp(val);
    }
   }
   string text=DecodeXmlEntities(TagStripRegex.Replace(inner," ").Replace("\r"," ").Replace("\n"," "));
   text=MultiSpaceRegex.Replace(text," ").Trim();
   if(text.Length==0)continue;
   if(beginMs>=0)isSynced=true;
   list.Add(new LyricLineItem{startMs=beginMs,endMs=endMs,text=text});
  }
  if(isSynced){
   // Fill any missing line start from the previous line's end so every line in a synced track is tappable
   for(int i=0;i<list.Count;i++){
    if(list[i].startMs<0){
     if(i>0&&list[i-1].endMs>=0)list[i].startMs=list[i-1].endMs;
     else if(i>0&&list[i-1].startMs>=0)list[i].startMs=list[i-1].startMs;
    }
   }
   list.Sort((a,b)=>(a.startMs<0?long.MaxValue:a.startMs).CompareTo(b.startMs<0?long.MaxValue:b.startMs));
  }
  return list;
 }
 static List<LyricLineItem> ParseLrcText(string lrc){
  var raw=new List<KeyValuePair<long,string>>();
  if(String.IsNullOrEmpty(lrc))return new List<LyricLineItem>();
  foreach(string line in lrc.Split(new[]{"\r\n","\n"},StringSplitOptions.None)){
   var matches=LrcTagRegex.Matches(line);
   if(matches.Count==0)continue;
   string text=LrcTagRegex.Replace(line,"").Trim();
   if(text.Length==0)continue;
   foreach(Match m in matches){
    long min,sec;
    if(!long.TryParse(m.Groups[1].Value,out min)||!long.TryParse(m.Groups[2].Value,out sec))continue;
    string frac=m.Groups[3].Success?m.Groups[3].Value:"";
    long ms=0,parsedFrac=0;
    if(frac.Length>0&&long.TryParse(frac.Length>3?frac.Substring(0,3):frac,out parsedFrac)){
     if(frac.Length==1)ms=parsedFrac*100L;
     else if(frac.Length==2)ms=parsedFrac*10L;
     else ms=parsedFrac;
    }
    raw.Add(new KeyValuePair<long,string>(min*60000L+sec*1000L+ms,text));
   }
  }
  raw.Sort((a,b)=>a.Key.CompareTo(b.Key));
  var result=new List<LyricLineItem>(raw.Count);
  for(int i=0;i<raw.Count;i++){
   long nextStart=(i+1<raw.Count)?raw[i+1].Key:(raw[i].Key+5000L);
   result.Add(new LyricLineItem{startMs=raw[i].Key,endMs=nextStart,text=raw[i].Value});
  }
  return result;
 }
 string ExtractTtmlFromAppleResponse(string body){
  try{
   var rootObj=ParseJsonDict(body);
   object dataObj;
   if(rootObj!=null&&rootObj.TryGetValue("data",out dataObj)){
    var arr=dataObj as object[];
    if(arr!=null&&arr.Length>0){
     var first=arr[0] as Dictionary<string,object>;
     object attrsObj;
     if(first!=null&&first.TryGetValue("attributes",out attrsObj)){
      var attrs=attrsObj as Dictionary<string,object>;
      if(attrs!=null)return Str(attrs,"ttml");
     }
    }
   }
  }catch{}
  return "";
 }
 async Task<Dictionary<string,object>> FetchFromLrcLibAsync(string title,string artist,string album,double seconds){
  if(String.IsNullOrWhiteSpace(title)||String.IsNullOrWhiteSpace(artist))return null;
  try{
   string qs="track_name="+Uri.EscapeDataString(title.Trim())+"&artist_name="+Uri.EscapeDataString(artist.Trim());
   if(!String.IsNullOrWhiteSpace(album)&&!album.Equals("Unknown album",StringComparison.OrdinalIgnoreCase))
    qs+="&album_name="+Uri.EscapeDataString(album.Trim());
   if(seconds>1)qs+="&duration="+((int)Math.Round(seconds)).ToString(CultureInfo.InvariantCulture);
   using(var resp=await sharedHttp.GetAsync("https://lrclib.net/api/get?"+qs)){
    if(resp.IsSuccessStatusCode){
     string text=await resp.Content.ReadAsStringAsync();
     var d=ParseJsonDict(text);
     if(d!=null&&(!String.IsNullOrWhiteSpace(Str(d,"syncedLyrics"))||!String.IsNullOrWhiteSpace(Str(d,"plainLyrics"))))return d;
    }
   }
  }catch{}
  try{
   string qs="track_name="+Uri.EscapeDataString(title.Trim())+"&artist_name="+Uri.EscapeDataString(artist.Trim());
   using(var resp=await sharedHttp.GetAsync("https://lrclib.net/api/search?"+qs)){
    if(resp.IsSuccessStatusCode){
     string text=await resp.Content.ReadAsStringAsync();
     var arr=ParseJsonObject(text) as object[];
     if(arr!=null){
      Dictionary<string,object> plainFallback=null;
      foreach(object item in arr){
       var d=item as Dictionary<string,object>;
       if(d==null)continue;
       if(!String.IsNullOrWhiteSpace(Str(d,"syncedLyrics")))return d;
       if(plainFallback==null&&!String.IsNullOrWhiteSpace(Str(d,"plainLyrics")))plainFallback=d;
      }
      if(plainFallback!=null)return plainFallback;
     }
    }
   }
  }catch{}
  return null;
 }
 async Task FetchLyricsAsync(Dictionary<string,object> m){
  string reqId=Str(m,"id");
  string trackKey=Str(m,"trackKey");
  string songId=Str(m,"song");
  string storefront=Str(m,"storefront","us").Trim().ToLowerInvariant();
  if(!Regex.IsMatch(storefront,"^[a-z]{2}$"))storefront="us";
  string title=Str(m,"title"),artist=Str(m,"artist"),album=Str(m,"album");
  double seconds=Num(m,"seconds",0);

  string cacheKey="lyrics2_"+(String.IsNullOrEmpty(songId)?trackKey:songId);
  string cachedJson=await Task.Run(()=>ReadCacheEntry(cacheKey));
  if(!String.IsNullOrEmpty(cachedJson)){
   try{
    var cachedObj=ParseJsonDict(cachedJson);
    if(cachedObj!=null){
     cachedObj["kind"]="lyricsData";
     cachedObj["id"]=reqId;
     cachedObj["trackKey"]=trackKey;
     cachedObj["cached"]=true;
     Send(cachedObj);
     return;
    }
   }catch{}
  }

  List<LyricLineItem> lines=null;
  bool isSynced=false;
  string source="";

  // 1) Try Apple Music TTML (syllable-lyrics then standard lyrics) when web session exists
  AppleWebSession session=LoadAppleWebSession();
  if(session!=null&&Regex.IsMatch(songId??"","^[0-9]+$")){
   string[] paths={
    "/v1/catalog/"+storefront+"/songs/"+songId+"/syllable-lyrics",
    "/v1/catalog/"+storefront+"/songs/"+songId+"/lyrics"
   };
   foreach(string path in paths){
    var reply=await RunWebGetAsync(path,session);
    if(!reply.Ok)continue;
    UpdateAppleWebDeveloperToken(session.MediaUserToken,reply.DeveloperToken);
    string ttml=ExtractTtmlFromAppleResponse(reply.Body);
    if(!String.IsNullOrEmpty(ttml)){
     bool syncedFlag;
     var parsed=ParseTtml(ttml,out syncedFlag);
     if(parsed.Count>0){
      lines=parsed;isSynced=syncedFlag;source="Apple Music";
      break;
     }
    }
   }
  }

  // 2) Fallback to LRCLIB (exact match then search)
  if(lines==null||lines.Count==0){
   var lrcMatch=await FetchFromLrcLibAsync(title,artist,album,seconds);
   if(lrcMatch!=null){
    string syncedRaw=Str(lrcMatch,"syncedLyrics");
    if(!String.IsNullOrWhiteSpace(syncedRaw)){
     var parsed=ParseLrcText(syncedRaw);
     if(parsed.Count>0){lines=parsed;isSynced=true;source="LRCLIB";}
    }
    if(lines==null||lines.Count==0){
     string plainRaw=Str(lrcMatch,"plainLyrics");
     if(!String.IsNullOrWhiteSpace(plainRaw)){
      var plainList=new List<LyricLineItem>();
      foreach(string rawLine in plainRaw.Split(new[]{"\r\n","\n"},StringSplitOptions.None)){
       string trimmed=rawLine.Trim();
       if(trimmed.Length>0)plainList.Add(new LyricLineItem{startMs=-1,endMs=-1,text=trimmed});
      }
      if(plainList.Count>0){lines=plainList;isSynced=false;source="LRCLIB";}
     }
    }
   }
  }

  if(lines!=null&&lines.Count>0){
   var payload=new Dictionary<string,object>{
    {"lines",lines},
    {"isSynced",isSynced},
    {"source",source}
   };
   string toSave=ToJson(payload);
   await Task.Run(()=>WriteCacheEntry(cacheKey,toSave));
   Send(new{kind="lyricsData",id=reqId,trackKey=trackKey,lines=lines,isSynced=isSynced,source=source,cached=false});
  }else{
   Send(new{kind="lyricsData",id=reqId,trackKey=trackKey,lines=new object[0],isSynced=false,source="",cached=false});
  }
 }

 async Task SetAppleFavoriteAsync(Dictionary<string,object> m){
  string reqId=Str(m,"id");
  string catalogId=Str(m,"song").Trim();
  string libraryId=Str(m,"libraryId").Trim();
  bool favorited=Flag(m,"favorited");
  AppleWebSession session=LoadAppleWebSession();
  if(session==null){
   Send(new{kind="favoriteResult",id=reqId,ok=false,error="Not signed in to Apple Music."});
   return;
  }
  if(String.IsNullOrEmpty(session.DeveloperToken)){
   var probe=await RunWebGetAsync("/v1/me/storefront",session);
   if(probe.Ok&&!String.IsNullOrEmpty(probe.DeveloperToken)){
    UpdateAppleWebDeveloperToken(session.MediaUserToken,probe.DeveloperToken);
    session=LoadAppleWebSession()??session;
   }
  }
  if(String.IsNullOrEmpty(session.DeveloperToken)){
   Send(new{kind="favoriteResult",id=reqId,ok=false,error="Missing Apple Music developer token."});
   return;
  }
  var paths=new List<string>();
  if(Regex.IsMatch(catalogId,"^[0-9]+$"))paths.Add("/v1/me/ratings/songs/"+catalogId);
  if(Regex.IsMatch(libraryId,"^[A-Za-z0-9._-]+$"))paths.Add("/v1/me/ratings/library-songs/"+Uri.EscapeDataString(libraryId));
  if(paths.Count==0){
   Send(new{kind="favoriteResult",id=reqId,ok=false,error="No Apple Music song ID."});
   return;
  }
  string lastErr="";
  for(int i=0;i<paths.Count;i++){
   string apiUrl="https://amp-api.music.apple.com"+paths[i];
   try{
    using(var req=new HttpRequestMessage(favorited?HttpMethod.Put:HttpMethod.Delete,apiUrl)){
     req.Headers.TryAddWithoutValidation("Authorization","Bearer "+session.DeveloperToken);
     req.Headers.TryAddWithoutValidation("Origin","https://music.apple.com");
     req.Headers.TryAddWithoutValidation("Referer","https://music.apple.com/");
     req.Headers.TryAddWithoutValidation("Cookie","media-user-token="+session.MediaUserToken);
     req.Headers.TryAddWithoutValidation("media-user-token",session.MediaUserToken);
     req.Headers.TryAddWithoutValidation("Music-User-Token",session.MediaUserToken);
     req.Headers.TryAddWithoutValidation("Accept","application/json");
     if(favorited){
      req.Content=new StringContent("{\"type\":\"ratings\",\"attributes\":{\"value\":1}}",Encoding.UTF8,"application/json");
     }
     using(var resp=await sharedHttp.SendAsync(req)){
      int code=(int)resp.StatusCode;
      if(resp.IsSuccessStatusCode||(code==404&&!favorited&&i==paths.Count-1)){
       Send(new{kind="favoriteResult",id=reqId,ok=true,error=""});
       return;
      }
      if(code==404&&i<paths.Count-1)continue;
      lastErr="Apple Music returned HTTP "+code;
     }
    }
   }catch(Exception ex){
    lastErr=ex.Message;
   }
  }
  Send(new{kind="favoriteResult",id=reqId,ok=false,error=lastErr});
 }

 async Task AppleRequest(string request){
  var m=ParseJsonDict(request);
  var cmd=Str(m,"cmd");
  if(cmd=="connect"){await StartAppleWebLogin(Flag(m,"forceLogin"));return;}
  if(cmd=="forget"){DisconnectAppleWeb();return;}
  if(cmd=="accountInfo"){await SendAccountInfo();return;}
  if(cmd=="lyrics"){await FetchLyricsAsync(m);return;}
  if(cmd=="setFavorite"){await SetAppleFavoriteAsync(m);return;}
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
     // Apple Music returns HTTP 404 on /v1/me/ratings/* when none of the queried IDs have ratings yet
     if(reply.Status==404&&path.StartsWith("/v1/me/ratings/")){
      UpdateAppleWebDeveloperToken(session.MediaUserToken,reply.DeveloperToken);
      Send(new{kind="response",id=id,body="{\"data\":[]}"});
      return;
     }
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
