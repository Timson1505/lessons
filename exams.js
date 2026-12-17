(() => {
const URL='https://dtgspwsxwslntlayqcbe.supabase.co',KEY='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);let user=null,profile=null,exams=[],selectedExam=null,answers={grammar:{},reading:{}},speakingBlob=null,mediaRecorder=null,mediaStream=null,recordingChunks=[];
const EN_LEVELS=['Beginner-1','Beginner-2','Beginner-3','Elementary-1','Elementary-2','Elementary-3','Intermediate','Upper-Intermediate','Advanced'];
const FR_LEVELS=['French-A1','French-A2','French-B1','French-B2','French-C1','French-C2'];
function show(id){['auth-panel','catalog-panel','test-panel','result-panel'].forEach(x=>$(x).classList.toggle('hidden',x!==id));}
function msg(id,t){$(id).textContent=t||'';}
function safe(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function isFrench(){return $('language').value==='French';}
function setupLevels(){const lang=$('language').value,levels=lang==='French'?FR_LEVELS:EN_LEVELS;$('level').replaceChildren(...levels.map(v=>new Option(lang==='French'?v.replace('French-',''):v,v)));$('level').value=levels[0];$('selection-heading').textContent=isFrench()?'Choisissez votre examen':'Choose your examination';$('level-description').textContent=isFrench()?'Trois versions de difficulté équivalente : grammaire, compréhension écrite, expression écrite et expression orale.':'Three equivalent versions covering Grammar, Reading, Writing and Speaking.';}
async function init(){
 const {data:{session}}=await db.auth.getSession();user=session?.user||null;
 if(!user){show('auth-panel');$('logout').classList.add('hidden');return;}
 const {data:p,error}=await db.from('profiles').select('id,name,role').eq('id',user.id).maybeSingle();
 if(error||!p){show('auth-panel');msg('catalog-status','Your account profile could not be loaded.');return;}
 profile=p;$('user-label').textContent=p.name||user.email;$('logout').classList.remove('hidden');
 $('catalog-panel').classList.remove('hidden');show('catalog-panel');setupLevels();await loadCatalog();
 if(p.role==='student'){ $('history-panel').classList.remove('hidden');await loadHistory(); }
 if(['teacher','admin'].includes(p.role)){ $('teacher-panel').classList.remove('hidden');await loadSubmissions(); }
 if(p.role==='admin'){ $('admin-panel').classList.remove('hidden');await loadAdminExams(); }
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
 const box=safe('div',undefined,'test-section');
 box.append(safe('h3',isFrench()?(section==='writing'?'Choisissez UN sujet d’expression écrite':'Choisissez UN sujet d’expression orale'):(section==='writing'?'Choose ONE writing theme':'Choose ONE speaking theme')));
 const group=safe('div',undefined,'theme-options');
 (themes||[]).forEach((t,i)=>{
  const card=safe('article',undefined,'theme-choice'),label=safe('label'),radio=document.createElement('input');
  radio.type='radio';radio.name=section+'-choice';radio.value=String(i+1);
  label.append(radio,safe('span',(i+1)+'. '+t.title));card.append(label,safe('p',t.instructions||''));
  if(t.wordCount)card.append(safe('small',(isFrench()?'Longueur recommandée : ':'Recommended length: ')+t.wordCount));
  if(t.duration)card.append(safe('small',(isFrench()?'Durée conseillée : ':'Speaking time: ')+t.duration));
  if(Array.isArray(t.questions)){const prompts=safe('ul');t.questions.forEach(q=>prompts.append(safe('li',q)));card.append(prompts);}
  if(Array.isArray(t.vocabulary))card.append(safe('small',(isFrench()?'Vocabulaire attendu : ':'Suggested vocabulary: ')+t.vocabulary.join(', ')));
  group.append(card);
 });
 const textarea=document.createElement('textarea');textarea.className='response-box';textarea.id=section+'-response';
 textarea.placeholder=isFrench()?(section==='writing'?'Rédigez votre réponse ici…':'Vous pouvez ajouter une transcription ou des notes…'):(section==='writing'?'Write your response here…':'Add a transcript or speaking notes here…');
 box.append(group,textarea);
 if(section==='speaking'){
  const recorder=safe('div',undefined,'recording-controls'),button=safe('button',isFrench()?'Commencer l’enregistrement':'Start audio recording','button button-light');
  button.type='button';button.id='record-speaking';
  const status=safe('p',isFrench()?'Vous pouvez enregistrer votre réponse orale.':'You can record your spoken response.','status');status.id='recording-status';
  button.addEventListener('click',async()=>{
   if(mediaRecorder&&mediaRecorder.state==='recording'){mediaRecorder.stop();button.textContent=isFrench()?'Préparation de l’audio…':'Preparing audio…';button.disabled=true;return;}
   try{
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error(isFrench()?'L’enregistrement audio n’est pas pris en charge par ce navigateur.':'Audio recording is not supported by this browser.');
    mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});recordingChunks=[];
    mediaRecorder=new MediaRecorder(mediaStream);mediaRecorder.ondataavailable=e=>{if(e.data?.size)recordingChunks.push(e.data);};
    mediaRecorder.onstop=()=>{speakingBlob=new Blob(recordingChunks,{type:mediaRecorder.mimeType||'audio/webm'});mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null;button.disabled=false;button.textContent=isFrench()?'Enregistrer à nouveau':'Record again';status.textContent=(isFrench()?'Enregistrement prêt : ':'Recording ready: ')+Math.round(speakingBlob.size/1024)+' KB.';};
    mediaRecorder.start();button.textContent=isFrench()?'Arrêter l’enregistrement':'Stop recording';status.textContent=isFrench()?'Enregistrement en cours…':'Recording in progress…';
   }catch(e){status.textContent=e.message;button.disabled=false;}
  });
  recorder.append(button,status);box.append(recorder);
 }
 host.append(box);
}
async function startExam(exam){
 selectedExam=exam;answers={grammar:{},reading:{}};speakingBlob=null;mediaRecorder=null;mediaStream=null;recordingChunks=[];
 $('test-meta').textContent=exam.language+' · '+exam.level+' · VERSION '+exam.version;$('test-title').textContent=exam.title;
 const host=$('test-content');host.replaceChildren();
 const grammar=safe('section',undefined,'test-section');grammar.append(safe('h3',isFrench()?'Grammaire · 20 questions':'Grammar · 20 questions'));
 exam.content.grammar.forEach((q,i)=>addQuestion(grammar,'grammar',q,i));host.append(grammar);
 const reading=safe('section',undefined,'test-section');reading.append(safe('h3',isFrench()?'Compréhension écrite · 10 questions':'Reading · 10 questions'),safe('h4',exam.content.reading.title||(isFrench()?'Compréhension écrite':'Reading comprehension')),safe('div',exam.content.reading.passage,'reading-passage'));
 exam.content.reading.questions.forEach((q,i)=>addQuestion(reading,'reading',q,i));host.append(reading);
 addThemeChoices(host,'writing',exam.content.writingThemes);addThemeChoices(host,'speaking',exam.content.speakingThemes);
 $('submit-test').disabled=false;msg('test-message',isFrench()?'Répondez aux questions et choisissez un sujet pour chaque compétence de production.':'Complete the objective questions and choose one theme in each productive skill.');show('test-panel');updateProgress();
}
function updateProgress(){let total=0,answered=0;['grammar','reading'].forEach(s=>{const qs=s==='grammar'?selectedExam?.content.grammar:selectedExam?.content.reading.questions;total+=(qs||[]).length;(qs||[]).forEach(q=>{if(answers[s][q.id]!==undefined)answered++;});});$('progress-label').textContent=isFrench()?answered+' / '+total+' questions objectives répondues':answered+' / '+total+' objective questions answered';$('progress-fill').style.width=(total?answered/total*100:0)+'%';}
function choice(section){return Number(document.querySelector('input[name="'+section+'-choice"]:checked')?.value||0);}
async function submit(){
 const writing=choice('writing'),speaking=choice('speaking'),wr=$('writing-response').value.trim(),sp=$('speaking-response').value.trim();
 const missingGrammar=selectedExam.content.grammar.some(q=>answers.grammar[q.id]===undefined),missingReading=selectedExam.content.reading.questions.some(q=>answers.reading[q.id]===undefined);if(missingGrammar||missingReading){msg('test-message',isFrench()?'Répondez à toutes les questions de grammaire et de compréhension.':'Answer all Grammar and Reading questions before submitting.');return;}
 if(!writing||!speaking){msg('test-message',isFrench()?'Choisissez un sujet d’expression écrite et un sujet d’expression orale.':'Choose one writing theme and one speaking theme.');return;}
 if(wr.length<20||(sp.length<10&&!speakingBlob)){msg('test-message',isFrench()?'Rédigez votre texte et enregistrez votre réponse orale ou ajoutez une transcription.':'Complete the writing response and record your speaking response or add a transcript.');return;}
 if(!confirm(isFrench()?'Soumettre cet examen ? Vous ne pourrez plus modifier vos réponses.':'Submit this examination? You will not be able to change your answers.'))return;
 $('submit-test').disabled=true;msg('test-message',isFrench()?'Envoi et calcul des résultats objectifs…':'Submitting and calculating objective scores…');
 let audioPath=null;if(speakingBlob){const ext=speakingBlob.type.includes('mp4')?'mp4':speakingBlob.type.includes('ogg')?'ogg':'webm';audioPath=user.id+'/'+(crypto.randomUUID?crypto.randomUUID():Date.now())+'.'+ext;const upload=await db.storage.from('language-exam-audio').upload(audioPath,speakingBlob,{contentType:speakingBlob.type||'audio/webm',upsert:false});if(upload.error){$('submit-test').disabled=false;msg('test-message',(isFrench()?'Échec du téléversement audio : ':'Audio upload failed: ')+upload.error.message);return;}}
 const {data,error}=await db.rpc('submit_language_exam',{p_exam_id:selectedExam.id,p_answers:answers,p_writing_choice:writing,p_writing_response:wr,p_speaking_choice:speaking,p_speaking_response:sp,p_audio_path:audioPath});
 $('submit-test').disabled=false;
 if(error){if(audioPath)await db.storage.from('language-exam-audio').remove([audioPath]);msg('test-message',(isFrench()?'Échec de l’envoi : ':'Submission failed: ')+error.message);return;}
 $('result-summary').replaceChildren();
 const metrics=safe('div',undefined,'result-metrics');
 [[isFrench()?'Grammaire':'Grammar',data.grammar_score+'/20'],[isFrench()?'Compréhension':'Reading',data.reading_score+'/20'],[isFrench()?'Écriture':'Writing',isFrench()?'En attente /30':'Pending /30'],[isFrench()?'Expression orale':'Speaking',isFrench()?'En attente /30':'Pending /30']].forEach(([label,value])=>{const card=safe('div',undefined,'result-metric');card.append(safe('span',label),safe('strong',String(value)));metrics.append(card);});
 $('result-summary').append(metrics);$('result-panel').querySelector('h2').textContent=isFrench()?'Vos résultats objectifs':'Your objective results';$('result-panel').querySelector('p:not(.eyebrow)').textContent=isFrench()?'Les sections d’expression écrite et orale seront évaluées par votre professeur.':'Writing and Speaking remain pending until your teacher reviews them.';show('result-panel');
}
async function loadHistory(){
 const {data,error}=await db.from('language_exam_attempts')
  .select('id,version,grammar_score,reading_score,writing_score,speaking_score,status,submitted_at,language_exams(title,language,level),language_exam_assessments(writing_feedback,speaking_feedback)')
  .eq('student_id',user.id).order('submitted_at',{ascending:false}).limit(100);
 const host=$('exam-history-list');host.replaceChildren();
 if(error){host.append(safe('p','Could not load examination history: '+error.message));return;}
 if(!data?.length){host.append(safe('p',isFrench()?'Aucun examen soumis pour le moment.':'No examinations submitted yet.'));return;}
 data.forEach(a=>{
  const item=safe('article',undefined,'history-item'),exam=a.language_exams||{};
  const date=new Date(a.submitted_at).toLocaleDateString();
  item.append(safe('strong',(exam.title||('Version '+a.version))+' · '+date));
  const objective=Number(a.grammar_score||0)+Number(a.reading_score||0);
  const total=a.status==='assessed'?objective+Number(a.writing_score||0)+Number(a.speaking_score||0):objective;
  item.append(safe('p',isFrench()?'Grammaire : '+a.grammar_score+'/20 · Compréhension : '+a.reading_score+'/20':'Grammar: '+a.grammar_score+'/20 · Reading: '+a.reading_score+'/20'));
  item.append(safe('p',a.status==='assessed'?(isFrench()?'Résultat final : ':'Final score: ')+total+'/100':(isFrench()?'Résultat provisoire : ':'Provisional score: ')+objective+'/40 · '+(isFrench()?'Écriture et oral en attente':'Writing and Speaking pending')));
  const assessment=Array.isArray(a.language_exam_assessments)?a.language_exam_assessments[0]:a.language_exam_assessments;
  if(assessment?.writing_feedback)item.append(safe('p',(isFrench()?'Retour sur l’écriture : ':'Writing feedback: ')+assessment.writing_feedback));
  if(assessment?.speaking_feedback)item.append(safe('p',(isFrench()?'Retour sur l’oral : ':'Speaking feedback: ')+assessment.speaking_feedback));
  host.append(item);
 });
}
async function loadSubmissions(){
 const {data,error}=await db.from('language_exam_attempts').select('id,student_id,exam_id,version,grammar_score,reading_score,writing_response,speaking_response,writing_choice,speaking_choice,audio_path,submitted_at,status,language_exams(title,language,level,content)').in('status',['awaiting_assessment','assessed']).order('submitted_at',{ascending:false}).limit(100);
 const host=$('submission-list');host.replaceChildren();if(error){host.append(safe('p','Could not load submissions: '+error.message));return;}
 if(!data?.length){host.append(safe('p','No examination submissions yet.'));return;}
 for(const a of data){
  const card=safe('article',undefined,'submission-card');card.append(safe('h3',(a.language_exams?.title||('Version '+a.version))+' · '+new Date(a.submitted_at).toLocaleString()),safe('p','Objective score: '+a.grammar_score+'/20 Grammar · '+a.reading_score+'/20 Reading'));
  const writingTopic=a.language_exams?.content?.writingThemes?.[a.writing_choice-1]?.title,speakingTopic=a.language_exams?.content?.speakingThemes?.[a.speaking_choice-1]?.title;if(writingTopic)card.append(safe('p','Writing theme: '+writingTopic));if(speakingTopic)card.append(safe('p','Speaking theme: '+speakingTopic));
  card.append(safe('p','Writing response: '+a.writing_response),safe('p','Speaking transcript: '+(a.speaking_response||'Audio recording submitted.')));if(a.audio_path){const signed=await db.storage.from('language-exam-audio').createSignedUrl(a.audio_path,3600);if(!signed.error){const audio=document.createElement('audio');audio.controls=true;audio.src=signed.data.signedUrl;card.append(safe('p','Speaking recording'),audio);}}
  const ws=document.createElement('input');ws.type='number';ws.min=0;ws.max=30;ws.placeholder='Writing score / 30';const ss=document.createElement('input');ss.type='number';ss.min=0;ss.max=30;ss.placeholder='Speaking score / 30';
  const wf=document.createElement('textarea');wf.placeholder='Writing feedback';const sf=document.createElement('textarea');sf.placeholder='Speaking feedback';
  const save=safe('button','Save assessment','button button-primary');save.addEventListener('click',async()=>{const {error:e}=await db.rpc('teacher_assess_language_exam',{p_attempt_id:a.id,p_writing_score:Number(ws.value),p_speaking_score:Number(ss.value),p_writing_feedback:wf.value,p_speaking_feedback:sf.value,p_rubric:{}});msg('catalog-status',e?'Assessment failed: '+e.message:'Assessment saved.');if(!e)await loadSubmissions();});
  card.append(ws,ss,wf,sf,save);host.append(card);
 }
}
async function loadAdminExams(){
 const host=$('admin-exam-list');host.replaceChildren();
 const {data,error}=await db.rpc('admin_list_language_exams');
 if(error){host.append(safe('p','Could not load exam inventory: '+error.message));return;}
 if(!data?.length){host.append(safe('p','No examination versions have been imported yet.'));return;}
 data.forEach(exam=>{
  const row=safe('article',undefined,'admin-exam-row'),meta=safe('div');
  meta.append(safe('strong',exam.language+' · '+exam.level+' · Version '+exam.version));
  meta.append(safe('small',exam.title+' · '+exam.grammar_count+'/20 grammar · '+exam.reading_count+'/10 reading · '+exam.writing_count+'/5 writing · '+exam.speaking_count+'/5 speaking'));
  meta.append(safe('span',exam.status,'exam-status'));
  const actions=safe('div',undefined,'admin-exam-actions'),edit=safe('button','Edit content','button button-light'),toggle=safe('button',exam.status==='published'?'Unpublish':'Publish','button button-primary');
  edit.type='button';toggle.type='button';
  edit.addEventListener('click',async()=>{
   const {data:full,error:e}=await db.rpc('admin_get_language_exam_editor',{p_exam_id:exam.id});
   if(e){msg('admin-status','Could not open exam: '+e.message);return;}
   $('admin-language').value=full.language;$('admin-level').value=full.level;$('admin-version').value=full.version;$('admin-title').value=full.title;
   $('admin-content').value=JSON.stringify(full.content,null,2);$('admin-keys').value=JSON.stringify(full.keys,null,2);$('admin-publish').checked=full.status==='published';
   $('admin-status').textContent='Loaded '+full.title+' for editing.';$('admin-content').focus();
  });
  toggle.addEventListener('click',async()=>{
   const next=exam.status==='published'?'draft':'published';
   const {error:e}=await db.rpc('admin_set_language_exam_status',{p_exam_id:exam.id,p_status:next});
   if(e){msg('admin-status','Status update failed: '+e.message);return;}
   msg('admin-status','Examination status changed to '+next+'.');await loadAdminExams();await loadCatalog();
  });
  actions.append(edit,toggle);row.append(meta,actions);host.append(row);
 });
}
async function saveExam(){
 if(profile?.role!=='admin'){msg('admin-status','Administrator access required.');return;}
 try{
  const content=JSON.parse($('admin-content').value),keys=JSON.parse($('admin-keys').value);
  const {data,error}=await db.rpc('admin_upsert_language_exam',{p_language:$('admin-language').value,p_level:$('admin-level').value.trim(),p_version:$('admin-version').value,p_title:$('admin-title').value.trim(),p_content:content,p_keys:keys,p_publish:$('admin-publish').checked});
  msg('admin-status',error?'Save failed: '+error.message:'Saved examination '+data+'.');if(!error){await loadCatalog();await loadAdminExams();}
 }catch(e){msg('admin-status','Invalid JSON: '+e.message);}
}
$('language').addEventListener('change',()=>{setupLevels();loadCatalog();});$('level').addEventListener('change',loadCatalog);
$('back-to-versions').addEventListener('click',()=>{if(confirm('Leave this examination? Unsaved answers will be lost.'))show('catalog-panel');});
$('submit-test').addEventListener('click',submit);$('result-back').addEventListener('click',()=>{show('catalog-panel');loadCatalog();if(profile?.role==='student')loadHistory();});
$('refresh-submissions').addEventListener('click',loadSubmissions);$('refresh-exams').addEventListener('click',loadAdminExams);$('save-exam').addEventListener('click',saveExam);
$('logout').addEventListener('click',async()=>{await db.auth.signOut();location.href='account.html#signin';});
init();
})();