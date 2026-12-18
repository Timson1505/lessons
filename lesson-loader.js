(() => {
"use strict";
const URL_ROOT="https://dtgspwsxwslntlayqcbe.supabase.co", KEY="sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf", ROOT="/lessons/";
const panel=document.getElementById("lesson-loader-status");
function message(title,detail){panel.replaceChildren();const h=document.createElement("h2"),p=document.createElement("p");h.textContent=title;p.textContent=detail;panel.append(h,p);}
const mediaExt=/\.(png|jpe?g|webp|avif|gif|svg|mp3|wav|m4a|mp4|webm|pdf|ogg)$/i;
function resolveMedia(value,dir){
 if(!value||/^(data:|blob:|https?:\/\/(?!timson1505\.github\.io\/lessons\/))/i.test(value)||value[0]==="#"||value.startsWith("mailto:"))return null;
 try{const u=new URL(value.split("#")[0].split("?")[0],location.origin+ROOT+dir+"/");if(u.origin!==location.origin)return null;let p=decodeURIComponent(u.pathname);if(p.startsWith(ROOT))p=p.slice(ROOT.length);else p=p.replace(/^\//,"");return mediaExt.test(p)?p:null;}catch(_){return null;}
}
async function run(){
 if(!window.supabase?.createClient)throw Error("Не удалось загрузить библиотеку Supabase.");
 const db=window.supabase.createClient(URL_ROOT,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const {data:{session}}=await db.auth.getSession();
 if(!session?.user){message("Уроки доступны после входа","Войдите в свой аккаунт Timson’s English Lessons, чтобы открыть материалы.");const a=document.createElement("a");a.href=ROOT+"account.html#signin";a.textContent="Sign in";a.className="lesson-signin";panel.append(a);return;}
 const {data:auth,error:authError}=await db.auth.getUser();if(authError||!auth?.user){message("Сессия недействительна","Войдите в аккаунт повторно.");return;}
 const params=new URLSearchParams(location.search);let path=params.get("lesson");
 if(!path){path=decodeURIComponent(location.pathname);if(path.startsWith(ROOT))path=path.slice(ROOT.length);}
 path=path.replace(/^\/+|\/+$/g,"");
 if(!/^[\w-]+\/[\w-]+\/index\.html$/i.test(path)){message("Урок не найден","Проверьте ссылку на урок.");return;}
 const dir=path.slice(0,path.lastIndexOf("/"));
 const {data,error}=await db.rpc("get_lesson_content",{p_lesson_path:path});
 if(error||!Array.isArray(data)||!data.length||!data[0].body_html){message("Нет доступа к этому уроку","Материал не опубликован или не входит в ваш доступ. Обратитесь к своему учителю.");return;}
 const doc=new DOMParser().parseFromString(data[0].body_html,"text/html"),base=doc.createElement("base");base.href=location.origin+ROOT+dir+"/";doc.head.prepend(base);
 // The rendered protected document is rebuilt from database HTML, so load Supabase again
 // inside that document before exercise-checker.js and test-results.js execute.
 if(!doc.querySelector('script[src*="supabase-js"]')){
   const supabaseScript=doc.createElement("script");
   supabaseScript.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
   doc.head.append(supabaseScript);
 }
 const designSystem=doc.createElement("link");designSystem.rel="stylesheet";designSystem.href=ROOT+"design-system.css?v=20261118-cabinet-width1";doc.head.append(designSystem);
 const switcherStyles=doc.createElement("link");switcherStyles.rel="stylesheet";switcherStyles.href=ROOT+"style-switcher.css?v=20261118-cabinet-width1";doc.head.append(switcherStyles);

 // Student lesson-completion UI is intentionally disabled. Remove both the legacy
 // progress script and any completion control markup before the protected lesson is rendered.
 doc.querySelectorAll('script[src]').forEach(script=>{
   const src=(script.getAttribute("src")||"").split("?")[0].split("#")[0];
   if(/(?:^|\/)student-progress\.js$/i.test(src))script.remove();
 });
 doc.querySelectorAll(".lesson-complete-control,[data-lesson-complete],#lesson-complete").forEach(el=>el.remove());

 // Restore shared site assets that were authored as lesson-relative URLs.
 // The protected viewer has a virtual lesson URL, but shared JS and the site logo live at the site root.
 doc.querySelectorAll('script[src]').forEach(script=>{
   const src=script.getAttribute("src")||"";
   const clean=src.split("?")[0].split("#")[0];
   if(clean==="script.js"||clean.endsWith("/script.js"))script.setAttribute("src",ROOT+"script.js");
   // theme.js was removed during the protected-viewer migration; the viewer below supplies theme controls.
   else if(clean.endsWith("/theme.js")||clean==="theme.js")script.remove();
 });
 doc.querySelectorAll('link[rel~="icon"]').forEach(link=>{
   const href=link.getAttribute("href")||"";
   if(href.endsWith("media/logo.png"))link.setAttribute("href",ROOT+"media/logo.png");
 });

 // Ensure the same Font Awesome icon font used by the homepage is available in the protected lesson viewer.
 if(!doc.querySelector('link[href*="font-awesome/6.7.2/css/all.min.css"]')){
   const icons=doc.createElement("link");icons.rel="stylesheet";icons.href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css";doc.head.append(icons);
 }
 // Match the homepage typography and create a dedicated bottom area for account/theme controls.
 const sidebarStyle=doc.createElement("style");
 sidebarStyle.textContent=`
 body,body *:not(.material-symbols-outlined):not([class*="fa"]):not([class*="bx"]){font-family:"Times New Roman",Times,serif!important}
 body{font-size:16px!important;line-height:1.5!important}
 i.fa,i.fas,i.fa-solid,i.fa::before,i.fas::before,i.fa-solid::before{font-family:"Font Awesome 6 Free"!important;font-weight:900;font-style:normal}
 i.far,i.fa-regular,i.far::before,i.fa-regular::before{font-family:"Font Awesome 6 Free"!important;font-weight:400;font-style:normal}
 i.fab,i.fa-brands,i.fab::before,i.fa-brands::before{font-family:"Font Awesome 6 Brands"!important;font-weight:400;font-style:normal}
 .aside{font-family:"Times New Roman",Times,serif!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;overflow-y:auto!important}
 .aside .logo,.aside .logo a,.aside .logo a span{font-family:"Times New Roman",Times,serif!important}
 .aside .nav{width:100%;margin-top:145px!important;margin-bottom:125px!important;max-height:calc(100vh - 310px);overflow-y:auto;padding-bottom:12px}
 .aside .nav li{display:block;margin-bottom:20px!important}
 .aside .nav li a{display:block;font-family:"Times New Roman",Times,serif!important;font-size:16px!important;font-style:normal!important;font-weight:600!important;line-height:1.5!important;letter-spacing:normal!important;text-transform:none!important;padding:5px 15px!important}
 .aside .nav li a i{font-size:16px!important;margin-right:15px!important}
 .aside>.sidebar-auth-list-item,.aside .sidebar-auth-actions,.aside a.sidebar-auth-btn{display:none!important}
 .lesson-sidebar-footer{position:fixed;left:24px;bottom:22px;display:flex;flex-direction:column;align-items:flex-start;gap:10px;font-family:"Times New Roman",Times,serif;z-index:10020}
 .lesson-sidebar-account-toggle{position:relative;display:flex;align-items:center;justify-content:center;width:46px;height:46px;border:0;border-radius:16px;background:linear-gradient(145deg,var(--skin-color,#2878a8),color-mix(in srgb,var(--skin-color,#2878a8) 72%,#172554));color:#fff;cursor:pointer;font-size:20px;box-shadow:0 7px 20px rgba(20,35,65,.22),inset 0 1px 0 rgba(255,255,255,.3);transition:transform .2s ease,box-shadow .2s ease,filter .2s ease}
 .lesson-sidebar-account-toggle:hover{transform:translateY(-2px);filter:brightness(1.06);box-shadow:0 10px 24px rgba(20,35,65,.28)}
 .lesson-sidebar-account-toggle:focus-visible{outline:3px solid color-mix(in srgb,var(--skin-color,#2878a8) 35%,transparent);outline-offset:3px}
 .lesson-sidebar-account-toggle[aria-expanded="true"]{border-radius:14px 14px 7px 14px}
 .lesson-sidebar-cabinet{position:absolute;left:0;bottom:calc(100% + 12px);display:flex;width:190px;min-height:52px;align-items:center;justify-content:flex-start;gap:12px;padding:10px 15px;border:1px solid color-mix(in srgb,var(--skin-color,#2878a8) 22%,var(--bg-black-50,#ddd));border-radius:14px;color:var(--text-black-900,#302e4d)!important;font-family:"Times New Roman",Times,serif!important;font-size:16px!important;font-weight:700!important;line-height:1.3!important;text-decoration:none;background:var(--bg-black-100,#fff);box-shadow:0 12px 32px rgba(20,35,65,.18);transition:transform .18s ease,box-shadow .18s ease}
 .lesson-sidebar-cabinet:before{content:"";position:absolute;left:17px;bottom:-6px;width:10px;height:10px;background:var(--bg-black-100,#fff);border-right:1px solid color-mix(in srgb,var(--skin-color,#2878a8) 22%,var(--bg-black-50,#ddd));border-bottom:1px solid color-mix(in srgb,var(--skin-color,#2878a8) 22%,var(--bg-black-50,#ddd));transform:rotate(45deg)}
 .lesson-sidebar-cabinet i{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:color-mix(in srgb,var(--skin-color,#2878a8) 13%,transparent);color:var(--skin-color,#2878a8)}
 .lesson-sidebar-cabinet:hover{transform:translateY(-2px);box-shadow:0 16px 34px rgba(20,35,65,.23)}
 .lesson-sidebar-cabinet[hidden]{display:none!important}
 /* Reliable lesson navigation: the cabinet remains inside the sidebar on every viewport. */
 .aside{position:fixed!important;z-index:1001!important}
 .aside .nav-toggler{display:none!important}
 .aside .lesson-sidebar-cabinet{position:absolute!important;display:flex!important;left:18px!important;right:18px!important;bottom:20px!important;width:auto!important;max-width:none!important;min-width:0!important;min-height:46px!important;box-sizing:border-box!important;align-items:center!important;justify-content:center!important;gap:8px!important;padding:9px 12px!important;z-index:10040!important;white-space:nowrap!important}
 .aside .nav{margin-bottom:88px!important;max-height:calc(100vh - 245px)!important;overflow-y:auto!important}
 .lesson-mobile-menu-toggle{display:none;position:fixed;top:16px;left:16px;width:46px;height:46px;padding:11px;border:1px solid var(--bg-black-50,#ddd);border-radius:11px;background:var(--bg-black-100,#fff);box-shadow:0 5px 18px rgba(0,0,0,.16);cursor:pointer;z-index:10050;flex-direction:column;justify-content:center;gap:5px}
 .lesson-mobile-menu-toggle span{display:block;width:22px;height:2px;border-radius:2px;background:var(--skin-color,#2878a8);transition:transform .2s ease,opacity .2s ease}
 .lesson-mobile-menu-toggle[aria-expanded="true"] span:first-child{transform:translateY(7px) rotate(45deg)}
 .lesson-mobile-menu-toggle[aria-expanded="true"] span:nth-child(2){opacity:0}
 .lesson-mobile-menu-toggle[aria-expanded="true"] span:last-child{transform:translateY(-7px) rotate(-45deg)}
 .lesson-mobile-menu-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:1000}
 .lesson-mobile-menu-overlay[hidden]{display:none!important}
 @media(max-height:650px){.aside .nav{margin-top:110px!important;margin-bottom:88px!important;max-height:calc(100vh - 210px)!important}}
 @media(max-width:767px){
   .lesson-mobile-menu-toggle{display:flex}
   .aside{left:-280px!important;width:270px!important;max-width:85vw!important;height:100vh!important;top:0!important;bottom:0!important;padding:28px 22px!important;overflow-y:auto!important;transition:left .28s ease!important}
   .aside.active{left:0!important}
   .aside .logo{top:28px!important}
   .aside .nav{margin-top:105px!important;margin-bottom:88px!important;max-height:calc(100vh - 205px)!important}
   .aside .lesson-sidebar-cabinet{left:16px!important;right:16px!important;bottom:14px!important}
   body.lesson-menu-open{overflow:hidden!important}
 }
 @media(min-width:768px){.lesson-mobile-menu-toggle,.lesson-mobile-menu-overlay{display:none!important}}
 `;
 doc.head.append(sidebarStyle);
 const aside=doc.querySelector(".aside");
 if(aside){
   // Remove the entire legacy authentication block (not only its links).
   aside.querySelectorAll(".sidebar-auth-list-item,.sidebar-auth-actions,.sidebar-signin,.sidebar-signup").forEach(el=>el.remove());
   aside.querySelectorAll('a[href*="account.html"],a[href*="#signin"],a[href*="#signup"]').forEach(el=>el.remove());
   const oldSwitcher=doc.querySelector(".style-switcher");if(oldSwitcher)oldSwitcher.remove();
   const switcher=doc.createElement("div");switcher.className="style-switcher";
   switcher.innerHTML='<div class="style-switcher-toggler s-icon"><i class="fas fa-cog fa-spin"></i></div><div class="day-night s-icon"><i class="fas fa-moon"></i></div><button class="playlist-toggle s-icon" id="community-playlist-toggle" type="button" aria-label="Open music playlist" aria-expanded="false" title="Music playlist"><i class="fas fa-music" aria-hidden="true"></i></button><h4>Theme Colors</h4><div class="colors"><span class="color-1" data-theme-color="color-2" aria-label="Red accent colour" title="Red accent colour"><i class="fas fa-droplet" aria-hidden="true"></i></span><span class="color-2" data-theme-color="color-1" aria-label="Blue accent colour" title="Blue accent colour"><i class="fas fa-droplet" aria-hidden="true"></i></span><span class="color-3" data-theme-color="color-3" aria-label="Green accent colour" title="Green accent colour"><i class="fas fa-droplet" aria-hidden="true"></i></span></div>';
   doc.body.append(switcher);
 }
 // Keep My Cabinet inside the sidebar so it remains part of the hamburger navigation.
 const oldFooter=doc.querySelector(".lesson-sidebar-footer");if(oldFooter)oldFooter.remove();
 const asideForAccount=doc.querySelector(".aside");
 const cabinet=doc.createElement("a");
 cabinet.id="lesson-cabinet-link";
 cabinet.className="lesson-sidebar-cabinet";
 cabinet.href=ROOT+"account.html";
 cabinet.innerHTML='<i class="fas fa-user-circle" aria-hidden="true"></i><span>My Cabinet</span>';
 if(asideForAccount)asideForAccount.append(cabinet);else{cabinet.classList.add("lesson-cabinet-floating");doc.body.append(cabinet);}
 // Add a real mobile menu control to the lesson document. Older lesson HTML contains
 // only the legacy .nav-toggler, which is not wired to the current mobile menu.
 if(asideForAccount){
   const menuButton=doc.createElement("button");
   menuButton.type="button";
   menuButton.className="lesson-mobile-menu-toggle";
   menuButton.setAttribute("aria-label","Open navigation menu");
   menuButton.setAttribute("aria-controls","lesson-sidebar");
   menuButton.setAttribute("aria-expanded","false");
   menuButton.innerHTML="<span></span><span></span><span></span>";
   asideForAccount.id="lesson-sidebar";
   const overlay=doc.createElement("div");
   overlay.className="lesson-mobile-menu-overlay";
   overlay.hidden=true;
   overlay.setAttribute("aria-hidden","true");
   doc.body.append(menuButton,overlay);
 }
 const {data:profile}=await db.from("profiles").select("role").eq("id",session.user.id).maybeSingle();
 const destinations={admin:"admin.html",teacher:"teacher.html",student:"student.html"};
 const role=profile?.role||session.user.user_metadata?.role;if(role&&destinations[role]){cabinet.href=ROOT+destinations[role];cabinet.dataset.dashboard=destinations[role];}
 doc.head.querySelectorAll('meta[name="robots"]').forEach(x=>x.remove());const robots=doc.createElement("meta");robots.name="robots";robots.content="noindex,nofollow,noarchive";doc.head.append(robots);
 const refs=[];
 for(const el of doc.querySelectorAll("[src],[poster]"))for(const attr of ["src","poster"]){const p=resolveMedia(el.getAttribute(attr),dir);if(p)refs.push({el,attr,path:p});}
 for(const el of doc.querySelectorAll("[srcset]"))for(const part of el.getAttribute("srcset").split(",")){const p=resolveMedia(part.trim().split(/\s+/)[0],dir);if(p)refs.push({el,attr:"srcset-media",path:p});}
 const paths=[...new Set(refs.map(x=>x.path))], blobs=new Map(), missingMedia=[];let cursor=0;
 // Missing optional media must not prevent the protected lesson itself from rendering.
 async function worker(){while(cursor<paths.length){const p=paths[cursor++];try{const {data:file,error:storageError}=await db.storage.from("lesson-media").download(p);if(storageError||!file){missingMedia.push(p);blobs.set(p,null);continue;}blobs.set(p,URL.createObjectURL(file));}catch(error){missingMedia.push(p);blobs.set(p,null);console.warn("Lesson media unavailable:",p,error);}}}
 await Promise.all(Array.from({length:Math.min(5,paths.length)},worker));
 for(const r of refs)if(r.attr!=="srcset-media"){const blob=blobs.get(r.path);if(blob)r.el.setAttribute(r.attr,blob);else{r.el.removeAttribute(r.attr);r.el.dataset.mediaUnavailable="true";if(r.el.tagName==="IMG"&&!r.el.getAttribute("alt"))r.el.setAttribute("alt","Image unavailable");}}
 for(const el of doc.querySelectorAll("[srcset]")){const entries=el.getAttribute("srcset").split(",").map(part=>{const bits=part.trim().split(/\s+/),p=resolveMedia(bits[0],dir),blob=p?blobs.get(p):null;return p?(blob?[blob,...bits.slice(1)].join(" "):""):part.trim();}).filter(Boolean);if(entries.length)el.setAttribute("srcset",entries.join(", "));else el.removeAttribute("srcset");}
 if(missingMedia.length){const notice=doc.createElement("p");notice.className="lesson-media-notice";notice.setAttribute("role","status");notice.textContent="Some lesson media files are temporarily unavailable. The lesson content is still available.";notice.style.cssText="margin:12px auto;padding:8px 12px;max-width:900px;border-radius:8px;background:#fff3cd;color:#664d03;font:14px/1.4 Arial,sans-serif;text-align:center";doc.body.prepend(notice);console.warn("Missing lesson media files:",missingMedia);}
 doc.title=data[0].title||doc.title||"Timson’s English Lessons";

 // Load the same three accent palettes as the homepage.
 ["color-1","color-2","color-3"].forEach(function(color){
   let link=doc.querySelector('link.alternate-style[title="'+color+'"]');
   if(!link){link=doc.createElement("link");link.rel="stylesheet";link.className="alternate-style";link.title=color;link.disabled=true;doc.head.append(link);}
   link.href=ROOT+color+".css?v=20261118-cabinet-width1";
 });
 // Reuse the same secure Admin-managed music playlist on protected lesson pages.
 const communityCss=doc.createElement("link");
 communityCss.rel="stylesheet";
 communityCss.href=ROOT+"community.css?v=20261219-social1";
 doc.head.append(communityCss);
 const musicPanel=doc.createElement("section");
 musicPanel.className="community-music-panel";
 musicPanel.id="community-music-panel";
 musicPanel.setAttribute("role","dialog");
 musicPanel.setAttribute("aria-label","Timson's music playlist");
 musicPanel.hidden=true;
 musicPanel.innerHTML='<header class="community-music-header"><h3><i class="fas fa-headphones" aria-hidden="true"></i> Timson\'s Playlist</h3><button class="community-icon-button" id="community-music-close" type="button" aria-label="Close playlist"><i class="fas fa-times" aria-hidden="true"></i></button></header><div class="community-music-admin" id="community-music-admin" hidden><form id="community-music-upload-form"><strong>Admin · Add a track</strong><input id="community-music-upload-title" type="text" maxlength="160" placeholder="Track title" required><input id="community-music-upload-artist" type="text" maxlength="160" placeholder="Artist / composer"><label>MP3 audio <input id="community-music-upload-audio" type="file" accept="audio/mpeg,.mp3" required></label><label>Cover image (optional) <input id="community-music-upload-cover" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="community-small-button" type="submit">Upload and publish</button><p class="community-message" id="community-music-upload-message" aria-live="polite"></p></form></div><div class="community-music-list" id="community-music-list"></div><div class="community-music-player"><img class="community-music-cover" id="community-music-cover" src="'+ROOT+'timson_icon.png" alt="Track cover"><div class="community-music-track-meta"><strong id="community-music-title">Choose a track</strong><small id="community-music-artist">Timson\'s playlist</small></div><div class="community-music-controls"><button id="community-music-prev" type="button" aria-label="Previous track"><i class="fas fa-backward"></i></button><button id="community-music-play" type="button" aria-label="Play music"><i class="fas fa-play"></i></button><button id="community-music-next" type="button" aria-label="Next track"><i class="fas fa-forward"></i></button></div><div class="community-music-progress-row"><span id="community-music-current">0:00</span><input id="community-music-progress" type="range" min="0" max="100" value="0" aria-label="Music progress"><span id="community-music-duration">0:00</span></div><div class="community-music-volume-row"><i class="fas fa-volume-up" aria-hidden="true"></i><label for="community-music-volume">Volume</label><input id="community-music-volume" type="range" min="0" max="1" step="0.05" value="0.8"></div><audio id="community-audio" preload="none"></audio></div>';
 doc.body.append(musicPanel);
 const themeScript=doc.createElement("script");
 themeScript.src=ROOT+"theme-controller.js?v=20261118-cabinet-width1";
 doc.body.append(themeScript);
 const musicLauncherScript=doc.createElement("script");
 musicLauncherScript.src=ROOT+"music-launcher.js?v=20261219-iconprofile2";
 musicLauncherScript.async=false;
 doc.body.append(musicLauncherScript);
 const communityScript=doc.createElement("script");
 communityScript.src=ROOT+"community.js?v=20261219-social1";
 communityScript.async=false;
 doc.body.append(communityScript);
 // Final tests use a dedicated protected submission workflow: autosave, submit, and results.
 if(/\/test\/index\.html$/i.test(path)){
   const testScript=doc.createElement("script");
   testScript.src=ROOT+"test-results.js?v=20261218-autosave1";
   doc.body.append(testScript);
 }
 document.open();document.write("<!doctype html>\n"+doc.documentElement.outerHTML);document.close();
}
run().catch(e=>{console.error("Protected lesson viewer",e);message("Не удалось открыть урок",e.message||"Обновите страницу и попробуйте снова.");});
})();