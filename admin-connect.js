/* Admin-only manual student assignment. Authorization is enforced again in the Supabase RPC. */
(() => {
  const URL = 'https://dtgspwsxwslntlayqcbe.supabase.co';
  const KEY = 'sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
  const client = window.supabase.createClient(URL, KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const $ = id => document.getElementById(id);
  let accounts = [];
  let connections = {};
  let connectionHistory = [];
  const msg = (id, text, error=false) => { const el=$(id); el.textContent=text||''; el.className='message'+(text?(error?' error':' success'):''); };
  function renderAccounts(){
    const term = $('search').value.trim().toLocaleLowerCase();
    const rows = accounts.filter(a => [a.full_name,a.email,a.role].some(v=>String(v||'').toLocaleLowerCase().includes(term)));
    const body=$('accounts'); body.replaceChildren();
    if(!rows.length){body.innerHTML='<tr><td colspan="8">No matching accounts.</td></tr>';return;}
    rows.forEach(a=>{
      const tr=document.createElement('tr');
      const connection=connections[a.user_id];
      const values=[a.full_name||'—',a.email||'—',a.role||'—',connection?.status==='active'?(connection.teacher_name||connection.teacher_email||'Assigned teacher'):'Not connected',connection?.status==='active'?(connection.connection_method||'legacy'):'—',connection?.status==='active'&&connection.connected_at?new Date(connection.connected_at).toLocaleString():'—',a.created_at?new Date(a.created_at).toLocaleDateString():'—'];
      values.forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.appendChild(td);});
      const action=document.createElement('td');
      if(a.role==='student'&&connection?.status==='active'){
        const disconnect=document.createElement('button');disconnect.type='button';disconnect.className='button light';disconnect.textContent='Disconnect';
        disconnect.addEventListener('click',async()=>{
          if(!window.confirm('Disconnect '+(a.full_name||a.email||'this student')+' from '+(connection.teacher_name||'the current teacher')+'? The account and learning history will be preserved.'))return;
          disconnect.disabled=true;
          const {error}=await client.rpc('admin_disconnect_student_from_teacher',{p_student_id:a.user_id});
          if(error){disconnect.disabled=false;msg('table-message','Disconnection failed: '+error.message,true);return;}
          msg('table-message','Student disconnected. Account and learning history were preserved.');
          await load();
        });
        action.appendChild(disconnect);
      } else { action.textContent='—'; }
      tr.appendChild(action);
      body.appendChild(tr);
    });
  }
  function renderHistory(){
    const body=$('connection-history'); if(!body)return; body.replaceChildren();
    if(!connectionHistory.length){body.innerHTML='<tr><td colspan="6">No connection history is available yet.</td></tr>';return;}
    connectionHistory.forEach(row=>{
      const tr=document.createElement('tr');
      const values=[row.student_name||row.student_email||'Student',row.teacher_name||row.teacher_email||'Teacher',row.connection_method||'legacy',row.connected_at?new Date(row.connected_at).toLocaleString():'—',row.status||'—',row.created_by||'—'];
      values.forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.appendChild(td);});
      body.appendChild(tr);
    });
  }
  async function load(){
    msg('assignment-message','Loading accounts…');
    const {data,error}=await client.rpc('admin_list_all_accounts');
    if(error){msg('assignment-message','Could not load accounts: '+error.message,true);return;}
    accounts=Array.isArray(data)?data:[];
    const teachers=accounts.filter(a=>['teacher','admin'].includes(a.role));
    const students=accounts.filter(a=>['student','user'].includes(a.role));
    const studentSelect=$('student'),teacherSelect=$('teacher');
    studentSelect.replaceChildren(new Option('Choose a student…',''));
    students.forEach(a=>studentSelect.add(new Option((a.full_name||'Unnamed student')+' — '+(a.email||a.user_id),a.user_id)));
    teacherSelect.replaceChildren(new Option('Choose a teacher…',''));
    teachers.forEach(a=>teacherSelect.add(new Option((a.role==='admin'?'Administrator':'Teacher')+': '+(a.full_name||'Unnamed '+(a.role==='admin'?'administrator':'teacher'))+' — '+(a.email||a.user_id),a.user_id)));
    if(!teachers.length) msg('assignment-message','No teacher or administrator accounts found.',true);
    else if(!students.length) msg('assignment-message','No accounts with Student or User role are available to assign.');
    else msg('assignment-message','Accounts loaded. Choose a student and a teacher.');
    await loadConnections();
    renderAccounts();
    renderHistory();
  }
  async function loadConnections(){
    const {data,error}=await client.rpc('admin_list_connection_history');
    if(!error && Array.isArray(data)){
      connectionHistory=data;
      connections={};
      data.forEach(row=>{if(!connections[row.student_id])connections[row.student_id]=row;});
    } else {
      connections={}; connectionHistory=[];
      msg('table-message','Connection history could not be loaded: '+(error?.message||'Unknown error'),true);
    }
  }
  async function session(){
    const {data:{session}}=await client.auth.getSession();
    if(!session){$('login-panel').classList.remove('hidden');$('admin-panel').classList.add('hidden');$('logout').classList.add('hidden');return;}
    const {data:profile,error}=await client.from('profiles').select('role').eq('id',session.user.id).maybeSingle();
    if(error||profile?.role!=='admin'){await client.auth.signOut();$('login-panel').classList.remove('hidden');$('admin-panel').classList.add('hidden');$('logout').classList.add('hidden');msg('login-message','Administrator access required.',true);return;}
    $('login-panel').classList.add('hidden');$('admin-panel').classList.remove('hidden');$('logout').classList.remove('hidden');await load();
  }
  $('login-form').addEventListener('submit',async e=>{e.preventDefault();const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){msg('login-message',error.message,true);return;}msg('login-message','');await session();});
  $('logout').addEventListener('click',async()=>{await client.auth.signOut();await session();});
  $('search').addEventListener('input',renderAccounts);
  $('connect').addEventListener('click',async()=>{
    const studentId=$('student').value,teacherId=$('teacher').value;
    if(!studentId||!teacherId){msg('assignment-message','Select both a student and a teacher.',true);return;}
    if(studentId===teacherId){msg('assignment-message','A student cannot be their own teacher.',true);return;}
    const student=accounts.find(a=>a.user_id===studentId),teacher=accounts.find(a=>a.user_id===teacherId);
    const previous=connections[studentId];
    const previousTeacher=previous?.status==='active'?(previous.teacher_name||previous.teacher_email||'the current teacher'):null;
    const prompt=previousTeacher?'This student is currently connected to '+previousTeacher+'. Reassign to '+(teacher.role==='admin'?'Administrator':'teacher')+' '+(teacher.full_name||teacher.email)+'?':'Connect '+(student.full_name||student.email)+' to '+(teacher.role==='admin'?'Administrator':'teacher')+' '+(teacher.full_name||teacher.email)+'?';
    if(!window.confirm(prompt))return;
    const button=$('connect');button.disabled=true;button.textContent='Connecting…';
    const {data,error}=await client.rpc('admin_assign_student_to_teacher',{p_student_id:studentId,p_teacher_id:teacherId});
    button.disabled=false;button.textContent='Connect student to teacher';
    if(error){msg('assignment-message','Assignment failed: '+error.message,true);return;}
    msg('assignment-message','Student successfully connected to the selected '+(teacher.role==='admin'?'administrator.':'teacher.'));
    await load();
  });
  client.auth.onAuthStateChange(()=>{void session();});
  void session();
})();