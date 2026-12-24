(() => {
'use strict';
const URL='https://dtgspwsxwslntlayqcbe.supabase.co',KEY='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
let user,profile,conversations=[],recipients=[],recipientMap=new Map(),selectedId=null,creating=false,recipientFilter='all',selectedRecipientIds=new Set();
const status=(s,e=false)=>{$('message-status').textContent=s||'';$('message-status').className='message-status'+(s?(e?' error':' success'):'');};
const dashboard=r=>r==='admin'?'admin.html':r==='teacher'?'teacher.html':'student.html';
const date=s=>{const d=new Date(s);return Number.isNaN(d.getTime())?'':d.toLocaleString();};
const roleName=r=>({admin:'Administrator',teacher:'Teacher',student:'Student'}[r]||'User');
async function init(){
 const {data:{session},error}=await db.auth.getSession();if(error||!session){location.href='account.html#signin';return;}
 user=session.user;const p=await db.from('profiles').select('id,name,role').eq('id',user.id).single();
 if(p.error||!p.data||!['admin','teacher','student'].includes(p.data.role)){alert('A valid teacher, student or administrator account is required.');location.href='account.html#signin';return;}
 profile=p.data;$('current-user-label').textContent=(profile.name||user.email)+' · '+profile.role;$('dashboard-link').href=dashboard(profile.role);
 $('messaging-intro').textContent=profile.role==='admin'?'Choose any registered teacher or student, send individual messages or announcements to multiple recipients, and reply to every conversation.':profile.role==='teacher'?'Message only students actively connected to your teacher account, individually or as a group.':'Choose your assigned teacher or the administrator and send a private message.';
 $('thread-list-title').textContent=profile.role==='admin'?'All conversations':'Your conversations';
 $('logout-btn').addEventListener('click',async()=>{await db.auth.signOut();location.href='account.html#signin';});
 $('new-thread-btn').addEventListener('click',startNew);$('message-form').addEventListener('submit',send);
 $('select-all-recipients').addEventListener('click',selectAll);$('clear-recipients').addEventListener('click',clearRecipients);
 document.querySelectorAll('[data-recipient-filter]').forEach(b=>b.addEventListener('click',()=>{recipientFilter=b.dataset.recipientFilter;renderRecipients();}));
 await loadRecipients();await loadConversations();
 const requestedConversation=new URLSearchParams(location.search).get('conversation');
 if(requestedConversation&&conversations.some(c=>c.id===requestedConversation))await openConversation(requestedConversation);
 window.setInterval(()=>{if(!document.hidden)refresh();},9000);
}
async function loadRecipients(){
 const {data,error}=await db.rpc('messaging_list_recipients');if(error)throw error;
 recipients=data||[];recipientMap=new Map(recipients.map(x=>[x.id,x]));renderRecipients();
}
function renderRecipients(){
 const host=$('recipient-options');host.replaceChildren();
 $('select-all-recipients').hidden=profile.role==='student';
 $('select-all-recipients').textContent=profile.role==='admin'?'Select all users':'Select all my students';
 if(!recipients.length){const p=document.createElement('p');p.className='empty-chat';p.textContent='No eligible recipients are currently available.';host.append(p);return;}
 recipients.forEach(r=>{
  const label=document.createElement('label');label.className='recipient-option';
  const input=document.createElement('input');input.type=profile.role==='student'?'radio':'checkbox';input.name='message-recipient';input.value=r.id;input.checked=selectedRecipientIds.has(r.id);input.addEventListener('change',()=>{if(input.type==='radio')selectedRecipientIds.clear();if(input.checked)selectedRecipientIds.add(r.id);else selectedRecipientIds.delete(r.id);updateCount();});
  const copy=document.createElement('span');copy.className='recipient-copy';const name=document.createElement('strong');name.textContent=r.name||r.email||'Account';
  const detail=document.createElement('small');detail.textContent=roleName(r.role)+(r.email?' · '+r.email:'');copy.append(name,detail);label.append(input,copy);host.append(label);
 });
}
function selectedIds(){return [...selectedRecipientIds];}
function updateCount(){const n=selectedIds().length;$('recipient-count').textContent=n?n+' recipient'+(n===1?'':'s')+' selected':'Choose at least one recipient';}
function clearRecipients(){selectedRecipientIds.clear();document.querySelectorAll('input[name="message-recipient"]').forEach(x=>x.checked=false);updateCount();}
function selectAll(){
 const visible=recipients.filter(r=>profile.role!=='admin'||recipientFilter==='all'||r.role===recipientFilter);
 const ids=visible.filter(r=>profile.role!=='teacher'||r.role==='student').map(r=>r.id);
 const all=ids.length>0&&ids.every(id=>selectedRecipientIds.has(id));
 ids.forEach(id=>{if(all)selectedRecipientIds.delete(id);else selectedRecipientIds.add(id);});
 document.querySelectorAll('input[name="message-recipient"]').forEach(x=>{x.checked=selectedRecipientIds.has(x.value);});
 updateCount();
}
function otherId(c){return c.user_id===user.id?c.recipient_id:c.user_id;}
function person(c){const id=otherId(c);if(!id)return 'Administrator';const r=recipientMap.get(id);return r?(r.name||r.email)+' · '+roleName(r.role):'Conversation participant';}
async function loadConversations(){
 const {data,error}=await db.from('message_conversations').select('id,user_id,recipient_id,subject,created_at,updated_at').order('updated_at',{ascending:false}).limit(300);
 if(error){$('thread-list').textContent='Could not load conversations: '+error.message;return;}conversations=data||[];
 if(profile.role==='student'&&conversations.length){
  const otherIds=[...new Set(conversations.map(c=>c.user_id===user.id?c.recipient_id:c.user_id).filter(Boolean))];
  if(otherIds.length){const {data:marketTeachers}=await db.from('marketplace_teacher_profiles').select('user_id,full_name').in('user_id',otherIds).eq('status','approved').eq('is_published',true);(marketTeachers||[]).forEach(t=>recipientMap.set(t.user_id,{id:t.user_id,name:t.full_name,role:'teacher'}));}
 }
 const unread=new Map(),ids=conversations.map(c=>c.id);
 if(ids.length){const m=await db.from('message_replies').select('conversation_id,sender_id,read_at').in('conversation_id',ids);if(!m.error)(m.data||[]).forEach(x=>{if(x.sender_id!==user.id&&!x.read_at)unread.set(x.conversation_id,(unread.get(x.conversation_id)||0)+1);});}
 const host=$('thread-list');host.replaceChildren();
 if(!conversations.length){const p=document.createElement('p');p.className='empty-chat';p.textContent='No conversations yet. Select “New message” to start.';host.append(p);return;}
 conversations.forEach(c=>{
  const b=document.createElement('button');b.type='button';b.className='thread-item'+(c.id===selectedId?' active':'');
  const t=document.createElement('strong');t.textContent=c.subject;const who=document.createElement('small');who.textContent=person(c);const d=document.createElement('small');d.textContent=date(c.updated_at);b.append(t,who,d);
  if(unread.get(c.id)){const badge=document.createElement('span');badge.className='unread';badge.textContent=unread.get(c.id)+' unread';b.append(badge);}
  b.addEventListener('click',()=>openConversation(c.id));host.append(b);
 });
}
function startNew(){
 selectedId=null;creating=true;$('chat-title').textContent='New message';
 $('chat-subtitle').textContent=profile.role==='student'?'Your message will be private to the administrator or your assigned teacher.':profile.role==='teacher'?'Choose one or more students actively connected to your teacher account.':'Choose registered teachers or students. Group messages are delivered as separate private conversations.';
 $('chat-messages').replaceChildren();const p=document.createElement('p');p.className='empty-chat';p.textContent='Write your message below.';$('chat-messages').append(p);
 $('recipient-picker').hidden=false;$('message-subject').hidden=false;$('message-subject').value='';$('message-body').value='';$('message-form').hidden=false;status('');clearRecipients();
 document.querySelectorAll('.thread-item').forEach(x=>x.classList.remove('active'));$('message-body').focus();
}
async function openConversation(id){
 selectedId=id;creating=false;const c=conversations.find(x=>x.id===id);if(!c)return;
 $('chat-title').textContent=c.subject;$('chat-subtitle').textContent='Private conversation with '+person(c)+'.';
 $('recipient-picker').hidden=true;$('message-subject').hidden=true;$('message-form').hidden=false;$('message-body').value='';status('');
 await loadReplies();await loadConversations();
}
async function loadReplies(){
 if(!selectedId)return;
 const {data,error}=await db.from('message_replies').select('id,sender_id,body,created_at,read_at').eq('conversation_id',selectedId).order('created_at',{ascending:true}).limit(500);
 const host=$('chat-messages');host.replaceChildren();if(error){host.textContent='Messages could not be loaded: '+error.message;return;}
 if(!data?.length){const p=document.createElement('p');p.className='empty-chat';p.textContent='No messages in this conversation yet.';host.append(p);}
 (data||[]).forEach(m=>{const b=document.createElement('div');b.className='message-bubble'+(m.sender_id===user.id?' mine':'');const body=document.createElement('div');body.textContent=m.body;const sender=m.sender_id===user.id?'You':(recipientMap.get(m.sender_id)?.name||'Other participant');const meta=document.createElement('small');meta.className='message-meta';meta.textContent=sender+' · '+date(m.created_at);b.append(body,meta);host.append(b);});
 host.scrollTop=host.scrollHeight;
 const read=await db.from('message_replies').update({read_at:new Date().toISOString()}).eq('conversation_id',selectedId).neq('sender_id',user.id).is('read_at',null);
 if(read.error)console.warn('Could not mark messages as read:',read.error.message);
}
async function send(e){
 e.preventDefault();const body=$('message-body').value.trim();if(!body)return;const button=$('send-message');button.disabled=true;status('Sending…');
 try{
  if(creating){
   const targets=selectedIds();if(!targets.length)throw Error('Choose at least one recipient.');
   if(profile.role==='student'&&targets.length!==1)throw Error('Students can send one private message at a time.');\n   if(targets.some(id=>!recipientMap.has(id)))throw Error('One or more selected recipients are no longer available. Refresh and try again.');
   const subject=$('message-subject').value.trim()||'General question';
   const {data:created,error}=await db.from('message_conversations').insert(targets.map(recipient_id=>({user_id:user.id,recipient_id,subject}))).select('id,recipient_id,user_id,subject,created_at,updated_at');
   if(error)throw error;
   const sent=await db.from('message_replies').insert(created.map(c=>({conversation_id:c.id,sender_id:user.id,body})));if(sent.error)throw sent.error;
   selectedId=created[0].id;creating=false;$('message-body').value='';status(targets.length>1?'Message sent privately to '+targets.length+' recipients.':'Message sent.');
   await loadConversations();await openConversation(selectedId);
  }else{
   if(!selectedId)throw Error('Select a conversation or start a new message.');
   const {error}=await db.from('message_replies').insert({conversation_id:selectedId,sender_id:user.id,body});if(error)throw error;
   $('message-body').value='';status('Message sent.');await loadConversations();await loadReplies();
  }
 }catch(err){status(err.message||'Message could not be sent.',true);}finally{button.disabled=false;}
}
async function refresh(){const id=selectedId;await loadConversations();if(id&&conversations.some(c=>c.id===id))await loadReplies();}
init().catch(e=>{console.error(e);$('thread-list').textContent='Messaging could not be initialized: '+e.message;});
})();