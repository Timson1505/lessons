(() => {
'use strict';
const SUPABASE_URL='https://dtgspwsxwslntlayqcbe.supabase.co';
const SUPABASE_KEY='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
const SUBJECTS=['English','French','Mathematics','Biology','Chemistry'];
const LEVELS=['Beginner','Elementary','Pre-Intermediate','Intermediate','Upper-Intermediate','Advanced','Exam Preparation','University Level'];
const CURRENCIES=['USD','EUR','KGS','GBP'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msg=(id,text,error=false)=>{const e=$(id);if(e){e.textContent=text||'';e.className='mp-status'+(text?(error?' error':' success'):'');}};
const money=(v,c)=>new Intl.NumberFormat(undefined,{style:'currency',currency:c||'USD',maximumFractionDigits:2}).format(Number(v)||0);
const moneyTotals=(rows,amountField,statuses)=>{const totals={};(rows||[]).filter(x=>statuses.includes(x.status)).forEach(x=>totals[x.currency]=(totals[x.currency]||0)+Number(x[amountField]));return Object.entries(totals).map(([c,v])=>money(v,c)).join(' · ')||'—';};
const dateTime=(v,tz)=>{try{return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:tz||undefined}).format(new Date(v));}catch(_){return new Date(v).toLocaleString();}};
let db=null,session=null,profile=null;
function client(){if(!db){if(!window.supabase?.createClient)throw Error('Account service could not load. Refresh the page.');db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});}return db;}
async function identity(required){const {data:{session:s},error}=await client().auth.getSession();if(error)throw error;session=s;if(!s?.user){if(required)throw Error('Sign in to continue.');return null;}const {data:p,error:pe}=await client().from('profiles').select('id,name,role').eq('id',s.user.id).maybeSingle();if(pe)throw pe;if(!p)throw Error('Your account profile could not be found.');profile=p;if(required&&!required.includes(p.role))throw Error('This page is not available to your account role.');return p;}
function headerLinks(){const nav=$('mp-nav');if(!nav)return;nav.innerHTML='<a href="marketplace.html">Find a Teacher</a><a href="become-a-teacher.html">Become a Teacher</a><a href="my-bookings.html">My Bookings</a><a href="account.html">My Cabinet</a><button class="mp-button" id="mp-notifications-toggle" type="button">Notifications</button><div id="mp-notifications-panel" class="mp-notice-panel" hidden></div>';}
async function loadNotifications(){
 const {data:{session:s}}=await client().auth.getSession();if(!s?.user)return;
 const {data,error}=await client().from('marketplace_notifications').select('id,event_type,title,message,read_at,created_at,entity_type,entity_id').eq('user_id',s.user.id).order('created_at',{ascending:false}).limit(8);
 if(error)throw error;const rows=data||[],unread=rows.filter(x=>!x.read_at).length,button=$('mp-notifications-toggle'),panel=$('mp-notifications-panel');if(!button||!panel)return;
 button.textContent='Notifications'+(unread?' ('+unread+')':'');
 panel.innerHTML=rows.map(n=>'<article class="mp-notice-item"><strong>'+esc(n.title)+'</strong><p>'+esc(n.message)+'</p><small>'+dateTime(n.created_at)+'</small>'+(n.read_at?'':' <button type="button" class="mp-button" data-read-notice="'+n.id+'">Mark read</button>')+'</article>').join('')||'<p class="mp-muted">No notifications yet.</p>';
 button.onclick=()=>{panel.hidden=!panel.hidden;};
 panel.querySelectorAll('[data-read-notice]').forEach(b=>b.addEventListener('click',async()=>{const {error}=await client().from('marketplace_notifications').update({read_at:new Date().toISOString()}).eq('id',b.dataset.readNotice);if(error){alert(error.message);return;}await loadNotifications();panel.hidden=false;}));
}
function rating(t){const a=(t.marketplace_reviews||[]).filter(r=>r.moderation_status==='published').map(r=>Number(r.overall_rating));return a.length?{avg:a.reduce((x,y)=>x+y,0)/a.length,count:a.length}:{avg:0,count:0};}
function subjectNames(t){return (t.marketplace_teacher_subjects||[]).map(s=>s.subject_name);}
function priceSummary(t){const p=(t.marketplace_lesson_packages||[]).filter(x=>x.is_active);if(!p.length)return 'Pricing not set';const lows={};p.forEach(x=>{if(!lows[x.currency]||Number(x.price)<Number(lows[x.currency].price))lows[x.currency]=x;});return 'From '+Object.values(lows).map(x=>money(x.price,x.currency)+' / '+x.duration_minutes+' min').join(' · ');}
function teacherCard(t){const r=rating(t),subjects=subjectNames(t);return '<article class="mp-card"><img class="mp-avatar" src="'+esc(t.avatar_url||'https://placehold.co/160x160?text=Teacher')+'" alt="Profile photo of '+esc(t.full_name)+'" loading="lazy"><div><h3>'+esc(t.full_name)+'</h3><div class="mp-muted">'+esc([t.city,t.country].filter(Boolean).join(', ')||'Location not specified')+'</div><div class="mp-tags">'+subjects.slice(0,3).map(s=>'<span class="mp-tag">'+esc(s)+'</span>').join('')+'</div><p class="mp-muted">'+esc(t.headline||'Teacher on Timson’s Marketplace')+'</p><p class="mp-muted">'+esc(t.years_experience)+' years experience · '+esc(t.completed_lessons_count||0)+' completed lessons · '+(r.count?'<span class="mp-stars">★ '+r.avg.toFixed(1)+'</span> ('+r.count+' reviews)':'No reviews yet')+'</p><p><strong>'+esc(priceSummary(t))+'</strong></p>'+(t.is_verified?'<span class="mp-badge">✓ Verified Teacher</span>':'')+'<div class="mp-card-actions"><a class="mp-button" href="marketplace-profile.html?slug='+encodeURIComponent(t.slug)+'">View Profile</a><a class="mp-button primary" href="marketplace-profile.html?slug='+encodeURIComponent(t.slug)+'#booking">Book a Lesson</a></div></div></article>';}
async function loadDirectory(){
 const root=$('teacher-directory');if(!root)return;
 const page=Number($('mp-page')?.value||0),q=$('mp-query')?.value.trim().replace(/[,%()]/g,' ')||'';
 const subject=$('mp-subject')?.value||'',level=$('mp-level')?.value||'',country=$('mp-country')?.value.trim()||'',city=$('mp-city')?.value.trim()||'';
 const min=$('mp-min-price')?.value,max=$('mp-max-price')?.value,currency=$('mp-currency')?.value||'';
 const ratingMin=Number($('mp-rating')?.value||0),exp=$('mp-experience')?.value||'',language=$('mp-language')?.value.trim()||'';
 let select='id,slug,full_name,avatar_url,country,city,headline,biography,languages,timezone,years_experience,completed_lessons_count,online_lessons,in_person_lessons,accepting_new_students,is_verified,is_featured,created_at,marketplace_teacher_subjects(subject_name,is_primary,teaching_levels),marketplace_lesson_packages(id,title,subject_name,teaching_level,duration_minutes,price,currency,lesson_format,is_active),marketplace_reviews(overall_rating,moderation_status),marketplace_availability(day_of_week,is_active)';
 if(subject)select=select.replace('marketplace_teacher_subjects(','marketplace_teacher_subjects!inner(');
 if(min||max||currency)select=select.replace('marketplace_lesson_packages(','marketplace_lesson_packages!inner(');
 let query=client().from('marketplace_teacher_profiles').select(select,{count:'exact'}).eq('status','approved').eq('is_published',true);
 if(q){
  const [qualificationMatches,subjectMatches]=await Promise.all([
   client().from('marketplace_teacher_qualifications').select('teacher_profile_id').or('institution.ilike.%'+q+'%,degree.ilike.%'+q+'%'),
   client().from('marketplace_teacher_subjects').select('teacher_profile_id').ilike('subject_name','%'+q+'%')
  ]);
  if(qualificationMatches.error)throw qualificationMatches.error;if(subjectMatches.error)throw subjectMatches.error;
  const ids=[...new Set([...(qualificationMatches.data||[]),...(subjectMatches.data||[])].map(x=>x.teacher_profile_id))];
  const searchTerms='full_name.ilike.%'+q+'%,headline.ilike.%'+q+'%,biography.ilike.%'+q+'%'+(ids.length?',id.in.('+ids.join(',')+')':'');
  query=query.or(searchTerms);
 }
 if(subject)query=query.eq('marketplace_teacher_subjects.subject_name',subject);
 if(level)query=query.contains('marketplace_teacher_subjects.teaching_levels',[level]);
 if(min)query=query.gte('marketplace_lesson_packages.price',Number(min));
 if(max)query=query.lte('marketplace_lesson_packages.price',Number(max));
 if(currency)query=query.eq('marketplace_lesson_packages.currency',currency);
 if(country)query=query.ilike('country','%'+country.replace(/[%_]/g,'')+'%');
 if(city)query=query.ilike('city','%'+city.replace(/[%_]/g,'')+'%');
 if(language)query=query.contains('languages',[language]);
 if(exp==='0-2')query=query.lte('years_experience',2);
 if(exp==='3-5')query=query.gte('years_experience',3).lte('years_experience',5);
 if(exp==='6-10')query=query.gte('years_experience',6).lte('years_experience',10);
 if(exp==='10+')query=query.gte('years_experience',10);
 if($('mp-online')?.checked)query=query.eq('online_lessons',true);
 if($('mp-inperson')?.checked)query=query.eq('in_person_lessons',true);
 if($('mp-verified')?.checked)query=query.eq('is_verified',true);
 if($('mp-accepting')?.checked)query=query.eq('accepting_new_students',true);
 const sort=$('mp-sort')?.value||'recommended';
 if((sort==='price-low'||sort==='price-high')&&!currency)msg('mp-directory-status','Choose a currency before sorting prices, because prices in different currencies are not directly comparable.');else msg('mp-directory-status','');
 query=query.order('is_featured',{ascending:false}).order(sort==='recent'?'created_at':'created_at',{ascending:false}).range(page*12,page*12+11);
 root.innerHTML='<div class="mp-empty">Loading approved teacher profiles…</div>';
 const {data,error,count}=await query;
 if(error)throw error;
 let rows=data||[];
 rows=rows.filter(t=>{
  const r=rating(t),pk=(t.marketplace_lesson_packages||[]).filter(x=>x.is_active);
  if(ratingMin&&(!r.count||r.avg<ratingMin))return false;
  if($('mp-today')?.checked||$('mp-week')?.checked){
   const weekday=new Intl.DateTimeFormat('en-US',{timeZone:t.timezone||'UTC',weekday:'short'}).format(new Date()),day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(weekday),days=(t.marketplace_availability||[]).filter(a=>a.is_active).map(a=>a.day_of_week);
   if($('mp-today')?.checked&&!days.includes(day))return false;
   if($('mp-week')?.checked&&!days.length)return false;
  }
  const matched=pk.filter(p=>(!currency||p.currency===currency)&&(!min||Number(p.price)>=Number(min))&&(!max||Number(p.price)<=Number(max)));
  if((min||max||currency)&&!matched.length)return false;
  return true;
 });
 rows.sort((a,b)=>{
  if(sort==='rating')return rating(b).avg-rating(a).avg;
  if(sort==='experience')return b.years_experience-a.years_experience;
  if(sort==='popular')return Number(b.completed_lessons_count||0)-Number(a.completed_lessons_count||0);
  if(sort==='recent')return new Date(b.created_at)-new Date(a.created_at);
  if(sort==='price-low'||sort==='price-high'){if(!currency)return 0;const av=Math.min(...(a.marketplace_lesson_packages||[]).filter(p=>p.currency===currency).map(p=>Number(p.price)),Infinity),bv=Math.min(...(b.marketplace_lesson_packages||[]).filter(p=>p.currency===currency).map(p=>Number(p.price)),Infinity);return sort==='price-low'?av-bv:bv-av;}
  return Number(b.is_featured)-Number(a.is_featured);
 });
 $('mp-count').textContent=(count??rows.length)+' approved profile(s)';
 root.innerHTML=rows.length?rows.map(teacherCard).join(''):'<div class="mp-empty">No approved teachers match these filters yet. Try changing your search criteria.</div>';
 $('mp-page-label').textContent='Page '+(page+1);
 $('mp-prev').disabled=page===0;$('mp-next').disabled=(page+1)*12>=(count||0);
}
async function initDirectory(){
 const subjectOptions=SUBJECTS.map(s=>'<option>'+s+'</option>').join('');
 $('mp-subject').innerHTML='<option value="">All subjects</option>'+subjectOptions;
 $('mp-level').innerHTML='<option value="">All levels</option>'+LEVELS.map(s=>'<option>'+s+'</option>').join('');
 $('mp-query')?.addEventListener('keydown',e=>{if(e.key==='Enter'){ $('mp-page').value='0';loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));}});
 $('mp-filters')?.addEventListener('submit',e=>{e.preventDefault();$('mp-page').value='0';loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));});
 $('mp-reset')?.addEventListener('click',()=>{$('mp-filters').reset();$('mp-page').value='0';loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));});
 $('mp-prev')?.addEventListener('click',()=>{$('mp-page').value=String(Math.max(0,Number($('mp-page').value)-1));loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));});
 $('mp-next')?.addEventListener('click',()=>{$('mp-page').value=String(Number($('mp-page').value)+1);loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));});
 $('mp-sort')?.addEventListener('change',()=>loadDirectory().catch(e=>msg('mp-directory-status',e.message,true)));
 $('mp-apply')?.addEventListener('click',()=>{$('mp-page').value='0';loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));});
 document.querySelectorAll('[data-subject-shortcut]').forEach(b=>b.addEventListener('click',()=>{$('mp-subject').value=b.dataset.subjectShortcut;$('mp-page').value='0';loadDirectory().catch(e=>msg('mp-directory-status',e.message,true));}));
 await loadDirectory();
}
function zonedLocalToUtc(local,timezone){
 const [d,t]=local.split('T'),[y,m,day]=d.split('-').map(Number),[h,min]=t.split(':').map(Number);
 const target=Date.UTC(y,m-1,day,h,min);let guess=target;
 for(let i=0;i<4;i++){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess));
  const o={};parts.forEach(p=>o[p.type]=p.value);
  const actual=Date.UTC(Number(o.year),Number(o.month)-1,Number(o.day),Number(o.hour),Number(o.minute));
  guess+=target-actual;
 }
 return new Date(guess).toISOString();
}
async function initPublicProfile(){
 const slug=new URLSearchParams(location.search).get('slug');if(!slug){$('profile-root').innerHTML='<div class="mp-empty">Teacher profile not specified.</div>';return;}
 const {data:t,error}=await client().from('marketplace_teacher_profiles').select('id,slug,full_name,avatar_url,country,city,headline,biography,introduction,teaching_philosophy,languages,years_experience,timezone,online_lessons,in_person_lessons,accepting_new_students,status,is_published,is_verified,is_featured,completed_lessons_count,created_at,updated_at').eq('slug',slug).eq('status','approved').eq('is_published',true).maybeSingle();
 if(error)throw error;if(!t){$('profile-root').innerHTML='<div class="mp-empty">This teacher profile is not available.</div>';return;}
 const [subjects,packages,quals,exp,reviews,availability,sessionInfo]=await Promise.all([
  client().from('marketplace_teacher_subjects').select('*').eq('teacher_profile_id',t.id),
  client().from('marketplace_lesson_packages').select('*').eq('teacher_profile_id',t.id).eq('is_active',true).order('price'),
  client().from('marketplace_teacher_qualifications').select('id,teacher_profile_id,institution,degree,specialization,is_public,created_at').eq('teacher_profile_id',t.id).eq('is_public',true),
  client().from('marketplace_teacher_experience').select('*').eq('teacher_profile_id',t.id).eq('is_public',true),
  client().from('marketplace_reviews').select('overall_rating,teaching_quality,communication,punctuality,feedback,teacher_response,created_at').eq('teacher_profile_id',t.id).eq('moderation_status','published').order('created_at',{ascending:false}).limit(30),
  client().from('marketplace_availability').select('*').eq('teacher_profile_id',t.id).eq('is_active',true).order('day_of_week'),
  identity(false)
 ]);
 for(const r of [subjects,packages,quals,exp,reviews,availability])if(r.error)throw r.error;
 const ss=subjects.data||[],pp=packages.data||[],rr=reviews.data||[],aa=availability.data||[];
 const avg=rr.length?rr.reduce((s,x)=>s+x.overall_rating,0)/rr.length:0;
 document.title=t.full_name+' | Timson’s Find a Teacher';
 const canonicalUrl=location.origin+location.pathname+'?slug='+encodeURIComponent(t.slug);
 let canonical=document.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=canonicalUrl;
 let description=document.querySelector('meta[name="description"]');if(!description){description=document.createElement('meta');description.name='description';document.head.append(description);}description.content=(t.headline||'Experienced teacher')+' · '+(t.biography||'Book personalized lessons on Timson’s Marketplace').slice(0,145);
 const ogTitle=document.querySelector('meta[property="og:title"]')||document.head.appendChild(Object.assign(document.createElement('meta'),{property:'og:title'}));ogTitle.content=document.title;
 const ogDescription=document.querySelector('meta[property="og:description"]')||document.head.appendChild(Object.assign(document.createElement('meta'),{property:'og:description'}));ogDescription.content=description.content;
 const structured=document.createElement('script');structured.type='application/ld+json';structured.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Person',name:t.full_name,description:description.content,image:t.avatar_url||undefined,address:{'@type':'PostalAddress',addressLocality:t.city||undefined,addressCountry:t.country||undefined},knowsAbout:ss.map(x=>x.subject_name)});document.head.append(structured);
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 $('profile-root').innerHTML='<section class="mp-profile-head"><img class="mp-avatar" src="'+esc(t.avatar_url||'https://placehold.co/160x160?text=Teacher')+'" alt="Profile photo"><div><div class="mp-badge">'+(t.is_verified?'✓ Verified Teacher':'')+'</div><h1>'+esc(t.full_name)+'</h1><p>'+esc([t.city,t.country].filter(Boolean).join(', '))+'</p><h3>'+esc(t.headline)+'</h3><p class="mp-muted">'+esc(t.years_experience)+' years teaching experience · '+(rr.length?'★ '+avg.toFixed(1)+' / 5 ('+rr.length+' reviews)':'No reviews yet')+'</p><div class="mp-profile-actions"><button class="mp-button primary" id="mp-show-booking">Book a Lesson</button><button class="mp-button" id="mp-favorite">♡ Add to Favorites</button><button class="mp-button" id="mp-message">Send Message</button><button class="mp-button" id="mp-share">Share Profile</button><button class="mp-button" id="mp-report">Report Profile</button></div></div></section><div class="mp-profile-columns"><div class="mp-stack"><section class="mp-panel"><h2>About the teacher</h2><p>'+esc(t.biography)+'</p>'+(t.introduction?'<h3>Introduction</h3><p>'+esc(t.introduction)+'</p>':'')+(t.teaching_philosophy?'<h3>Teaching philosophy</h3><p>'+esc(t.teaching_philosophy)+'</p>':'')+'<p class="mp-muted">Languages: '+esc((t.languages||[]).join(', ')||'Not specified')+'</p></section><section class="mp-panel"><h2>Subjects and levels</h2><div class="mp-tags">'+ss.map(s=>'<span class="mp-tag">'+esc(s.subject_name)+' · '+esc((s.teaching_levels||[]).join(', '))+'</span>').join('')+'</div></section><section class="mp-panel"><h2>Education and qualifications</h2><div class="mp-list">'+((quals.data||[]).map(q=>'<div class="mp-list-item"><strong>'+esc(q.degree)+'</strong><p>'+esc(q.institution)+(q.specialization?' · '+esc(q.specialization):'')+'</p></div>') .join('')||'<p class="mp-muted">No public qualifications added.</p>')+'</div></section><section class="mp-panel"><h2>Teaching experience</h2><div class="mp-list">'+((exp.data||[]).map(x=>'<div class="mp-list-item"><strong>'+esc(x.position)+'</strong><p>'+esc(x.employer)+' · '+esc(x.started_on||'')+' – '+esc(x.is_current?'Present':x.ended_on||'')+'</p><p>'+esc(x.description)+'</p></div>') .join('')||'<p class="mp-muted">No public experience added.</p>')+'</div></section><section class="mp-panel"><h2>Student reviews</h2><div class="mp-list">'+(rr.map(r=>'<article class="mp-list-item"><span class="mp-stars">★ '+r.overall_rating+'/5</span><p>'+esc(r.feedback)+'</p><p class="mp-muted">Teaching '+r.teaching_quality+'/5 · Communication '+r.communication+'/5 · Punctuality '+r.punctuality+'/5</p>'+(r.teacher_response?'<blockquote>'+esc(r.teacher_response)+'</blockquote>':'')+'</article>') .join('')||'<p class="mp-muted">No reviews yet. Reviews are available after completed lessons.</p>')+'</div></section></div><aside class="mp-stack"><section class="mp-panel"><h2>Lesson packages</h2><div class="mp-list">'+(pp.map(p=>'<article class="mp-package"><div><strong>'+esc(p.title)+'</strong><span class="mp-muted">'+esc(p.subject_name)+' · '+p.duration_minutes+' min · '+esc(p.lesson_format)+'</span></div><strong>'+money(p.price,p.currency)+'</strong></article>') .join('')||'<p class="mp-muted">No active packages are available.</p>')+'</div></section><section class="mp-panel"><h2>Weekly availability</h2><div class="mp-list">'+(aa.map(a=>'<div class="mp-list-item"><strong>'+days[a.day_of_week]+'</strong><span> · '+String(a.start_time).slice(0,5)+'–'+String(a.end_time).slice(0,5)+'</span></div>') .join('')||'<p class="mp-muted">Availability has not been published.</p>')+'</div><p class="mp-small">Times shown in '+esc(t.timezone)+' (teacher timezone).</p></section><section class="mp-panel" id="booking" hidden><h2>Request a lesson</h2><form id="mp-booking-form" class="mp-stack"><div class="mp-field"><label>Lesson package</label><select id="mp-booking-package" required>'+pp.map(p=>'<option value="'+p.id+'">'+esc(p.title)+' · '+p.duration_minutes+' min · '+money(p.price,p.currency)+'</option>').join('')+'</select></div><div class="mp-field"><label>Date and time ('+esc(t.timezone)+')</label><input id="mp-booking-time" type="datetime-local" required></div><div class="mp-field"><label>Lesson format</label><select id="mp-booking-format"><option value="online" '+(t.online_lessons?'':'disabled')+'>Online</option><option value="in_person" '+(t.in_person_lessons?'':'disabled')+'>In person</option></select></div><div class="mp-field"><label>Message to teacher</label><textarea id="mp-booking-note" maxlength="2000"></textarea></div><button class="mp-button primary" type="submit">Send booking request</button><p id="mp-booking-status" class="mp-status" role="status"></p></form></section></aside></div>';
 $('mp-show-booking').addEventListener('click',()=>{const panel=$('booking');panel.hidden=false;panel.scrollIntoView({behavior:'smooth'});});
 if(location.hash==='#booking'){$('booking').hidden=false;}
 $('mp-booking-form').addEventListener('submit',async e=>{e.preventDefault();try{const p=pp.find(x=>x.id===$('mp-booking-package').value);if(!p)throw Error('Select an available package.');const starts=zonedLocalToUtc($('mp-booking-time').value,t.timezone);const {data,error}=await identity(true).then(()=>client().rpc('marketplace_create_booking',{p_teacher_profile_id:t.id,p_package_id:p.id,p_starts_at:starts,p_lesson_format:$('mp-booking-format').value,p_student_note:$('mp-booking-note').value}));if(error)throw error;msg('mp-booking-status','Request sent. You can follow its status in My Bookings.');$('mp-booking-form').reset();}catch(err){msg('mp-booking-status',err.message,true);}});
 $('mp-favorite').addEventListener('click',async()=>{try{const p=await identity(['student']);const {data:existing,error}=await client().from('marketplace_favorites').select('teacher_profile_id').eq('student_id',p.id).eq('teacher_profile_id',t.id).maybeSingle();if(error)throw error;if(existing){const d=await client().from('marketplace_favorites').delete().eq('student_id',p.id).eq('teacher_profile_id',t.id);if(d.error)throw d.error;$('mp-favorite').textContent='♡ Add to Favorites';}else{const a=await client().from('marketplace_favorites').insert({student_id:p.id,teacher_profile_id:t.id});if(a.error)throw a.error;$('mp-favorite').textContent='♥ Saved to Favorites';}}catch(err){alert(err.message);}});
 $('mp-message').addEventListener('click',async()=>{try{await identity(['student']);const body=prompt('Write a private message to '+t.full_name+':');if(!body?.trim())return;const {data,error}=await client().rpc('marketplace_start_conversation',{p_teacher_profile_id:t.id,p_message:body.trim()});if(error)throw error;location.href='messages.html?conversation='+encodeURIComponent(data);}catch(err){alert(err.message);}});
 $('mp-share').addEventListener('click',async()=>{const url=location.href;try{if(navigator.share)await navigator.share({title:t.full_name+' | Timson’s Marketplace',url});else{await navigator.clipboard.writeText(url);alert('Profile link copied.');}}catch(_){}});
 $('mp-report').addEventListener('click',async()=>{try{const p=await identity(true),reason=prompt('Why are you reporting this teacher profile?');if(!reason?.trim())return;const {error}=await client().from('marketplace_reports').insert({reporter_id:p.id,teacher_profile_id:t.id,reason:reason.trim()});if(error)throw error;alert('Your report has been sent to the marketplace administrators.');}catch(err){alert(err.message);}});
}
async function initApplication(){
 const p=await identity(['teacher','student']);
 if($('mp-app-email'))$('mp-app-email').textContent='Application account: '+(session?.user?.email||'Email not available');
 const {data:apps,error}=await client().from('marketplace_applications').select('id,status,admin_note,created_at').eq('applicant_id',p.id).order('created_at',{ascending:false}).limit(5);if(error)throw error;
 $('application-history').innerHTML=(apps||[]).map(a=>'<div class="mp-list-item"><strong>'+esc(a.status.replace('_',' '))+'</strong><p class="mp-muted">'+dateTime(a.created_at)+'</p>'+(a.admin_note?'<p>'+esc(a.admin_note)+'</p>':'')+'</div>').join('')||'<p class="mp-muted">No application submitted yet.</p>';
 $('application-form').addEventListener('submit',async e=>{e.preventDefault();try{
  const open=(apps||[]).some(a=>['pending','under_review'].includes(a.status));if(open)throw Error('You already have an application under review.');
  const paths=[];const files=[...($('mp-certificates').files||[])];
  for(const file of files){if(!['application/pdf','image/jpeg','image/png'].includes(file.type)||file.size>10*1024*1024)throw Error('Certificates must be PDF, JPG or PNG files up to 10 MB each.');const path=p.id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const up=await client().storage.from('marketplace-certificates').upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;paths.push(path);}
  const subjects=[...$('mp-app-subjects').selectedOptions].map(o=>o.value);
  const payload={applicant_id:p.id,full_name:$('mp-app-name').value.trim(),country:$('mp-app-country').value.trim(),city:$('mp-app-city').value.trim(),subjects,years_experience:Number($('mp-app-experience').value||0),education:$('mp-app-education').value.trim(),qualifications:$('mp-app-qualifications').value.trim(),applicant_phone:$('mp-app-phone').value.trim()||null,expected_prices:$('mp-app-expected-price').value? [{price:Number($('mp-app-expected-price').value),currency:$('mp-app-expected-currency').value,duration_minutes:Number($('mp-app-expected-duration').value)}]:[],languages:$('mp-app-languages').value.split(',').map(x=>x.trim()).filter(Boolean),biography:$('mp-app-bio').value.trim(),methodology:$('mp-app-method').value.trim(),expected_prices:[],lesson_formats:[...$('mp-app-formats').selectedOptions].map(o=>o.value),certificate_paths:paths};
  const {error:save}=await client().from('marketplace_applications').insert(payload);if(save)throw save;msg('application-status','Application submitted. The administrator will review your information.');$('application-form').reset();location.reload();
 }catch(err){msg('application-status',err.message,true);}});
}
async function initTeacherDashboard(){
 const p=await identity(['teacher']);const {data:t,error}=await client().from('marketplace_teacher_profiles').select('*').eq('user_id',p.id).maybeSingle();if(error)throw error;
 if(!t){$('teacher-marketplace-root').innerHTML='<div class="mp-empty">Your teacher account does not yet have an approved marketplace profile. <a href="become-a-teacher.html">Submit or check your application</a>.</div>';return;}
 $('mp-teacher-photo-preview').src=t.avatar_url||'https://placehold.co/100x100?text=Photo';
 $('mp-teacher-status').textContent='Marketplace status: '+t.status+(t.is_published?' · Published':' · Not published')+(t.is_verified?' · Verified':'');
 ['full_name','country','city','headline','biography','introduction','teaching_philosophy','timezone','years_experience'].forEach(k=>{const el=$('mp-teacher-'+k);if(el)el.value=t[k]??'';});
 $('mp-teacher-online').checked=t.online_lessons;$('mp-teacher-inperson').checked=t.in_person_lessons;$('mp-teacher-accepting').checked=t.accepting_new_students;
 const [subjects,packages,availability,quals,experience,blocked,reviews]=await Promise.all([
  client().from('marketplace_teacher_subjects').select('*').eq('teacher_profile_id',t.id),
  client().from('marketplace_lesson_packages').select('*').eq('teacher_profile_id',t.id).order('created_at',{ascending:false}),
  client().from('marketplace_availability').select('*').eq('teacher_profile_id',t.id).order('day_of_week'),
  client().from('marketplace_teacher_qualifications').select('id,teacher_profile_id,institution,degree,specialization,is_public,created_at').eq('teacher_profile_id',t.id),
  client().from('marketplace_teacher_experience').select('*').eq('teacher_profile_id',t.id),
  client().from('marketplace_blocked_dates').select('*').eq('teacher_profile_id',t.id).order('blocked_date'),
  client().from('marketplace_reviews').select('id,overall_rating,feedback,teacher_response,created_at').eq('teacher_profile_id',t.id).order('created_at',{ascending:false}),
  client().from('marketplace_commissions').select('commission_amount,teacher_amount,currency,status').eq('teacher_profile_id',t.id),
  client().from('marketplace_payouts').select('amount,currency,status,created_at').eq('teacher_profile_id',t.id).order('created_at',{ascending:false})
 ]);for(const r of [subjects,packages,availability,quals,experience,blocked,reviews,commissions,payouts])if(r.error)throw r.error;
 function renderLists(){
  $('mp-subject-list').innerHTML=(subjects.data||[]).map(s=>'<div class="mp-list-item"><strong>'+esc(s.subject_name)+'</strong> · '+esc((s.teaching_levels||[]).join(', '))+' <button class="mp-button" data-delete-subject="'+s.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No subjects added.</p>';
  $('mp-package-list').innerHTML=(packages.data||[]).map(x=>'<div class="mp-list-item"><strong>'+esc(x.title)+'</strong> · '+money(x.price,x.currency)+' · '+x.duration_minutes+' min <button class="mp-button" data-delete-package="'+x.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No packages added.</p>';
  $('mp-availability-list').innerHTML=(availability.data||[]).map(a=>'<div class="mp-list-item"><strong>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][a.day_of_week]+'</strong> · '+String(a.start_time).slice(0,5)+'–'+String(a.end_time).slice(0,5)+' <button class="mp-button" data-delete-availability="'+a.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No weekly availability set.</p>';
  $('mp-qualification-list').innerHTML=(quals.data||[]).map(q=>'<div class="mp-list-item"><strong>'+esc(q.degree)+'</strong> · '+esc(q.institution)+' <button class="mp-button" data-delete-qualification="'+q.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No qualifications added.</p>';
  $('mp-experience-list').innerHTML=(experience.data||[]).map(x=>'<div class="mp-list-item"><strong>'+esc(x.position)+'</strong> · '+esc(x.employer)+' <button class="mp-button" data-delete-experience="'+x.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No experience added.</p>';
  $('mp-blocked-list').innerHTML=(blocked.data||[]).map(x=>'<div class="mp-list-item"><strong>'+esc(x.blocked_date)+'</strong> · '+esc(x.reason||'Unavailable')+' <button class="mp-button" data-delete-block="'+x.id+'">Remove</button></div>').join('')||'<p class="mp-muted">No blocked dates.</p>';
  $('mp-teacher-earnings').innerHTML='<div class="mp-list-item"><strong>Earned teacher share</strong><p>'+moneyTotals(commissions.data||[],'teacher_amount',['earned'])+'</p></div><div class="mp-list-item"><strong>Pending payouts</strong><p>'+moneyTotals(payouts.data||[],'amount',['pending','processing'])+'</p></div>';
  $('mp-teacher-reviews').innerHTML=(reviews.data||[]).map(r=>'<article class="mp-list-item"><strong>★ '+r.overall_rating+'/5</strong><p>'+esc(r.feedback)+'</p><textarea data-review-response="'+r.id+'" maxlength="2000" placeholder="Write a public response">'+esc(r.teacher_response||'')+'</textarea><button class="mp-button" data-save-review="'+r.id+'">Save response</button></article>').join('')||'<p class="mp-muted">No student reviews yet.</p>';
  document.querySelectorAll('[data-delete-subject]').forEach(b=>b.onclick=()=>removeRow('marketplace_teacher_subjects',b.dataset.deleteSubject));
  document.querySelectorAll('[data-delete-package]').forEach(b=>b.onclick=()=>removeRow('marketplace_lesson_packages',b.dataset.deletePackage));
  document.querySelectorAll('[data-delete-availability]').forEach(b=>b.onclick=()=>removeRow('marketplace_availability',b.dataset.deleteAvailability));
  document.querySelectorAll('[data-delete-qualification]').forEach(b=>b.onclick=()=>removeRow('marketplace_teacher_qualifications',b.dataset.deleteQualification));
  document.querySelectorAll('[data-delete-experience]').forEach(b=>b.onclick=()=>removeRow('marketplace_teacher_experience',b.dataset.deleteExperience));
  document.querySelectorAll('[data-delete-block]').forEach(b=>b.onclick=()=>removeRow('marketplace_blocked_dates',b.dataset.deleteBlock));
  document.querySelectorAll('[data-save-review]').forEach(b=>b.onclick=async()=>{const response=document.querySelector('[data-review-response="'+b.dataset.saveReview+'"]')?.value||'';const {error}=await client().from('marketplace_reviews').update({teacher_response:response.trim()||null}).eq('id',b.dataset.saveReview);if(error)alert(error.message);else alert('Your response has been saved.');});
 }
 async function removeRow(table,id){if(!confirm('Remove this item?'))return;const {error}=await client().from(table).delete().eq('id',id);if(error)throw error;location.reload();}

 $('mp-teacher-photo-file')?.addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){msg('mp-teacher-profile-status','Choose JPG, PNG or WebP up to 2 MB.',true);return;}
  const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
  const path=p.id+'/marketplace-'+Date.now()+'.'+ext;
  const up=await client().storage.from('profile-photos').upload(path,file,{contentType:file.type,upsert:false});
  if(up.error){msg('mp-teacher-profile-status',up.error.message,true);return;}
  const {data}=client().storage.from('profile-photos').getPublicUrl(path);
  const {error:save}=await client().from('marketplace_teacher_profiles').update({avatar_url:data.publicUrl}).eq('id',t.id);
  if(save){msg('mp-teacher-profile-status',save.message,true);return;}
  $('mp-teacher-photo-preview').src=data.publicUrl;msg('mp-teacher-profile-status','Marketplace profile photo updated.');
 });

 $('mp-teacher-profile-form').addEventListener('submit',async e=>{e.preventDefault();try{const patch={};['full_name','country','city','headline','biography','introduction','teaching_philosophy','timezone'].forEach(k=>patch[k]=$('mp-teacher-'+k).value.trim());patch.years_experience=Number($('mp-teacher-years_experience').value||0);patch.online_lessons=$('mp-teacher-online').checked;patch.in_person_lessons=$('mp-teacher-inperson').checked;patch.accepting_new_students=$('mp-teacher-accepting').checked;patch.languages=$('mp-teacher-languages').value.split(',').map(x=>x.trim()).filter(Boolean);const {error}=await client().from('marketplace_teacher_profiles').update(patch).eq('id',t.id);if(error)throw error;msg('mp-teacher-profile-status','Public profile saved.');}catch(err){msg('mp-teacher-profile-status',err.message,true);}});
 $('mp-add-subject').addEventListener('submit',async e=>{e.preventDefault();const levels=[...$('mp-subject-levels').selectedOptions].map(o=>o.value);const {error}=await client().from('marketplace_teacher_subjects').insert({teacher_profile_id:t.id,subject_name:$('mp-subject-name').value.trim(),is_primary:$('mp-subject-primary').checked,teaching_levels:levels});if(error)msg('mp-subject-status',error.message,true);else location.reload();});
 $('mp-add-package').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_lesson_packages').insert({teacher_profile_id:t.id,subject_name:$('mp-package-subject').value,title:$('mp-package-title').value.trim(),teaching_level:$('mp-package-level').value,duration_minutes:Number($('mp-package-duration').value),price:Number($('mp-package-price').value),currency:$('mp-package-currency').value,lesson_format:$('mp-package-format').value,lesson_type:'individual'});if(error)msg('mp-package-status',error.message,true);else location.reload();});
 $('mp-add-availability').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_availability').insert({teacher_profile_id:t.id,day_of_week:Number($('mp-avail-day').value),start_time:$('mp-avail-start').value,end_time:$('mp-avail-end').value,timezone:$('mp-teacher-timezone').value});if(error)msg('mp-availability-status',error.message,true);else location.reload();});
 $('mp-add-qualification').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_teacher_qualifications').insert({teacher_profile_id:t.id,institution:$('mp-qual-institution').value.trim(),degree:$('mp-qual-degree').value.trim(),specialization:$('mp-qual-specialization').value.trim()});if(error)msg('mp-qualification-status',error.message,true);else location.reload();});
 $('mp-add-experience').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_teacher_experience').insert({teacher_profile_id:t.id,employer:$('mp-exp-employer').value.trim(),position:$('mp-exp-position').value.trim(),description:$('mp-exp-description').value.trim(),started_on:$('mp-exp-start').value||null,ended_on:$('mp-exp-current').checked?null:($('mp-exp-end').value||null),is_current:$('mp-exp-current').checked});if(error)msg('mp-experience-status',error.message,true);else location.reload();});
 $('mp-add-blocked').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_blocked_dates').insert({teacher_profile_id:t.id,blocked_date:$('mp-block-date').value,all_day:true,reason:$('mp-block-reason').value.trim()});if(error)msg('mp-block-status',error.message,true);else location.reload();});
 $('mp-publish').addEventListener('click',async()=>{const {error}=await client().rpc('marketplace_publish_teacher_profile',{p_publish:!t.is_published});if(error)msg('mp-teacher-profile-status',error.message,true);else location.reload();});
 renderLists();
}
async function initBookings(){
 const p=await identity(['student','teacher','admin']);let query=client().from('marketplace_bookings').select('*,marketplace_teacher_profiles(full_name,slug,user_id),marketplace_payments(status)').order('starts_at',{ascending:false}).limit(100);
 if(p.role==='student')query=query.eq('student_id',p.id);
 if(p.role==='teacher'){const {data:t}=await client().from('marketplace_teacher_profiles').select('id').eq('user_id',p.id).maybeSingle();if(!t){$('booking-list').innerHTML='<div class="mp-empty">No marketplace profile yet.</div>';return;}query=query.eq('teacher_profile_id',t.id);}
 const {data,error}=await query;if(error)throw error;
 $('booking-list').innerHTML=(data||[]).map(b=>{
  const teacher=b.marketplace_teacher_profiles||{},isTeacher=p.role==='teacher',counterparty=isTeacher?(b.student_display_name||'Student'): (teacher.full_name||'Marketplace lesson'),actions=[];
  if(isTeacher&&b.status==='pending'){actions.push('<button class="mp-button primary" data-status="confirmed" data-id="'+b.id+'">Accept</button>','<button class="mp-button" data-status="rejected" data-id="'+b.id+'">Reject</button>');}
  if(['student','teacher','admin'].includes(p.role)&&['pending','confirmed'].includes(b.status))actions.push('<button class="mp-button" data-status="cancelled" data-id="'+b.id+'">Cancel</button>');
  if(isTeacher&&b.status==='confirmed')actions.push('<button class="mp-button" data-status="completed" data-id="'+b.id+'">Mark completed</button>','<button class="mp-button" data-status="no_show" data-id="'+b.id+'">No-show</button>');
  if(b.live_class_id&&b.status==='confirmed')actions.push('<a class="mp-button primary" href="live-classroom.html?class='+b.live_class_id+'">Join Classroom</a>');
  if(p.role==='student'&&b.status==='completed')actions.push('<button class="mp-button" data-review="'+b.id+'">Write review</button>');
  return '<article class="mp-booking"><div><h3>'+esc(counterparty)+' · '+esc(b.subject_name)+'</h3><p>'+dateTime(b.starts_at,b.timezone)+' · '+b.duration_minutes+' minutes · '+esc(b.lesson_format)+'</p><p><strong>'+money(b.price,b.currency)+'</strong> · Status: <strong>'+esc(b.status)+'</strong></p><p class="mp-small">Booking '+b.id.slice(0,8)+' · '+esc(b.teaching_level)+'</p></div><div class="mp-booking-actions">'+actions.join('')+'</div></article>';
 }).join('')||'<div class="mp-empty">No marketplace bookings yet.</div>';
 document.querySelectorAll('[data-status]').forEach(b=>b.addEventListener('click',async()=>{try{const {error}=await client().rpc('marketplace_set_booking_status',{p_booking_id:b.dataset.id,p_status:b.dataset.status,p_note:''});if(error)throw error;location.reload();}catch(err){alert(err.message);}}));
 document.querySelectorAll('[data-review]').forEach(b=>b.addEventListener('click',async()=>{const booking=(data||[]).find(x=>x.id===b.dataset.review);const overall=Number(prompt('Overall rating (1–5):','5'));if(!overall||overall<1||overall>5)return;const teaching=Number(prompt('Teaching quality (1–5):',String(overall))),communication=Number(prompt('Communication (1–5):',String(overall))),punctuality=Number(prompt('Punctuality (1–5):',String(overall))),feedback=prompt('Written feedback:','');const {error}=await client().from('marketplace_reviews').insert({booking_id:booking.id,teacher_profile_id:booking.teacher_profile_id,student_id:p.id,overall_rating:overall,teaching_quality:teaching,communication,punctuality,feedback:feedback||''});if(error)alert(error.message);else alert('Thank you. Your review has been submitted.');}));
}

async function initFavorites(){
 const p=await identity(['student']);
 const {data,error}=await client().from('marketplace_favorites').select('created_at,marketplace_teacher_profiles(id,slug,full_name,avatar_url,country,city,headline,biography,languages,years_experience,is_verified,is_featured,marketplace_teacher_subjects(subject_name,is_primary,teaching_levels),marketplace_lesson_packages(id,title,duration_minutes,price,currency,is_active),marketplace_reviews(overall_rating,moderation_status))').eq('student_id',p.id).order('created_at',{ascending:false});
 if(error)throw error;
 const host=$('favorite-list');if(!host)return;
 host.innerHTML=(data||[]).map(row=>{
  const t=row.marketplace_teacher_profiles;if(!t)return '';
  return teacherCard(t);
 }).join('')||'<div class="mp-empty">You have not saved any teachers yet. Browse the directory and add teachers to Favorites.</div>';
 host.querySelectorAll('.mp-card').forEach((card,i)=>{
  const row=(data||[])[i],actions=card.querySelector('.mp-card-actions');if(!row||!actions)return;
  const remove=document.createElement('button');remove.type='button';remove.className='mp-button';remove.textContent='Remove from Favorites';
  remove.addEventListener('click',async()=>{const {error}=await client().from('marketplace_favorites').delete().eq('student_id',p.id).eq('teacher_profile_id',row.marketplace_teacher_profiles.id);if(error)alert(error.message);else card.remove();});
  actions.append(remove);
 });
}

async function initAdmin(){
 const p=await identity(['admin']);
 const [apps,teachers,bookings,settings,payments,commissions,payouts,reviews,reports]=await Promise.all([
  client().from('marketplace_applications').select('*').order('created_at',{ascending:false}).limit(100),
  client().from('marketplace_teacher_profiles').select('*').order('created_at',{ascending:false}).limit(200),
  client().from('marketplace_bookings').select('id,status,price,currency,subject_name,starts_at,student_display_name,teacher_display_name').order('starts_at',{ascending:false}).limit(1000),
  client().from('marketplace_settings').select('*').eq('id',1).single(),
  client().from('marketplace_payments').select('amount,currency,status').limit(1000),
  client().from('marketplace_commissions').select('commission_amount,currency,status').limit(1000),
  client().from('marketplace_payouts').select('amount,currency,status').limit(1000),
  client().from('marketplace_reviews').select('id,overall_rating,feedback,moderation_status,created_at,teacher_profile_id').order('created_at',{ascending:false}).limit(200),
  client().from('marketplace_reports').select('id,reason,status,created_at,teacher_profile_id,review_id').order('created_at',{ascending:false}).limit(200)
 ]);for(const r of [apps,teachers,bookings,settings,payments,commissions,payouts,reviews,reports])if(r.error)throw r.error;
 const paidTotal=moneyTotals(payments.data,'amount',['paid']),commissionTotal=moneyTotals(commissions.data,'commission_amount',['earned']),payoutDue=moneyTotals(payouts.data,'amount',['pending','processing']);
 $('mp-admin-metrics').innerHTML='<article class="mp-metric"><strong>'+teachers.data.length+'</strong><span>Teacher profiles</span></article><article class="mp-metric"><strong>'+teachers.data.filter(t=>t.is_verified).length+'</strong><span>Verified teachers</span></article><article class="mp-metric"><strong>'+apps.data.filter(a=>['pending','under_review'].includes(a.status)).length+'</strong><span>Pending applications</span></article><article class="mp-metric"><strong>'+bookings.data.length+'</strong><span>Bookings</span></article><article class="mp-metric"><strong>'+bookings.data.filter(b=>b.status==='completed').length+'</strong><span>Completed lessons</span></article><article class="mp-metric"><strong>'+paidTotal+'</strong><span>Paid turnover</span></article><article class="mp-metric"><strong>'+commissionTotal+'</strong><span>Earned commission</span></article><article class="mp-metric"><strong>'+payoutDue+'</strong><span>Pending payouts</span></article>';
 $('mp-admin-commission').value=Number(settings.data.commission_rate)*100;
 $('mp-admin-cancellation').value=settings.data.cancellation_notice_hours;
 $('mp-admin-min-notice').value=settings.data.minimum_booking_notice_minutes;
 $('mp-admin-max-advance').value=settings.data.maximum_advance_days;
 $('mp-admin-min-price').value=settings.data.minimum_price;$('mp-admin-max-price').value=settings.data.maximum_price;$('mp-admin-currencies').value=(settings.data.supported_currencies||[]).join(', ');
 $('mp-admin-enabled').checked=settings.data.enabled;
 $('mp-admin-applications').innerHTML=apps.data.map(a=>'<tr><td>'+esc(a.full_name)+'</td><td>'+esc(a.country||'')+'</td><td>'+esc(a.subjects.join(', '))+'</td><td>'+esc(a.status)+'</td><td>'+dateTime(a.created_at)+'</td><td>'+(a.certificate_paths?.length||0)+' file(s) <button class="mp-button" data-docs="'+a.id+'">View</button></td><td><button class="mp-button" data-app="'+a.id+'" data-decision="under_review">Review</button> <button class="mp-button primary" data-app="'+a.id+'" data-decision="approved">Approve</button> <button class="mp-button" data-app="'+a.id+'" data-decision="rejected">Reject</button></td></tr>').join('')||'<tr><td colspan="7">No applications.</td></tr>';
 $('mp-admin-teachers').innerHTML=teachers.data.map(t=>'<tr><td>'+esc(t.full_name)+'</td><td>'+esc(t.country||'')+'</td><td>'+esc(t.status)+'</td><td>'+(t.is_verified?'Yes':'No')+'</td><td>'+(t.is_published?'Published':'Hidden')+'</td><td><button class="mp-button" data-teacher="'+t.id+'" data-status="approved">Approve</button> <button class="mp-button" data-teacher="'+t.id+'" data-status="suspended">Suspend</button> <button class="mp-button" data-teacher="'+t.id+'" data-verify="'+(!t.is_verified)+'">'+(t.is_verified?'Unverify':'Verify')+'</button> <button class="mp-button" data-teacher="'+t.id+'" data-feature="'+(!t.is_featured)+'">'+(t.is_featured?'Unfeature':'Feature')+'</button></td></tr>').join('')||'<tr><td colspan="6">No teacher profiles.</td></tr>';
 $('mp-admin-bookings').innerHTML=bookings.data.slice(0,100).map(b=>'<tr><td>'+b.id.slice(0,8)+'</td><td>'+esc(b.teacher_display_name||'Teacher')+' / '+esc(b.student_display_name||'Student')+'</td><td>'+esc(b.subject_name)+'</td><td>'+dateTime(b.starts_at)+'</td><td>'+esc(b.status)+'</td><td>'+money(b.price,b.currency)+'</td></tr>').join('');
 $('mp-admin-reviews').innerHTML=reviews.data.map(r=>'<tr><td>'+r.id.slice(0,8)+'</td><td>★ '+r.overall_rating+'/5</td><td>'+esc(r.feedback)+'</td><td>'+esc(r.moderation_status)+'</td><td><button class="mp-button" data-moderate-review="'+r.id+'" data-review-status="hidden">Hide</button> <button class="mp-button" data-moderate-review="'+r.id+'" data-review-status="published">Publish</button></td></tr>').join('')||'<tr><td colspan="5">No reviews.</td></tr>';
 $('mp-admin-reports').innerHTML=reports.data.map(r=>'<tr><td>'+r.id.slice(0,8)+'</td><td>'+esc(r.reason)+'</td><td>'+esc(r.status)+'</td><td><button class="mp-button" data-report="'+r.id+'" data-report-status="investigating">Investigate</button> <button class="mp-button" data-report="'+r.id+'" data-report-status="resolved">Resolve</button> <button class="mp-button" data-report="'+r.id+'" data-report-status="dismissed">Dismiss</button></td></tr>').join('')||'<tr><td colspan="4">No reports.</td></tr>';
 document.querySelectorAll('[data-docs]').forEach(b=>b.addEventListener('click',async()=>{
  const app=apps.data.find(x=>x.id===b.dataset.docs);const host=$('mp-admin-document-links');host.innerHTML='<p class="mp-muted">Preparing secure document links…</p>';
  $('mp-admin-documents').hidden=false;const links=[];
  for(const path of app?.certificate_paths||[]){const {data,error}=await client().storage.from('marketplace-certificates').createSignedUrl(path,300);if(error){links.push('<p class="mp-status error">'+esc(error.message)+'</p>');continue;}links.push('<div class="mp-list-item"><a class="mp-button" href="'+esc(data.signedUrl)+'" target="_blank" rel="noopener">Open certificate</a><p class="mp-small">'+esc(path.split('/').pop())+' · link expires in 5 minutes</p></div>');}
  host.innerHTML=links.join('')||'<p class="mp-muted">No supporting documents were uploaded.</p>';
 }));
 document.querySelectorAll('[data-app]').forEach(b=>b.addEventListener('click',async()=>{const note=prompt('Administrator note (optional):','')||'';const {error}=await client().rpc('marketplace_admin_review_application',{p_application_id:b.dataset.app,p_decision:b.dataset.decision,p_admin_note:note});if(error)alert(error.message);else location.reload();}));
 document.querySelectorAll('[data-moderate-review]').forEach(b=>b.addEventListener('click',async()=>{const {error}=await client().rpc('marketplace_admin_moderate_review',{p_review_id:b.dataset.moderateReview,p_status:b.dataset.reviewStatus});if(error)alert(error.message);else location.reload();}));
 document.querySelectorAll('[data-report]').forEach(b=>b.addEventListener('click',async()=>{const note=prompt('Administrator resolution note (optional):','')||'';const {error}=await client().rpc('marketplace_admin_review_report',{p_report_id:b.dataset.report,p_status:b.dataset.reportStatus,p_note:note});if(error)alert(error.message);else location.reload();}));
 document.querySelectorAll('[data-teacher]').forEach(b=>b.addEventListener('click',async()=>{const {error}=await client().rpc('marketplace_admin_set_teacher_status',{p_teacher_profile_id:b.dataset.teacher,p_status:b.dataset.status||'approved',p_verified:b.dataset.verify===undefined?null:b.dataset.verify==='true',p_featured:b.dataset.feature===undefined?null:b.dataset.feature==='true'});if(error)alert(error.message);else location.reload();}));
 $('mp-admin-settings').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client().from('marketplace_settings').update({commission_rate:Number($('mp-admin-commission').value)/100,cancellation_notice_hours:Number($('mp-admin-cancellation').value),minimum_booking_notice_minutes:Number($('mp-admin-min-notice').value),maximum_advance_days:Number($('mp-admin-max-advance').value),minimum_price:Number($('mp-admin-min-price').value),maximum_price:Number($('mp-admin-max-price').value),supported_currencies:$('mp-admin-currencies').value.split(',').map(x=>x.trim().toUpperCase()).filter(Boolean),enabled:$('mp-admin-enabled').checked,updated_by:p.id}).eq('id',1);if(error)msg('mp-admin-status',error.message,true);else msg('mp-admin-status','Marketplace settings saved.');});
}
async function init(){
 headerLinks();
 loadNotifications().catch(e=>console.warn('Marketplace notifications unavailable:',e.message));
 const page=document.body.dataset.marketplacePage;
 try{
  if(page==='directory')await initDirectory();
  else if(page==='profile')await initPublicProfile();
  else if(page==='application')await initApplication();
  else if(page==='teacher')await initTeacherDashboard();
  else if(page==='bookings')await initBookings();
  else if(page==='favorites')await initFavorites();
  else if(page==='admin')await initAdmin();
 }catch(e){console.error(e);const target=$('mp-global-status')||$('mp-directory-status')||$('application-status')||$('mp-teacher-profile-status')||$('mp-admin-status');if(target)msg(target,e.message,true);}
}
document.addEventListener('DOMContentLoaded',init);
})();