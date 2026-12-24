(()=>{'use strict';
const params=new URLSearchParams(location.search),level=(params.get('level')||'A1').toUpperCase(),number=Number(params.get('lesson')||1),root=document.getElementById('lesson-root');
const url='https://dtgspwsxwslntlayqcbe.supabase.co',key='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function status(title,detail,login){root.innerHTML='<section class="lesson-section"><h2>'+esc(title)+'</h2><p>'+esc(detail)+'</p>'+(login?'<a class="lesson-check-button" href="../../account.html#signin">Se connecter</a>':'')+'</section>';}
async function init(){
 if(!root)return;
 if(!/^(A1|A2|B1|B2|C1|C2)$/.test(level)||!Number.isInteger(number)||number<0||number>29){status('Leçon introuvable','Vérifiez le niveau et le numéro de la leçon.');return;}
 if(!window.supabase?.createClient){status('Service indisponible','Impossible de charger le service de cours. Actualisez la page.');return;}
 const db=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const result=await db.auth.getSession(),session=result.data?.session;
 if(result.error)throw result.error;
 if(!session?.user){status('Connexion requise','Connectez-vous pour accéder aux leçons autorisées dans votre compte.',true);return;}
 const path=number===0?'French-'+level+'/examen-final/index.html':'French-'+level+'/lesson-'+number+'/index.html';
 const response=await db.rpc('get_lesson_content',{p_lesson_path:path});
 if(response.error||!Array.isArray(response.data)||!response.data.length||!response.data[0].body_html){status('Accès non autorisé','Ce niveau n’est pas encore attribué à votre compte. Demandez à votre enseignant ou à l’administrateur de vous donner accès à French-'+level+'.');return;}
 root.innerHTML=response.data[0].body_html;
 document.title=(response.data[0].title||'Cours de français')+' | Timson’s';
 root.querySelectorAll('textarea').forEach((x,i)=>{x.id=x.id||'reponse-'+i;x.addEventListener('input',()=>x.classList.toggle('has-value',!!x.value.trim()));});
 root.querySelectorAll('.lesson-section').forEach(section=>{
  const fields=[...section.querySelectorAll('textarea')];if(!fields.length)return;
  const btn=document.createElement('button');btn.type='button';btn.className='lesson-check-button';btn.textContent='Vérifier les réponses';
  const feedback=document.createElement('p');feedback.className='lesson-feedback';feedback.setAttribute('aria-live','polite');
  btn.addEventListener('click',()=>{const done=fields.filter(x=>x.value.trim()).length;feedback.textContent=done===fields.length?'Toutes les réponses sont saisies. Relisez-les avant de les remettre à votre professeur.':done+' réponse(s) sur '+fields.length+' sont complétées.';feedback.classList.toggle('is-complete',done===fields.length);});
  section.append(btn,feedback);
 });
 const complete=document.createElement('button');complete.type='button';complete.className='lesson-check-button';complete.textContent='Marquer la leçon comme terminée';
 const feedback=document.createElement('p');feedback.className='lesson-feedback';feedback.setAttribute('aria-live','polite');
 const progressTable='student_lesson_progress',levelSlug='French-'+level;
 const {data:existingProgress,error:progressReadError}=await db.from(progressTable).select('completed_at').eq('student_id',session.user.id).eq('lesson_path',path).maybeSingle();
 if(progressReadError){console.warn('Progression non chargée:',progressReadError.message);}
 if(existingProgress){complete.disabled=true;complete.textContent='Leçon terminée ✓';feedback.textContent='Progression enregistrée dans votre compte le '+new Date(existingProgress.completed_at).toLocaleDateString('fr-FR')+'.';feedback.classList.add('is-complete');}
 complete.addEventListener('click',async()=>{
  complete.disabled=true;complete.textContent='Enregistrement…';feedback.textContent='';
  const now=new Date().toISOString();
  const {error}=await db.from(progressTable).upsert({student_id:session.user.id,level_slug:levelSlug,lesson_path:path,completed_at:now,updated_at:now},{onConflict:'student_id,lesson_path'});
  if(error){complete.disabled=false;complete.textContent='Réessayer';feedback.textContent='Impossible d’enregistrer la progression. Réessayez.';console.error('French lesson progress save failed:',error);return;}
  complete.textContent='Leçon terminée ✓';feedback.textContent='Votre progression est enregistrée dans votre compte et synchronisée avec votre tableau de bord.';feedback.classList.add('is-complete');
 });
 root.append(complete,feedback);
 const nav=document.createElement('div');nav.className='lesson-bottom-nav';nav.innerHTML='<a href="lesson.html?level='+level+'&lesson='+Math.max(1,number-1)+'">← Leçon précédente</a><a href="lesson.html?level='+level+'&lesson='+Math.min(29,number+1)+'">Leçon suivante →</a>';root.append(nav);
}
init().catch(err=>{console.error(err);status('Erreur de chargement','Une erreur technique empêche l’ouverture de cette leçon. Réessayez plus tard.');});
})();