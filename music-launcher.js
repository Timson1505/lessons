(() => {
"use strict";
if (window.TimsonsMusicLauncher) return;
const ROOT="/lessons/", WINDOW_NAME="TimsonsPlaylistPlayer", PLAYER_URL=ROOT+"music-player.html";
let role=null, signedIn=false;
const style=document.createElement("style");
style.textContent=`
.style-switcher .music-playlist-icon{top:110px;display:grid;place-items:center;font-size:17px}
.style-switcher .music-playlist-icon[hidden]{display:none!important}
.music-launcher-fallback{position:fixed;right:16px;top:160px;z-index:10080;width:42px;height:42px;border:1px solid var(--bg-black-50,#ddd);border-radius:50%;background:var(--bg-black-100,#fff);color:var(--skin-color,#2878a8);box-shadow:0 5px 18px rgba(20,35,65,.16);cursor:pointer;font-size:17px}
.music-launcher-fallback[hidden]{display:none!important}
.music-admin-upload-card{margin-top:22px;padding:20px;border:1px solid var(--bg-black-50,#ddd);border-radius:15px;background:var(--bg-black-100,#fff);color:var(--text-black-900,#263244)}
.music-admin-upload-card h2{margin:0 0 6px;font-size:20px}
.music-admin-upload-card p{margin:0 0 14px;color:var(--text-black-700,#718096);font-size:13px}
.music-admin-upload-card button{padding:10px 17px;border:0;border-radius:9px;background:var(--skin-color,#2878a8);color:#fff;font-weight:700;cursor:pointer}
@media(max-width:640px){.music-launcher-fallback{right:12px;top:150px}}
`;
document.head.append(style);
function openPlayer(){
 let popup=null;
 try{popup=window.open("",WINDOW_NAME,"popup=yes,width=440,height=760,resizable=yes,scrollbars=yes");}catch(_){}
 if(!popup){window.alert("Please allow pop-up windows for Timson's English Lessons to use the persistent music player.");return;}
 try{if(popup.location.href==="about:blank"||!popup.location.pathname.endsWith("/music-player.html"))popup.location.href=PLAYER_URL;else popup.focus();}
 catch(_){try{popup.location.href=PLAYER_URL;}catch(__){}}
}
function createIcon(){
 const switcher=document.querySelector(".style-switcher");
 let button=document.getElementById("community-playlist-toggle");
 if(!button){
  button=document.createElement("button");button.type="button";button.id="community-playlist-toggle";button.className="music-playlist-icon s-icon";button.title="Open music playlist";button.setAttribute("aria-label","Open music playlist");button.innerHTML='<i class="fas fa-music" aria-hidden="true"></i>';
  if(switcher){const day=switcher.querySelector(".day-night");if(day)day.insertAdjacentElement("afterend",button);else switcher.prepend(button);}
  else{button.className="music-launcher-fallback";document.body.append(button);}
 }
 // Remove the former separate Playlist and Upload buttons wherever legacy markup remains.
 document.getElementById("community-upload-toggle")?.remove();
 document.querySelectorAll(".playlist-toggle,.playlist-upload-toggle,.music-launcher-fixed").forEach(node=>node.remove());
 // The old in-page player belongs to the previous design; the persistent popup is now the sole player.
 const oldPanel=document.getElementById("community-music-panel");if(oldPanel)oldPanel.hidden=true;
 button.addEventListener("click",event=>{event.preventDefault();event.stopImmediatePropagation();if(signedIn)openPlayer();else window.location.href=ROOT+"account.html#signin";},true);
}
async function updateAccess(){
 try{
  if(!window.supabase?.createClient)return;
  const db=window.supabase.createClient("https://dtgspwsxwslntlayqcbe.supabase.co","sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data:{session}}=await db.auth.getSession();signedIn=!!session;
  if(session){const [community,account]=await Promise.all([db.from("community_profiles").select("role").eq("user_id",session.user.id).maybeSingle(),db.from("profiles").select("role").eq("id",session.user.id).maybeSingle()]);role=community.data?.role||account.data?.role||null;}else role=null;
  const button=document.getElementById("community-playlist-toggle");if(button)button.hidden=!signedIn;
 }catch(_){role=null;signedIn=false;const button=document.getElementById("community-playlist-toggle");if(button)button.hidden=true;}
}
function boot(){createIcon();if(window.supabase?.createClient)updateAccess();else{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";script.onload=updateAccess;document.head.append(script);}}
window.TimsonsMusicLauncher={open:openPlayer,refresh:updateAccess};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();