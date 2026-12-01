(() => {
  const URL='https://dtgspwsxwslntlayqcbe.supabase.co';
  const KEY='sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
  const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const $=id=>document.getElementById(id);
  let user=null, profile=null, conversations=[], selectedId=null, isAdmin=false, creating=false;
  const status=(message,error=false)=>{const el=$('message-status');el.textContent=message||'';el.className='message-status'+(message?(error?' error':' success'):'');};
  const dashboardFor=role=>role==='admin'?'admin.html':role==='teacher'?'teacher.html':'student.html';
  const escDate=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString();};
  async function init(){
    const {data:{session},error}=await db.auth.getSession();
    if(error||!session){location.href='account.html#signin';return;}
    user=session.user;
    const result=await db.from('profiles').select('id,name,role').eq('id',user.id).single();
    if(result.error||!result.data||!['admin','teacher','student'].includes(result.data.role)){alert('A valid teacher, student or administrator account is required.');location.href='account.html#signin';return;}
    profile=result.data;isAdmin=profile.role==='admin';
    $('current-user-label').textContent=(profile.name||user.email)+' · '+profile.role;
    $('dashboard-link').href=dashboardFor(profile.role);
    $('messaging-intro').textContent=isAdmin?'Reply to teachers and students. Each conversation stays private to its participants.':'Send a private message to the administrator and continue the conversation when they reply.';
    $('thread-list-title').textContent=isAdmin?'Inbox':'Your conversations';
    $('new-thread-btn').hidden=isAdmin;
    $('message-subject').hidden=isAdmin;
    $('logout-btn').addEventListener('click',async()=>{await db.auth.signOut();location.href='account.html#signin';});
    $('new-thread-btn').addEventListener('click',startNew);
    $('message-form').addEventListener('submit',send);
    await loadConversations();
    window.setInterval(()=>{if(!document.hidden)refresh();},9000);
  }
  async function loadConversations(){
    const {data,error}=await db.from('message_conversations').select('id,user_id,subject,created_at,updated_at').order('updated_at',{ascending:false}).limit(200);
    if(error){$('thread-list').textContent='Could not load conversations: '+error.message;return;}
    conversations=data||[];
    let names=new Map();
    if(isAdmin&&conversations.length){
      const ids=[...new Set(conversations.map(c=>c.user_id))];
      const p=await db.from('profiles').select('id,name,role').in('id',ids);
      if(!p.error)(p.data||[]).forEach(v=>names.set(v.id,(v.name||'User')+' · '+v.role));
    }
    const {data:allMessages,error:messagesError}=await db.from('message_replies').select('conversation_id,sender_id,read_at');
    const unread=new Map();
    if(!messagesError)(allMessages||[]).forEach(m=>{if(m.sender_id!==user.id&&!m.read_at)unread.set(m.conversation_id,(unread.get(m.conversation_id)||0)+1);});
    const host=$('thread-list');host.replaceChildren();
    if(!conversations.length){const p=document.createElement('p');p.className='empty-chat';p.textContent=isAdmin?'No conversations yet.':'You have not contacted the administrator yet.';host.appendChild(p);return;}
    conversations.forEach(c=>{
      const b=document.createElement('button');b.type='button';b.className='thread-item'+(c.id===selectedId?' active':'');
      const title=document.createElement('strong');title.textContent=c.subject;
      const who=document.createElement('small');who.textContent=isAdmin?(names.get(c.user_id)||'Account'):'Timson’s Administrator';
      const date=document.createElement('small');date.textContent=escDate(c.updated_at);
      b.append(title,who,date);
      if(unread.get(c.id)){const badge=document.createElement('span');badge.className='unread';badge.textContent=unread.get(c.id)+' unread';b.appendChild(badge);}
      b.addEventListener('click',()=>openConversation(c.id));host.appendChild(b);
    });
  }
  function startNew(){
    selectedId=null;creating=true;
    $('chat-title').textContent='New conversation';
    $('chat-subtitle').textContent='Your message will be sent privately to the administrator.';
    $('chat-messages').replaceChildren();
    const p=document.createElement('p');p.className='empty-chat';p.textContent='Write your first message below.';$('chat-messages').appendChild(p);
    $('message-subject').value='';$('message-subject').hidden=false;
    $('message-body').value='';$('message-form').hidden=false;status('');
    document.querySelectorAll('.thread-item').forEach(b=>b.classList.remove('active'));
    $('message-body').focus();
  }
  async function openConversation(id){
    selectedId=id;creating=false;
    const c=conversations.find(v=>v.id===id);if(!c)return;
    $('chat-title').textContent=c.subject;
    $('chat-subtitle').textContent=isAdmin?'Conversation with a teacher or student':'Private conversation with the administrator';
    $('message-subject').hidden=true;$('message-form').hidden=false;$('message-body').value='';status('');
    await loadReplies();await loadConversations();
  }
  async function loadReplies(){
    if(!selectedId)return;
    const {data,error}=await db.from('message_replies').select('id,sender_id,body,created_at,read_at').eq('conversation_id',selectedId).order('created_at',{ascending:true}).limit(500);
    const host=$('chat-messages');host.replaceChildren();
    if(error){host.textContent='Messages could not be loaded: '+error.message;return;}
    if(!data?.length){const p=document.createElement('p');p.className='empty-chat';p.textContent='No messages in this conversation yet.';host.appendChild(p);}
    (data||[]).forEach(m=>{
      const bubble=document.createElement('div');bubble.className='message-bubble'+(m.sender_id===user.id?' mine':'');
      const body=document.createElement('div');body.textContent=m.body;
      const meta=document.createElement('small');meta.className='message-meta';meta.textContent=(m.sender_id===user.id?'You':' '+(isAdmin?'Teacher / student':'Administrator'))+' · '+escDate(m.created_at);
      bubble.append(body,meta);host.appendChild(bubble);
    });
    host.scrollTop=host.scrollHeight;
    const {error:readError}=await db.from('message_replies').update({read_at:new Date().toISOString()}).eq('conversation_id',selectedId).neq('sender_id',user.id).is('read_at',null);
    if(readError)console.warn('Could not mark messages as read:',readError.message);
  }
  async function send(event){
    event.preventDefault();const body=$('message-body').value.trim();if(!body)return;
    const button=$('send-message');button.disabled=true;status('Sending…');
    try{
      let conversationId=selectedId;
      if(creating){
        const subject=$('message-subject').value.trim()||'General question';
        const {data,error}=await db.from('message_conversations').insert({user_id:user.id,subject}).select('id').single();
        if(error)throw error;conversationId=data.id;
      }
      if(!conversationId)throw new Error('Select a conversation or start a new one.');
      const {error}=await db.from('message_replies').insert({conversation_id:conversationId,sender_id:user.id,body});
      if(error)throw error;
      selectedId=conversationId;creating=false;$('message-subject').hidden=true;$('message-body').value='';
      status('Message sent.');await loadConversations();await openConversation(conversationId);
    }catch(error){status(error.message||'Message could not be sent.',true);}
    finally{button.disabled=false;}
  }
  async function refresh(){
    const previous=selectedId;await loadConversations();
    if(previous&&conversations.some(c=>c.id===previous))await loadReplies();
  }
  init().catch(error=>{console.error(error);$('thread-list').textContent='Messaging could not be initialized: '+error.message;});
})();