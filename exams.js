(() => {
const URL='https://dtgspwsxwslntlayqcbe.supabase.co',KEY='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);let user=null,profile=null,exams=[],selectedExam=null,answers={grammar:{},reading:{}};
const EN_LEVELS=['Beginner-1','Beginner-2','Beginner-3','Elementary-1','Elementary-2','Elementary-3','Intermediate','Upper-Intermediate','Advanced'];
const FR_LEVELS=['French-A1','French-A2','French-B1','French-B2','French-C1','French-C2'];
function show(id){['auth-panel','catalog-panel','test-panel','result-panel'].forEach(x=>$(x).classList.toggle('hidden',x!==id));}
function msg(id,t){$(id).textContent=t||'';}
function safe(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function isFrench(){return $('language').value==='French';}\nfunction setupLevels(){const lang=$('language').value,levels=lang==='French'?FR_LEVELS:EN_LEVELS;$('level').replaceChildren(...levels.map(v=>new Option(lang==='French'?v.replace('French-',''):v,v)));$('level').value=levels[0];$('selection-heading').textContent=isFrench()?'Choisissez votre examen':'Choose your examination';$('level-description').textContent=isFrench()?'Trois versions de difficulté équivalente : grammaire, compréhension écrite, expression écrite et expression orale.':'Three equivalent versions covering Grammar, Reading, Writing and Speaking.';}
async function init(){
 const {data:{session}}=await db.auth.getSession();user=session?.user||null;
 if(!user){show('auth-panel');$('logout').classList.add('hidden');return;}
 const {data:p,error}=await db.from('profiles').select('id,name,role').eq('id',user.id).maybeSingle();
 if(error||!p){show('auth-panel');msg('catalog-status','Your account profile could not be loaded.');return;}
 profile=p;$('user-label').textContent=p.name||user.email;$('logout').classList.remove('hidden');
 $('catalog-panel').classList.remove('hidden');show('catalog-panel');setupLevels();await loadCatalog();
 if(['teacher','admin'].includes(p.role)){ $('teacher-panel').classList.remove('hidden');await loadSubmissions(); }
 if(p.role==='admin')$('admin-panel').classList.remove('hidden');
}
async function loadCatalog(){
 msg('catalog-status','Loading available examinations…');
 const lang=$('language').value,level=$('level').value;
 const {data,error}=await db.from('language_exams').select('id,language,level,version,title,content').eq('language',lang).eq('level',level).eq('status','published').order('version');
 if(error){msg('catalog-status','Could not load exams: '+error.message);return;}
 exams=data||[];const host=$('version-list');host.replaceChildren();
 ['A','B','C'].forEach(version=>{
  const exam=exams.find(x=>x.version===version),card=safe('article',undefined,'version-card');
  card.append(safe('p',isFrench()?'VERSION DE L’EXAMEN':'EXAMINATION VERSION','eyebrow'),safe('h3','Version '+version),safe('p',exam?(isFrench()?'20 questions de grammaire · 10 questions de compréhension · 5 sujets d’écriture · 5 sujets d’expression orale':'20 Grammar · 10 Reading · 5 Writing themes · 5 Speaking themes'):(isFrench()?'Cette version n’est pas encore publiée.':'This version has not been published yet.')));
  const button=safe('button',exam?(isFrench()?'Commencer la version '+version:'Start Version '+version):(isFrench()?'Indisponible':'Unavailable'),'button '+(exam?'button-primary':'button-light'));button.type='button';button.disabled=!exam;
  button.addEventListener('click',()=>startExam(exam));card.append(button);host.append(card);
 });
 msg('catalog-status',isFrench()?(exams.length===3?'Les trois versions sont disponibles.':exams.length+' version(s) sur 3 sont publiées pour ce niveau.'):(exams.length===3?'All three versions are available.':exams.length+' of 3 versions are published for this level.'));
}
function addQuestion(host,section,q,index){
 const wrap=safe('article',undefined,'question');wrap.append(safe('p',(index+1)+'. '+q.prompt));
 const options=safe('div',undefined,'options');(q.options||[]).forEach((opt,i)=>{
  const label=safe('label',undefined,'option'),radio=document.createElement('input');radio.type='radio';radio.name=section+'-'+q.id;radio.value=String(i);radio.checked=String(answers[section][q.id]??'')===String(i);
  radio.addEventListener('change',()=>{answers[section][q.id]=i;updateProgress();});
  label.append(radio,safe('span',String(opt)));options.append(label);
 });wrap.append(options);host.append(wrap);
}
function addThemeChoices(host,section,themes){
 const box=safe('div',undefined,'test-section');box.append(safe('h3',isFrench()?(section==='writing'?'Choisissez UN sujet d’expression écrite':'Choisissez UN sujet d’expression orale'):(section==='writing'?'Choose ONE writing theme':'Choose ONE speaking theme')));
 const group=document.createElement('div');group.className='theme-options';
 (themes||[]).forEach((t,i)=>{const card=safe('article',undefined,'theme-choice'),label=safe('label'),radio=document.createElement('input');radio.type='radio';radio.name=section+'-choice';radio.value=String(i+1);label.append(radio,safe('span',(i+1)+'. '+t.title));card.append(label,safe('p',t.instructions||''));if(t.wordCount)card.append(safe('small','Recommended length: '+t.wordCount));if(t.duration)card.append(safe('small','Speaking time: '+t.duration));group.append(card);});
 const textarea=document.createElement('textarea');textarea.className='response-box';textarea.id=section+'-response';textarea.placeholder=isFrench()?(section==='writing'?'Rédigez votre réponse ici…':'Rédigez votre réponse orale ou une transcription ici…'):(section==='writing'?'Write your response here…':'Write a transcript or speaking notes here.');box.append(group,textarea);host.append(box);
}
async function startExam(exam){
 selectedExam=exam;answers={grammar:{},reading:{}};
 $('test-meta').textContent=exam.language+' · '+exam.level+' · VERSION '+exam.version;$('test-title').textContent=exam.title;
 const host=$('test-content');host.replaceChildren();
 const grammar=safe('section',undefined,'test-section');grammar.append(safe('h3',isFrench()?'Grammaire · 20 questions':'Grammar · 20 questions'));
 exam.content.grammar.forEach((q,i)=>addQuestion(grammar,'grammar',q,i));host.append(grammar);
 const reading=safe('section',undefined,'test-section');reading.append(safe('h3',isFrench()?'Compréhension écrite · 10 questions':'Reading · 10 questions'),safe('h4',exam.content.reading.title||(isFrench()?'Compréhension écrite':'Reading comprehension')),safe('div',exam.content.reading.passage,'reading-passage'));
 exam.content.reading.questions.forEach((q,i)=>addQuestion(reading,'reading',q,i));host.append(reading);
 addThemeChoices(host,'writing',exam.content.writingThemes);addThemeChoices(host,'speaking',exam.content.speakingThemes);
 $('submit-test').disabled=false;msg('test-message',isFrench()?'Répondez aux questions et choisissez un sujet pour chaque compétence de production.':'Complete the objective questions and choose one theme in each productive skill.');show('test-panel');updateProgress();
}
function updateProgress(){let total=0,answered=0;['grammar','reading'].forEach(s=>{const qs=s==='grammar'?selectedExam?.content.grammar:selectedExam?.content.reading.questions;total+=(qs||[]).length;(qs||[]).forEach(q=>{if(answers[s][q.id]!==undefined)answered++;});});$('progress-label').textContent=answered+' / '+total+' objective questions answered';$('progress-fill').style.width=(total?answered/total*100:0)+'%';}
function choice(section){return Number(document.querySelector('input[name="'+section+'-choice"]:checked')?.value||0);}
async function submit(){
 const writing=choice('writing'),speaking=choice('speaking'),wr=$('writing-response').value.trim(),sp=$('speaking-response').value.trim();
 if(!writing||!speaking){msg('test-message',isFrench()?'Choisissez un sujet d’expression écrite et un sujet d’expression orale.':'Choose one writing theme and one speaking theme.');return;}
 if(wr.length<20||sp.length<10){msg('test-message',isFrench()?'Veuillez compléter les deux réponses avant de soumettre l’examen.':'Please complete both responses before submitting.');return;}
 if(!confirm(isFrench()?'Soumettre cet examen ? Vous ne pourrez plus modifier vos réponses.':'Submit this examination? You will not be able to change your answers.'))return;
 $('submit-test').disabled=true;msg('test-message',isFrench()?'Envoi et calcul des résultats objectifs…':'Submitting and calculating objective scores…');
 const {data,error}=await db.rpc('submit_language_exam',{p_exam_id:selectedExam.id,p_answers:answers,p_writing_choice:writing,p_writing_response:wr,p_speaking_choice:speaking,p_speaking_response:sp,p_audio_path:null});
 $('submit-test').disabled=false;
 if(error){msg('test-message',(isFrench()?'Échec de l’envoi : ':'Submission failed: ')+error.message);return;}
 $('result-summary').replaceChildren();
 const metrics=safe('div',undefined,'result-metrics');
 [[isFrench()?'Grammaire':'Grammar',data.grammar_score+'/20'],[isFrench()?'Compréhension':'Reading',data.reading_score+'/20'],[isFrench()?'Écriture':'Writing',isFrench()?'En attente /30':'Pending /30'],[isFrench()?'Expression orale':'Speaking',isFrench()?'En attente /30':'Pending /30']].forEach(([label,value])=>{const card=safe('div',undefined,'result-metric');card.append(safe('span',label),safe('strong',String(value)));metrics.append(card);});
 $('result-summary').append(metrics);$('result-panel').querySelector('h2').textContent=isFrench()?'Vos résultats objectifs':'Your objective results';$('result-panel').querySelector('p:not(.eyebrow)').textContent=isFrench()?'Les sections d’expression écrite et orale seront évaluées par votre professeur.':'Writing and Speaking remain pending until your teacher reviews them.';show('result-panel');
}
async function loadSubmissions(){
 const {data,error}=await db.from('language_exam_attempts').select('id,student_id,exam_id,version,grammar_score,reading_score,writing_response,speaking_response,writing_choice,speaking_choice,submitted_at,status').in('status',['awaiting_assessment','assessed']).order('submitted_at',{ascending:false}).limit(100);
 const host=$('submission-list');host.replaceChildren();if(error){host.append(safe('p','Could not load submissions: '+error.message));return;}
 if(!data?.length){host.append(safe('p','No examination submissions yet.'));return;}
 for(const a of data){
  const card=safe('article',undefined,'submission-card');card.append(safe('h3','Version '+a.version+' · '+new Date(a.submitted_at).toLocaleString()),safe('p','Objective score: '+a.grammar_score+'/20 Grammar · '+a.reading_score+'/20 Reading'));
  card.append(safe('p','Writing response: '+a.writing_response),safe('p','Speaking response: '+a.speaking_response));
  const ws=document.createElement('input');ws.type='number';ws.min=0;ws.max=30;ws.placeholder='Writing score / 30';const ss=document.createElement('input');ss.type='number';ss.min=0;ss.max=30;ss.placeholder='Speaking score / 30';
  const wf=document.createElement('textarea');wf.placeholder='Writing feedback';const sf=document.createElement('textarea');sf.placeholder='Speaking feedback';
  const save=safe('button','Save assessment','button button-primary');save.addEventListener('click',async()=>{const {error:e}=await db.rpc('teacher_assess_language_exam',{p_attempt_id:a.id,p_writing_score:Number(ws.value),p_speaking_score:Number(ss.value),p_writing_feedback:wf.value,p_speaking_feedback:sf.value,p_rubric:{}});msg('catalog-status',e?'Assessment failed: '+e.message:'Assessment saved.');if(!e)await loadSubmissions();});
  card.append(ws,ss,wf,sf,save);host.append(card);
 }
}
async function saveExam(){
 if(profile?.role!=='admin'){msg('admin-status','Administrator access required.');return;}
 try{
  const content=JSON.parse($('admin-content').value),keys=JSON.parse($('admin-keys').value);
  const {data,error}=await db.rpc('admin_upsert_language_exam',{p_language:$('admin-language').value,p_level:$('admin-level').value.trim(),p_version:$('admin-version').value,p_title:$('admin-title').value.trim(),p_content:content,p_keys:keys,p_publish:$('admin-publish').checked});
  msg('admin-status',error?'Save failed: '+error.message:'Saved examination '+data+'.');if(!error)await loadCatalog();
 }catch(e){msg('admin-status','Invalid JSON: '+e.message);}
}
$('language').addEventListener('change',()=>{setupLevels();loadCatalog();});$('level').addEventListener('change',loadCatalog);
$('back-to-versions').addEventListener('click',()=>{if(confirm('Leave this examination? Unsaved answers will be lost.'))show('catalog-panel');});
$('submit-test').addEventListener('click',submit);$('result-back').addEventListener('click',()=>{show('catalog-panel');loadCatalog();});
$('refresh-submissions').addEventListener('click',loadSubmissions);$('save-exam').addEventListener('click',saveExam);
$('logout').addEventListener('click',async()=>{await db.auth.signOut();location.href='account.html#signin';});
init();
})();