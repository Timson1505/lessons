(() => {
"use strict";
if(window.TimsonsMusicLauncher)return;
const ROOT="/lessons/",WINDOW_NAME="TimsonsPlaylistPlayer",PLAYER_URL=ROOT+"music-player.html";
let role=null,sessionReady=false;
const style=document.createElement("style");
style.textContent=`.music-launcher-fixed{position:fixed;right:18px;bottom:18px;z-index:10080;display:flex;gap:8px;align-items:center;font:600 13px/1.2 Arial,sans-serif}.music-launcher-fixed button,.playlist-toggle,.playlist-upload-toggle{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 15px;border:1px solid color-mix(in srgb,var(--skin-color,#2878a8) 25%,#fff);border-radius:999px;background:var(--bg-black-100,#fff);color:var(--text-black-900,#263244);box-shadow:0 5px 18px rgba(20,35,65,.13);cursor:pointer;font:inherit;transition:transform .18s ease,box-shadow .18s ease}.music-launcher-fixed button:hover,.playlist-toggle:hover,.playlist-upload-toggle:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(20,35,65,.18)}.music-launcher-fixed .music-launcher-upload,.playlist-upload-toggle{background:var(--skin-color,#2878a8);color:#fff;border-color:transparent}.music-launcher-fixed button[hidden],.playlist-toggle[hidden],.playlist-upload-toggle[hidden]{display:none!important}.music-launcher-fixed i,.playlist-toggle i,.playlist-upload-toggle i{font-size:14px}@media(max-width:640px){.music-launcher-fixed{right:10px;bottom:12px;gap:6px}.music-launcher-fixed button,.playlist-toggle,.playlist-upload-toggle{min-height:44px;padding:0 12px;font-size:12px}.music-launcher-fixed button span{display:inline}}`;
document.head.append(style);
function openPlayer(mode){
 let popup=null;
 try{popup=window.open("",WINDOW_NAME,"popup=yes,width=440,height=760,resizable=yes,scrollbars=yes");}catch(_){}
 if(!popup){window.alert("Please allow pop-up windows for Timson's English Lessons to use the persistent music player.");return;}
 try{
  if(popup.location.href==="about:blank"||!popup.location.pathname.endsWith("/music-player.html"))popup.location.href=PLAYER_URL;
  else popup.focus();
 }catch(_){try{popup.location.href=PLAYER_URL;}catch(__){}}
 const send=()=>{try{popup.postMessage({type:"timsons-playlist-open",mode},location.origin);}catch(_){}};
 send();window.setTimeout(send,350);window.setTimeout(send,900);
}
function bind(button,mode){if(!button||button.dataset.musicLauncherBound==="true")return;button.dataset.musicLauncherBound="true";button.addEventListener("click",event=>{event.preventDefault();event.stopImmediatePropagation();if(mode==="upload"&&role!=="admin")return;openPlayer(mode);},true);}
function createButtons(){
 let playlist=document.getElementById("community-playlist-toggle"),upload=document.getElementById("community-upload-toggle");
 if(!playlist){
  let wrap=document.querySelector(".music-launcher-fixed");
  if(!wrap){wrap=document.createElement("div");wrap.className="music-launcher-fixed";wrap.setAttribute("aria-label","Timson's Playlist controls");document.body.append(wrap);}
  playlist=document.createElement("button");playlist.type="button";playlist.id="community-playlist-toggle";playlist.innerHTML='<i class="fas fa-list-music" aria-hidden="true"></i><span>Playlist</span>';playlist.setAttribute("aria-label","Open Timson's Playlist");wrap.append(playlist);
  upload=document.createElement("button");upload.type="button";upload.id="community-upload-toggle";upload.className="music-launcher-upload";upload.innerHTML='<i class="fas fa-upload" aria-hidden="true"></i><span>Upload</span>';upload.setAttribute("aria-label","Upload music (Admin only)");upload.hidden=true;wrap.append(upload);
 }else if(!upload){
  upload=document.createElement("button");upload.type="button";upload.id="community-upload-toggle";upload.className="playlist-upload-toggle";upload.innerHTML='<i class="fas fa-upload" aria-hidden="true"></i><span>Upload</span>';upload.setAttribute("aria-label","Upload music (Admin only)");upload.hidden=true;
  const switcher=playlist.closest(".style-switcher")||playlist.parentElement;switcher.insertBefore(upload,playlist.nextSibling);
 }
 bind(playlist,"playlist");bind(upload,"upload");
}
async function updateAccess(){
 try{
  if(!window.supabase?.createClient)return;
  const db=window.supabase.createClient("https://dtgspwsxwslntlayqcbe.supabase.co","sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data:{session}}=await db.auth.getSession();sessionReady=!!session;
  if(session){const [community,account]=await Promise.all([db.from("community_profiles").select("role").eq("user_id",session.user.id).maybeSingle(),db.from("profiles").select("role").eq("id",session.user.id).maybeSingle()]);role=community.data?.role||account.data?.role||null;}else role=null;
  const playlist=document.getElementById("community-playlist-toggle"),upload=document.getElementById("community-upload-toggle");
  if(playlist)playlist.hidden=!sessionReady;
  if(upload)upload.hidden=!(sessionReady&&role==="admin");
  if(playlist)playlist.setAttribute("aria-label","Open Timson's Playlist");
 }catch(_){role=null;const upload=document.getElementById("community-upload-toggle");if(upload)upload.hidden=true;}
}
function init(){createButtons();updateAccess();}
window.TimsonsMusicLauncher={open:openPlayer,refresh:updateAccess};
function boot(){if(window.supabase?.createClient){init();return;}const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";script.onload=init;script.onerror=()=>{createButtons();};document.head.append(script);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();