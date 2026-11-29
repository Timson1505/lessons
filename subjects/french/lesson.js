(function(){
'use strict';
const params=new URLSearchParams(location.search);
const level=(params.get('level')||'A1').toUpperCase();
const number=Number(params.get('lesson')||1);
const root=document.getElementById('lesson-root');
const course=window.FRENCH_COURSE||{};
const lessons=course[level]||[];
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const levelNames={A1:'Débutant',A2:'Élémentaire',B1:'Intermédiaire',B2:'Intermédiaire avancé',C1:'Avancé',C2:'Maîtrise'};
const section=(title,content,intro='')=>'<section class="lesson-section lesson-subsection"><h2>'+title+'</h2>'+(intro?'<p class="section-intro">'+intro+'</p>':'')+content+'</section>';
const list=items=>'<ul class="lesson-bullet-list">'+(items||[]).map(x=>'<li>'+escapeHTML(x)+'</li>').join('')+'</ul>';
const table=(headers,rows,cls='grammar-table')=>'<div class="table-wrap"><table class="'+cls+'"><thead><tr>'+headers.map(h=>'<th>'+escapeHTML(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const splitSentences=value=>{
 const text=String(value||'').trim();
 const matches=[...text.matchAll(/(?:^|\\s)([a-z])\\)\\s*/gi)];
 if(!matches.length)return {instruction:'',sentences:text?[text]:[]};
 const instruction=text.slice(0,matches[0].index).replace(/[.:\\s]+$/,'').trim();
 const sentences=matches.map((match,i)=>{
   const start=match.index+match[0].length;
   const end=i+1<matches.length?matches[i+1].index:text.length;
   return text.slice(start,end).trim().replace(/[;\\s]+$/,'');
 }).filter(Boolean);
 return {instruction,sentences};
};
const exerciseBlock=(title,value)=>{
 const parsed=splitSentences(value);
 return '<div class="written-exercise"><h3>'+title+'</h3>'+(parsed.instruction?'<p class="exercise-instruction">'+escapeHTML(parsed.instruction)+'</p>':'')+'<div class="exercise-sentence-list">'+parsed.sentences.map((sentence,i)=>'<div class="exercise-sentence"><span class="exercise-sentence-number">'+String.fromCharCode(65+i)+'</span><p>'+escapeHTML(sentence)+'</p></div>').join('')+'</div></div>';
};
const finalTests=window.FRENCH_FINAL_TESTS||{};
if(number===0){
 const test=finalTests[level];
 if(!test){root.innerHTML='<p>Évaluation introuvable. <a href="index.html">Retour aux cours de français</a>.</p>';return;}
 root.innerHTML='<header class="lesson-hero"><span class="lesson-kicker">CECRL '+level+' · Évaluation finale</span><h1>'+escapeHTML(test.title)+'</h1><p>Montrez ce que vous savez comprendre et communiquer à ce niveau.</p></header>'+section('Activités d’évaluation',list(test.tasks))+section('Questions',list((test.questions||[]).map(q=>q.prompt||q)))+section('Critères d’évaluation',list(test.criteria||[]));
 return;
}
const lesson=lessons[number-1];
if(!lesson){root.innerHTML='<p>Leçon introuvable. <a href="index.html">Retour aux cours de français</a>.</p>';return;}
const words=(lesson.words||[]).map(w=>'<tr><td><strong>'+escapeHTML(w[0])+'</strong></td><td><small class="word-translation-ru">'+escapeHTML(w[2]||'')+'</small></td></tr>').join('');
const pictures=(lesson.pictures||[]).slice(0,6).map(p=>'<article class="picture-card"><img class="picture-image" src="https://loremflickr.com/640/360/'+encodeURIComponent(p[1]||p[0])+'" alt="'+escapeHTML(p[1]||'Vocabulaire français')+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true"><span class="emoji" aria-hidden="true">'+escapeHTML(p[0])+'</span><strong>'+escapeHTML(p[1]||'')+'</strong></article>').join('');
const grammar=lesson.grammar||{};
const grammarRows=(grammar.table||[]).map(r=>[escapeHTML(r[0]),escapeHTML(r[1]),escapeHTML(r[2])]);
const grammarExamples=(grammar.examples||[]).map(r=>[escapeHTML(r[0]),escapeHTML(r[1])]);
const exercises=lesson.exercises||[];
const readingText=String(lesson.reading||'').split(/\\n\\s*\\n/).filter(Boolean).map(p=>'<p>'+escapeHTML(p)+'</p>').join('');
const homework=lesson.homework||{};
const homeworkText=String(homework.reading||'').split(/\\n\\s*\\n/).filter(Boolean).map(p=>'<p>'+escapeHTML(p)+'</p>').join('');
root.innerHTML=
'<header class="lesson-hero"><span class="lesson-kicker">TIMSON’S FRANÇAIS · '+level+' '+levelNames[level]+' · LEÇON '+String(number).padStart(2,'0')+' / '+lessons.length+'</span><h1>'+escapeHTML(lesson.title)+'</h1><p>'+escapeHTML(lesson.objective||'Développez votre vocabulaire, comprenez la grammaire et utilisez le français dans des situations réelles.')+'</p><div class="lesson-meta"><span><i class="fas fa-signal"></i> Niveau '+level+'</span><span><i class="fas fa-book-open"></i> Vocabulaire et lecture</span><span><i class="fas fa-pen"></i> Exercices écrits</span></div></header>'+
section('Questions pour commencer','<ol class="task-list">'+(lesson.warmup||[]).map(q=>'<li>'+escapeHTML(q)+'</li>').join('')+'</ol>','Discutez de ces questions avec votre professeur ou votre partenaire. Essayez de répondre en français.')+
section('Nouveaux mots',table(['Mot en français','Traduction en russe'],(lesson.words||[]).map(w=>['<strong>'+escapeHTML(w[0])+'</strong>','<small class="word-translation-ru">'+escapeHTML(w[2]||'')+'</small>']),'vocabulary-table'),'Lisez chaque mot à voix haute et mémorisez son sens.')+
section('Présentation en images','<div class="picture-grid">'+pictures+'</div>','Observez les six images. Nommez chaque élément en français et créez une phrase avec chaque mot.')+
section('Grammaire','<h3>'+escapeHTML(grammar.title||lesson.grammarTitle||'Point de grammaire')+'</h3>'+(grammar.explanation||[]).map(p=>'<p>'+escapeHTML(p)+'</p>').join('')+(grammar.table?.length?table(['Point de grammaire','Forme','Exemple'],grammarRows):'')+(grammar.examples?.length?table(['Utilisation','Exemple en français'],grammarExamples):'')+(grammar.note?'<div class="grammar-note"><strong>À retenir</strong><p>'+escapeHTML(grammar.note)+'</p></div>':''),'Lisez l’explication, puis observez les tableaux et les exemples.')+
section('Exercices écrits',exerciseBlock('Exercice A · Grammaire',exercises[0]||'Complétez les phrases avec la forme correcte.')+exerciseBlock('Exercice B · Traduction du russe vers le français',exercises[1]||'Traduisez les phrases du russe vers le français.'),'Écrivez chaque réponse séparément. Chaque phrase est présentée dans sa propre ligne.')+
section('Texte à lire','<div class="reading-text" lang="fr">'+readingText+'</div>','Lisez le texte une première fois pour comprendre le sens général. Relisez-le et repérez les formes grammaticales étudiées.')+
section('Compréhension écrite','<ol class="task-list">'+(lesson.questions||[]).map(q=>'<li>'+escapeHTML(q)+'</li>').join('')+'</ol>','Répondez avec des phrases complètes en vous appuyant sur le texte.')+
section('Devoirs','<div class="homework-task"><h3>Production écrite</h3><p>'+escapeHTML(homework.writing||'Rédigez un court texte en utilisant la grammaire de cette leçon.')+'</p></div><div class="homework-task"><h3>Lecture complémentaire</h3><div class="reading-text" lang="fr">'+homeworkText+'</div><p>Soulignez les exemples de grammaire et rédigez cinq phrases pour expliquer leur utilisation.</p></div>');
const previous=Math.max(1,number-1),next=Math.min(lessons.length,number+1);
root.insertAdjacentHTML('beforeend','<div class="lesson-actions"><a href="index.html"><i class="fas fa-list"></i> Toutes les leçons</a><button type="button" onclick="window.print()"><i class="fas fa-print"></i> Imprimer la leçon</button></div><div class="lesson-bottom-nav"><a href="lesson.html?level='+level+'&lesson='+previous+'"><i class="fas fa-arrow-left"></i> Leçon précédente</a><a href="lesson.html?level='+level+'&lesson='+next+'">Leçon suivante <i class="fas fa-arrow-right"></i></a></div>');
})();