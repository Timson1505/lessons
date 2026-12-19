(() => {
"use strict";
if (window.TimsonsMusicLauncher) return;
const ROOT="/lessons/", SUPABASE_URL="https://dtgspwsxwslntlayqcbe.supabase.co", SUPABASE_KEY="sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf";
let signedIn=false, db=null, tracks=[], currentId=null, currentUrl="", loading=false, muted=false;
const style=document.createElement("style");
style.textContent=`
.style-switcher .music-playlist-icon{top:110px;display:grid;place-items:center;font-size:17px}
.style-switcher .music-playlist-icon[hidden]{display:none!important}
.music-launcher-fallback{position:fixed;right:16px;top:160px;z-index:10080;width:42px;height:42px;border:1px solid var(--bg-black-50,#ddd);border-radius:50%;background:var(--bg-black-100,#fff);color:var(--skin-color,#2878a8);box-shadow:0 5px 18px rgba(20,35,65,.16);cursor:pointer;font-size:17px}
.music-launcher-fallback[hidden]{display:none!important}
#timsons-music-drawer{position:fixed;z-index:10070;top:0;right:0;bottom:0;width:min(390px,calc(100vw - 54px));display:flex;flex-direction:column;background:var(--bg-black-100,#fff);color:var(--text-black-900,#263244);box-shadow:-14px 0 40px rgba(20,35,65,.2);transform:translateX(105%);transition:transform .28s ease;visibility:hidden;border-left:1px solid var(--bg-black-50,#ddd)}
#timsons-music-drawer.open{transform:translateX(0);visibility:visible}
#timsons-music-drawer .tm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 17px 14px;border-bottom:1px solid var(--bg-black-50,#e5eaf0)}
#timsons-music-drawer .tm-heading{min-width:0}
#timsons-music-drawer .tm-heading strong{display:block;font-size:18px}
#timsons-music-drawer .tm-heading small{display:block;color:var(--text-black-700,#718096);font-size:12px;margin-top:2px}
#timsons-music-drawer button{cursor:pointer}
#timsons-music-drawer .tm-close,#timsons-music-drawer .tm-refresh{width:36px;height:36px;border:0;border-radius:10px;background:var(--bg-black-50,#eef2f6);color:var(--text-black-900,#263244)}
#timsons-music-drawer .tm-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:8px}
#timsons-music-drawer .tm-track{display:grid;grid-template-columns:44px minmax(0,1fr) 36px;align-items:center;gap:10px;padding:8px;border:1px solid var(--bg-black-50,#e5eaf0);border-radius:12px;background:var(--bg-black-100,#fff)}
#timsons-music-drawer .tm-track.is-current{border-color:var(--skin-color,#2878a8);background:var(--bg-black-50,#f2f7fa)}
#timsons-music-drawer .tm-cover{width:44px;height:44px;object-fit:cover;border-radius:9px;background:var(--bg-black-50,#edf1f5)}
#timsons-music-drawer .tm-track-meta{min-width:0}
#timsons-music-drawer .tm-track-meta strong,#timsons-music-drawer .tm-track-meta small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#timsons-music-drawer .tm-track-meta strong{font-size:13px}
#timsons-music-drawer .tm-track-meta small{font-size:11px;color:var(--text-black-700,#718096);margin-top:3px}
#timsons-music-drawer .tm-play{width:34px;height:34px;border:0;border-radius:50%;background:var(--skin-color,#2878a8);color:white}
#timsons-music-drawer .tm-empty{padding:24px 10px;text-align:center;color:var(--text-black-700,#718096);font-size:13px}
#timsons-music-drawer .tm-player{padding:14px 15px 17px;border-top:1px solid var(--bg-black-50,#e5eaf0);background:var(--bg-black-50,#f7f9fb)}
#timsons-music-drawer .tm-now{font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:9px}
#timsons-music-drawer .tm-controls{display:flex;align-items:center;justify-content:center;gap:18px}
#timsons-music-drawer .tm-controls button{width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:var(--text-black-900,#263244);font-size:16px}
#timsons-music-drawer .tm-controls .tm-main-play{width:43px;height:43px;background:var(--skin-color,#2878a8);color:#fff}
#timsons-music-drawer .tm-timeline{display:grid;grid-template-columns:35px minmax(0,1fr) 35px;gap:8px;align-items:center;margin-top:9px;font-size:10px;color:var(--text-black-700,#718096)}
#timsons-music-drawer input[type=range]{width:100%;accent-color:var(--skin-color,#2878a8)}
#timsons-music-drawer .tm-volume{display:flex;align-items:center;gap:9px;margin-top:6px;color:var(--text-black-700,#718096)}
#timsons-music-drawer .tm-volume input{max-width:120px;margin-left:auto}
#timsons-music-drawer .tm-status{min-height:15px;margin:7px 0 0;font-size:11px;color:var(--text-black-700,#718096)}
#timsons-music-backdrop{position:fixed;inset:0;z-index:10060;background:rgba(15,23,42,.25);opacity:0;visibility:hidden;transition:opacity .25s ease}
#timsons-music-backdrop.open{opacity:1;visibility:visible}
.music-admin-upload-card{margin-top:22px;padding:20px;border:1px solid var(--bg-black-50,#ddd);border-radius:15px;background:var(--bg-black-100,#fff);color:var(--text-black-900,#263244)}
.music-admin-upload-card h2{margin:0 0 6px;font-size:20px}
.music-admin-upload-card p{margin:0 0 14px;color:var(--text-black-700,#718096);font-size:13px}
.music-admin-upload-card button{padding:10px 17px;border:0;border-radius:9px;background:var(--skin-color,#2878a8);color:#fff;font-weight:700;cursor:pointer}
@media(max-width:640px){.music-launcher-fallback{right:12px;top:150px}#timsons-music-drawer{width:min(370px,calc(100vw - 42px))}}
`;
document.head.append(style);
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function buildDrawer(){
 if(document.getElementById("timsons-music-drawer"))return;
 const backdrop=el("div");backdrop.id="timsons-music-backdrop";
 const drawer=el("aside");drawer.id="timsons-music-drawer";drawer.setAttribute("aria-label","Music playlist");drawer.setAttribute("aria-hidden","true");
 const head=el("div","tm-head"),heading=el("div","tm-heading"),title=el("strong",null,"Music playlist"),subtitle=el("small","tm-count","Loading music…"),refresh=el("button","tm-refresh","↻"),close=el("button","tm-close","×");
 refresh.type=close.type="button";refresh.title="Refresh playlist";close.title="Close playlist";close.setAttribute("aria-label","Close playlist");heading.append(title,subtitle);head.append(heading,refresh,close);
 const list=el("div","tm-list");list.id="timsons-music-list";list.setAttribute("aria-live","polite");list.append(el("p","tm-empty","Loading playlist…"));
 const player=el("section","tm-player");player.setAttribute("aria-label","Music player");const now=el("div","tm-now","Choose a track");now.id="tm-now-playing";
 const controls=el("div","tm-controls");
 const prev=el("button",null,"⏮"),play=el("button","tm-main-play","▶"),next=el("button",null,"⏭");prev.type=play.type=next.type="button";prev.setAttribute("aria-label","Previous track");play.setAttribute("aria-label","Play");next.setAttribute("aria-label","Next track");controls.append(prev,play,next);
 const timeline=el("div","tm-timeline"),elapsed=el("span",null,"0:00"),seek=el("input"),duration=el("span",null,"0:00");seek.type="range";seek.min="0";seek.max="100";seek.value="0";seek.setAttribute("aria-label","Seek");timeline.append(elapsed,seek,duration);
 const volume=el("div","tm-volume"),volIcon=el("span",null,"♪"),vol=el("input"),mute=el("button",null,"◖");vol.type="range";vol.min="0";vol.max="1";vol.step="0.05";vol.value="0.8";vol.setAttribute("aria-label","Volume");mute.type="button";mute.setAttribute("aria-label","Mute");volume.append(volIcon,vol,mute);
 const status=el("p","tm-status");status.id="tm-music-status";const audio=el("audio");audio.id="tm-music-audio";audio.preload="metadata";player.append(now,controls,timeline,volume,status,audio);
 drawer.append(head,list,player);document.body.append(backdrop,drawer);
 const closeDrawer=()=>{drawer.classList.remove("open");backdrop.classList.remove("open");drawer.setAttribute("aria-hidden","true");};
 close.addEventListener("click",closeDrawer);backdrop.addEventListener("click",closeDrawer);refresh.addEventListener("click",loadTracks);
 prev.addEventListener("click",()=>stepTrack(-1));next.addEventListener("click",()=>stepTrack(1));play.addEventListener("click",togglePlayback);
 seek.addEventListener("input",()=>{if(audio.duration)audio.currentTime=Number(seek.value)/100*audio.duration;});
 vol.addEventListener("input",()=>{audio.volume=Number(vol.value);if(audio.volume>0){audio.muted=false;muted=false;}});
 mute.addEventListener("click",()=>{muted=!muted;audio.muted=muted;mute.textContent=muted?"Unmute":"Mute";});
 audio.addEventListener("play",()=>{play.textContent="Ⅱ";play.setAttribute("aria-label","Pause");renderTracks();savePlayback();});
 audio.addEventListener("pause",()=>{play.textContent="▶";play.setAttribute("aria-label","Play");savePlayback();renderTracks();});
 audio.addEventListener("timeupdate",()=>{elapsed.textContent=fmt(audio.currentTime);duration.textContent=fmt(audio.duration);seek.value=audio.duration?audio.currentTime/audio.duration*100:0;savePlayback();});
 audio.addEventListener("ended",()=>stepTrack(1));
 audio.addEventListener("error",()=>setStatus("This audio file could not be loaded. Refresh the playlist and try again.",true));
}
// Keep exactly one HTML audio element playing across all legacy and current music interfaces.
function enforceSingleAudio(activeAudio){
 document.querySelectorAll("audio").forEach(other=>{if(other!==activeAudio&&!other.paused){other.pause();}});
}
if(!window.__timsonsSingleAudioGuard){
 window.__timsonsSingleAudioGuard=true;
 document.addEventListener("play",event=>{
  const active=event.target;
  if(!(active instanceof HTMLAudioElement))return;
  enforceSingleAudio(active);
 },true);
}
function fmt(n){return Number.isFinite(n)?Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0"):"0:00";}
function setStatus(s,error=false){const n=document.getElementById("tm-music-status");if(n){n.textContent=s||"";n.style.color=error?"#b23b3b":"";}}
function drawerOpen(){const d=document.getElementById("timsons-music-drawer"),b=document.getElementById("timsons-music-backdrop");if(!d)return;d.classList.add("open");b.classList.add("open");d.setAttribute("aria-hidden","false");loadTracks();}
function savePlayback(){try{const a=document.getElementById("tm-music-audio");if(!a)return;sessionStorage.setItem("timsonsMusicPlayback",JSON.stringify({id:currentId,time:Number(a.currentTime)||0,wasPlaying:!a.paused,volume:a.volume,muted:a.muted}));}catch(_){}}
async function signedUrl(bucket,path){const {data,error}=await db.storage.from(bucket).createSignedUrl(path,3600);if(error||!data?.signedUrl)throw error||Error("Unable to access this music file.");return data.signedUrl;}
async function playTrack(id,autoplay=true,restoreTime=0){const track=tracks.find(t=>String(t.id)===String(id));if(!track)return;const audio=document.getElementById("tm-music-audio");try{setStatus("");currentUrl=await signedUrl("community-music",track.storage_path);currentId=track.id;audio.src=currentUrl;audio.load();document.getElementById("tm-now-playing").textContent=track.title+(track.artist?" — "+track.artist:"");if(track.cover_path){/* cover is shown beside each playlist row */}renderTracks();if(restoreTime>0)audio.addEventListener("loadedmetadata",()=>{audio.currentTime=Math.min(restoreTime,Math.max(0,audio.duration-1));},{once:true});if(autoplay){try{await audio.play();}catch(_){setStatus("Press Play to resume the previous track.");}}savePlayback();}catch(e){setStatus(e.message||"Unable to play this track.",true);}}
async function togglePlayback(){const audio=document.getElementById("tm-music-audio");if(!currentId){if(tracks[0])await playTrack(tracks[0].id,true);return;}if(audio.paused){if(!currentUrl){await playTrack(currentId,false);}try{await audio.play();setStatus("");}catch(_){setStatus("Press Play to start playback.");}}else audio.pause();}
function stepTrack(direction){if(!tracks.length)return;let i=tracks.findIndex(t=>String(t.id)===String(currentId));i=i<0?0:(i+direction+tracks.length)%tracks.length;playTrack(tracks[i].id,true);}
async function renderTracks(){
 const list=document.getElementById("timsons-music-list");if(!list)return;list.replaceChildren();
 for(const t of tracks){const row=el("article","tm-track"+(String(t.id)===String(currentId)?" is-current":""));const img=el("img","tm-cover");img.alt="";img.src="timson_icon.png";if(t.cover_path){try{img.src=await signedUrl("community-music-covers",t.cover_path);}catch(_){}}
 const meta=el("div","tm-track-meta"),name=el("strong",null,t.title||"Untitled track"),artist=el("small",null,t.artist||"Timson's playlist");meta.append(name,artist);const button=el("button","tm-play",String(t.id)===String(currentId)&&!document.getElementById("tm-music-audio").paused?"Ⅱ":"▶");button.type="button";button.setAttribute("aria-label","Play "+(t.title||"track"));button.addEventListener("click",()=>String(t.id)===String(currentId)?togglePlayback():playTrack(t.id,true));row.append(img,meta,button);list.append(row);}
 if(!tracks.length)list.append(el("p","tm-empty","No music has been added yet."));
}
async function loadTracks(){
 if(!db||!signedIn||loading)return;loading=true;const list=document.getElementById("timsons-music-list");if(list)list.replaceChildren(el("p","tm-empty","Loading playlist…"));
 try{const {data,error}=await db.from("community_music").select("*").eq("is_published",true).order("display_order",{ascending:true}).order("created_at",{ascending:false});if(error)throw error;tracks=data||[];const count=document.querySelector("#timsons-music-drawer .tm-count");if(count)count.textContent=tracks.length+" "+(tracks.length===1?"track":"tracks");await renderTracks();await restorePlayback();}catch(e){setStatus(e.message||"Could not load the playlist.",true);if(list)list.replaceChildren(el("p","tm-empty","Unable to load music. Please try again."));}finally{loading=false;}
}
async function restorePlayback(){if(currentId||!tracks.length)return;let saved=null;try{saved=JSON.parse(sessionStorage.getItem("timsonsMusicPlayback")||"null");}catch(_){}if(!saved?.id)return;const track=tracks.find(t=>String(t.id)===String(saved.id));if(!track)return;const audio=document.getElementById("tm-music-audio");audio.volume=Number.isFinite(saved.volume)?saved.volume:.8;audio.muted=!!saved.muted;await playTrack(track.id,!!saved.wasPlaying,Number(saved.time)||0);}
function createIcon(){
 document.getElementById("community-playlist-toggle")?.remove();document.getElementById("community-upload-toggle")?.remove();
 document.querySelectorAll(".playlist-toggle,.playlist-upload-toggle,.music-launcher-fixed").forEach(node=>node.remove());
 const oldPanel=document.getElementById("community-music-panel");if(oldPanel)oldPanel.hidden=true;
 const switcher=document.querySelector(".style-switcher"),button=document.createElement("button");button.type="button";button.id="community-playlist-toggle";button.className="music-playlist-icon s-icon";button.title="Open music playlist";button.setAttribute("aria-label","Open music playlist");button.innerHTML='<i class="fas fa-music" aria-hidden="true"></i>';
 if(switcher){const day=switcher.querySelector(".day-night");if(day)day.insertAdjacentElement("afterend",button);else switcher.prepend(button);}else{button.className="music-launcher-fallback";document.body.append(button);}
 button.addEventListener("click",event=>{event.preventDefault();event.stopImmediatePropagation();if(signedIn)drawerOpen();else window.location.href=ROOT+"account.html#signin";},true);
}
async function updateAccess(){
 try{if(!window.supabase?.createClient)return;db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});const {data:{session}}=await db.auth.getSession();signedIn=!!session;const button=document.getElementById("community-playlist-toggle");if(button)button.hidden=!signedIn;if(signedIn)loadTracks();}catch(_){signedIn=false;const button=document.getElementById("community-playlist-toggle");if(button)button.hidden=true;}
}
function boot(){buildDrawer();createIcon();if(window.supabase?.createClient)updateAccess();else{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";script.onload=updateAccess;document.head.append(script);}}
window.TimsonsMusicLauncher={open:drawerOpen,refresh:updateAccess};
window.addEventListener("pagehide",savePlayback);
window.addEventListener("timsons:music-library-updated",()=>{if(document.getElementById("timsons-music-drawer")?.classList.contains("open"))loadTracks();});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();