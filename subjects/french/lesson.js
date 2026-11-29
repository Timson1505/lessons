(()=>{'use strict';
const p=new URLSearchParams(location.search),level=(p.get('level')||'A1').toUpperCase(),number=Number(p.get('lesson')||1),root=document.getElementById('lesson-root');
const course=window.FRENCH_COURSE||{},lessons=course[level]||[],tests=window.FRENCH_FINAL_TESTS||{};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={A1:'Débutant',A2:'Élémentaire',B1:'Intermédiaire',B2:'Intermédiaire supérieur',C1:'Avancé',C2:'Maîtrise'};
const section=(t,c,sub='')=>'<section class="lesson-section lesson-subsection"><h2>'+t+'</h2>'+(sub?'<p class="section-intro">'+sub+'</p>':'')+c+'</section>';
const table=(headers,rows,cls='grammar-table')=>'<div class="table-wrap"><table class="'+cls+'"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const fields=(prefix,items)=>'<div class="response-fields">'+items.map((x,i)=>'<label class="response-field"><span>'+String(i+1).padStart(2,'0')+' · '+esc(x)+'</span><textarea rows="2" data-answer="'+prefix+'" aria-label="Réponse '+(i+1)+'" placeholder="Écrivez votre réponse en français…"></textarea></label>').join('')+'</div>';
const action=(id,label)=>'<button class="lesson-check-button" type="button" data-check="'+id+'">'+label+'</button><p class="lesson-feedback" id="feedback-'+id+'" aria-live="polite"></p>';
const parse=(s)=>{const m=[...String(s||'').matchAll(/(?:^|\s)([a-h])\)\s*/gi)];if(!m.length)return [String(s||'')];return m.map((x,i)=>String(s).slice(x.index+x[0].length,i+1<m.length?m[i+1].index:String(s).length).trim().replace(/[.;\s]+$/,''));};
if(!root)return;
if(number===0){
 const t=tests[level];if(!t){root.textContent='Évaluation introuvable.';return;}
 root.innerHTML='<header class="lesson-hero"><span class="lesson-kicker">TIMSON’S FRANÇAIS · '+level+' · EXAMEN FINAL</span><h1>'+esc(t.title)+'</h1><p>Évaluez les compétences acquises pendant le niveau. Répondez à toutes les questions avant de remettre votre travail.</p><div class="lesson-meta"><span>Grammaire · 40 points</span><span>Compréhension écrite · 30 points</span><span>Expression écrite · 30 points</span></div></header>'+
 section('Grammaire · 40 points',fields('exam-grammar',t.grammar.map(x=>x.prompt))+action('exam-grammar','Vérifier les réponses'))+
 section('Compréhension écrite · 30 points','<div class="reading-text" lang="fr">'+esc(t.reading.passage).split('\n\n').map(x=>'<p>'+x+'</p>').join('')+'</div>'+fields('exam-reading',t.reading.questions)+action('exam-reading','Vérifier les réponses'))+
 section('Expression écrite · 30 points','<p>Choisissez un seul sujet et rédigez un texte développé, adapté au niveau '+level+'.</p><div class="writing-topics">'+t.writingTopics.map((x,i)=>'<label><input type="radio" name="exam-topic" value="'+i+'"> <strong>Sujet '+(i+1)+' :</strong> '+esc(x)+'</label>').join('')+'</div><textarea id="exam-writing" rows="12" placeholder="Rédigez votre texte ici…"></textarea><p class="exam-rubric"><strong>Critères :</strong> '+t.rubric.map(esc).join(' · ')+'</p>'+action('exam-writing','Vérifier la rédaction'))+
 section('Barème et résultats',table(['Partie','Points'],[['Grammaire','40'],['Compréhension écrite','30'],['Expression écrite','30'],['Total','100']])+'<p>La note finale est attribuée après correction des réponses et de la production écrite par l’enseignant.</p>');
}else{
 const l=lessons[number-1];if(!l){root.innerHTML='<p>Cette leçon est introuvable. <a href="index.html">Retour aux cours</a>.</p>';return;}
 const vocab=l.words.map(w=>['<strong>'+esc(w[0])+'</strong>','<small class="word-translation-ru">'+esc(w[2])+'</small>']);
 const pics=l.pictures.slice(0,6).map((x,i)=>'<article class="picture-card"><img class="picture-image" src="https://loremflickr.com/640/360/'+encodeURIComponent(x[1])+'" alt="'+esc(x[1])+'" loading="lazy" onerror="this.hidden=true"><span class="emoji" aria-hidden="true">'+esc(x[0])+'</span><strong>'+esc(x[1])+'</strong></article>').join('');
 const g=l.grammar,exA=parse(l.exercises[0]),exB=parse(l.exercises[1]);
 const exercise=(title,arr,id)=>'<div class="written-exercise"><h3>'+title+'</h3>'+fields(id,arr)+'</div>';
 const reading=esc(l.reading).split('\n\n').map(x=>'<p>'+x+'</p>').join('');
 root.innerHTML='<header class="lesson-hero"><span class="lesson-kicker">TIMSON’S FRANÇAIS · '+level+' · LEÇON '+String(number).padStart(2,'0')+' / 29</span><h1>'+esc(l.title)+'</h1><p>'+esc(l.objective)+'</p><div class="lesson-meta"><span>Niveau '+level+'</span><span>12 mots nouveaux</span><span>6 images</span><span>2 exercices écrits</span></div></header>'+
 section('Mise en route','<ol class="task-list">'+l.warmup.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>','Répondez oralement en français.')+
 section('Nouveau vocabulaire',table(['Mot en français','Traduction en russe'],vocab,'vocabulary-table'),'Lisez les mots à voix haute et mémorisez leur sens.')+
 section('En images','<div class="picture-grid">'+pics+'</div>','Observez les six images et formulez une phrase pour chacune.')+
 section('Grammaire','<h3>'+esc(g.title)+'</h3>'+g.explanation.map(x=>'<p>'+esc(x)+'</p>').join('')+table(['Construction','Règle','Exemple'],g.table.map(r=>r.map(esc)))+table(['Fonction','Exemple en français'],g.examples.map(r=>r.map(esc)))+'<div class="grammar-note"><strong>À retenir</strong><p>'+esc(g.note)+'</p></div>')+
 section('Exercices de grammaire',exercise('Exercice A · Compréhension et construction',exA,'exercise-a')+action('exercise-a','Vérifier les réponses')+exercise('Exercice B · Mise en pratique',exB,'exercise-b')+action('exercise-b','Vérifier les réponses'),'Rédigez une réponse complète dans chaque champ. Les réponses sont vérifiées par leur complétude ; la correction grammaticale détaillée relève de l’enseignant.')+
 section('Lecture','<div class="reading-text" lang="fr">'+reading+'</div>','Lisez le texte et repérez les douze mots du tableau ainsi que la structure grammaticale étudiée.')+
 section('Compréhension écrite',fields('comprehension',l.questions)+action('comprehension','Vérifier les réponses'),'Répondez avec des phrases complètes en vous appuyant sur le texte.')+
 section('Travail à la maison','<div class="homework-task"><h3>Production écrite</h3><p>'+esc(l.homework.writing)+'</p></div><div class="homework-task"><h3>Lecture complémentaire</h3><div class="reading-text" lang="fr">'+esc(l.homework.reading).split('\n\n').map(x=>'<p>'+x+'</p>').join('')+'</div></div>')+
 '<div class="lesson-actions"><button type="button" onclick="window.print()"><i class="fas fa-print"></i> Imprimer la leçon</button><button type="button" id="complete-lesson"><i class="fas fa-check"></i> Marquer comme terminée</button></div><p class="lesson-feedback" id="completion-feedback" aria-live="polite"></p><div class="lesson-bottom-nav"><a href="lesson.html?level='+level+'&lesson='+Math.max(1,number-1)+'">← Leçon précédente</a><a href="lesson.html?level='+level+'&lesson='+Math.min(29,number+1)+'">Leçon suivante →</a></div>';
}
root.addEventListener('click',e=>{
 const b=e.target.closest('[data-check]');if(b){const id=b.dataset.check,els=[...root.querySelectorAll('[data-answer="'+id+'"]')],done=els.filter(x=>x.value.trim()).length,feedback=root.querySelector('#feedback-'+id);feedback.textContent=done===els.length?'Toutes les réponses ont été saisies. Relisez-les avant de les remettre à votre professeur.':done+' réponse(s) sur '+els.length+' sont complétées. Remplissez les champs restants.';feedback.classList.toggle('is-complete',done===els.length);}
 if(e.target.closest('#complete-lesson')){const f=root.querySelector('#completion-feedback');f.textContent='Leçon marquée comme terminée sur cet appareil.';try{localStorage.setItem('timsons-fr-'+level+'-'+number,'completed');}catch(_){}}
});
root.addEventListener('input',e=>{if(e.target.matches('[data-answer]'))e.target.classList.toggle('has-value',!!e.target.value.trim());});
})();