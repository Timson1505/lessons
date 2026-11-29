(function(){
'use strict';
const params=new URLSearchParams(location.search);
const level=(params.get('level')||'A1').toUpperCase();
const number=Number(params.get('lesson')||1);
const root=document.getElementById('lesson-root');
const course=window.FRENCH_COURSE||{};
const lessons=course[level]||[];
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const levelNames={A1:'Beginner',A2:'Elementary',B1:'Intermediate',B2:'Upper-Intermediate',C1:'Advanced',C2:'Proficiency'};
const section=(title,content,intro='')=>'<section class="lesson-section lesson-subsection"><h2>'+title+'</h2>'+(intro?'<p class="section-intro">'+intro+'</p>':'')+content+'</section>';
const list=items=>'<ul class="lesson-bullet-list">'+(items||[]).map(x=>'<li>'+escapeHTML(x)+'</li>').join('')+'</ul>';
const table=(headers,rows,cls='grammar-table')=>'<div class="table-wrap"><table class="'+cls+'"><thead><tr>'+headers.map(h=>'<th>'+escapeHTML(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const finalTests=window.FRENCH_FINAL_TESTS||{};
if(number===0){
 const test=finalTests[level];
 if(!test){root.innerHTML='<p>Assessment not found. <a href="index.html">Return to French courses</a>.</p>';return;}
 root.innerHTML='<header class="lesson-hero"><span class="lesson-kicker">CEFR '+level+' · Final assessment</span><h1>'+escapeHTML(test.title)+'</h1><p>Show what you can understand and communicate at this level.</p></header>'+section('Assessment tasks',list(test.tasks))+section('Assessment questions',list((test.questions||[]).map(q=>q.prompt||q)))+section('Assessment criteria',list(test.criteria||[]));
 return;
}
const lesson=lessons[number-1];
if(!lesson){root.innerHTML='<p>Lesson not found. <a href="index.html">Return to French courses</a>.</p>';return;}
const words=(lesson.words||[]).map(w=>'<tr><td><strong>'+escapeHTML(w[0])+'</strong></td><td>'+escapeHTML(w[1])+'<small class="word-translation-ru">'+escapeHTML(w[2]||'')+'</small></td></tr>').join('');
const pictures=(lesson.pictures||[]).map(p=>'<article class="picture-card"><img class="picture-image" src="https://loremflickr.com/640/360/'+encodeURIComponent(p[2]||p[1])+'" alt="'+escapeHTML(p[2]||p[1])+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true"><span class="emoji" aria-hidden="true">'+escapeHTML(p[0])+'</span><strong>'+escapeHTML(p[1])+'</strong><small>'+escapeHTML(p[2]||'')+'</small></article>').join('');
const grammar=lesson.grammar||{};
const grammarRows=(grammar.table||[]).map(r=>[escapeHTML(r[0]),escapeHTML(r[1]),escapeHTML(r[2])]);
const grammarExamples=(grammar.examples||[]).map(r=>[escapeHTML(r[0]),escapeHTML(r[1]),escapeHTML(r[2])]);
const exercises=lesson.exercises||[];
const readingText=String(lesson.reading||'').split(/\n\s*\n/).filter(Boolean).map(p=>'<p>'+escapeHTML(p)+'</p>').join('');
const homework=lesson.homework||{};
const homeworkText=String(homework.reading||'').split(/\n\s*\n/).filter(Boolean).map(p=>'<p>'+escapeHTML(p)+'</p>').join('');
root.innerHTML=
'<header class="lesson-hero"><span class="lesson-kicker">TIMSON’S FRENCH · '+level+' '+levelNames[level]+' · LESSON '+String(number).padStart(2,'0')+' / '+lessons.length+'</span><h1>'+escapeHTML(lesson.title)+'</h1><p>'+escapeHTML(lesson.objective||'Build your French vocabulary, understand the grammar and practise using it in real situations.')+'</p><div class="lesson-meta"><span><i class="fas fa-signal"></i> CEFR '+level+'</span><span><i class="fas fa-book-open"></i> Vocabulary and reading</span><span><i class="fas fa-pen"></i> Written practice</span></div></header>'+
section('Warm-up questions','<ol class="task-list">'+(lesson.warmup||[]).map(q=>'<li>'+escapeHTML(q)+'</li>').join('')+'</ol>','Discuss these questions with your teacher or a partner. Try to answer in French at your current level.')+
section('New words · 12 words',table(['French','English translation'],(lesson.words||[]).map(w=>['<strong>'+escapeHTML(w[0])+'</strong>',escapeHTML(w[1])+'<small class="word-translation-ru">'+escapeHTML(w[2]||'')+'</small>']),'vocabulary-table'),'Read each word aloud. The smaller Russian translation is provided as an additional vocabulary aid.')+
section('Vocabulary pictures','<div class="picture-grid">'+pictures+'</div>','Study the six visual vocabulary prompts. Say each French word and use it in a sentence.')+
section('Grammar explanation','<h3>'+escapeHTML(grammar.title||lesson.grammarTitle||'Grammar focus')+'</h3>'+(grammar.explanation||[]).map(p=>'<p>'+escapeHTML(p)+'</p>').join('')+(grammar.table?.length?table(['Grammar point','Form','Example'],grammarRows):'')+(grammar.examples?.length?table(['Use','French example','English meaning'],grammarExamples):'')+(grammar.note?'<div class="grammar-note"><strong>Remember</strong><p>'+escapeHTML(grammar.note)+'</p></div>':''),'Read the explanation first, then study the tables and examples. Learn one rule at a time.')+
section('Written exercises','<div class="written-exercise"><h3>Exercise A · Grammar practice</h3><p>'+escapeHTML(exercises[0]||'Complete the sentences using the grammar explained above.')+'</p></div><div class="written-exercise"><h3>Exercise B · Translate from Russian into French</h3><p>'+escapeHTML(exercises[1]||'Translate the sentences from Russian into French. Use the grammar from this lesson.')+'</p></div>','Complete both exercises in writing. Both exercises practise the grammar focus of this lesson.')+
section('Reading text','<div class="reading-text" lang="fr">'+readingText+'</div>','Read the text once for general meaning. Read it again and identify examples of the grammar focus.')+
section('Reading comprehension','<ol class="task-list">'+(lesson.questions||[]).map(q=>'<li>'+escapeHTML(q)+'</li>').join('')+'</ol>','Answer in complete sentences. Use information from the text to support your answers.')+
section('Homework','<div class="homework-task"><h3>Writing task</h3><p>'+escapeHTML(homework.writing||'Write a short text using the grammar from this lesson.')+'</p></div><div class="homework-task"><h3>Additional reading · Grammar practice</h3><div class="reading-text" lang="fr">'+homeworkText+'</div><p>Underline examples of the grammar focus and write five sentences explaining how it is used in the text.</p></div>');
const previous=Math.max(1,number-1),next=Math.min(lessons.length,number+1);
root.insertAdjacentHTML('beforeend','<div class="lesson-actions"><a href="index.html"><i class="fas fa-list"></i> All French lessons</a><button type="button" onclick="window.print()"><i class="fas fa-print"></i> Print lesson</button></div><div class="lesson-bottom-nav"><a href="lesson.html?level='+level+'&lesson='+previous+'"><i class="fas fa-arrow-left"></i> Previous lesson</a><a href="lesson.html?level='+level+'&lesson='+next+'">Next lesson <i class="fas fa-arrow-right"></i></a></div>');
})();