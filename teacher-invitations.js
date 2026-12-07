(() => {
  const body = document.getElementById('teacher-invitations-body');
  if (!body) return;
  const message = document.getElementById('teacher-invitations-message');
  const setMessage = (text, error=false) => {
    if (!message) return;
    message.textContent = text || '';
    message.classList.toggle('error', Boolean(error));
    message.classList.toggle('success', Boolean(text) && !error);
  };
  const date = value => value ? new Date(value).toLocaleString() : '—';
  let client = null;
  let loading = false;
  async function load() {
    if (!client || loading) return;
    loading = true;
    body.innerHTML = '<tr><td colspan="6">Loading invitations…</td></tr>';
    const { data, error } = await client.from('teacher_invite_links')
      .select('id,levels,status,created_at,expires_at,accepted_at')
      .order('created_at', { ascending: false }).limit(100);
    loading = false;
    if (error) {
      body.innerHTML = '<tr><td colspan="6">Could not load invitations.</td></tr>';
      setMessage(error.message, true);
      return;
    }
    body.replaceChildren();
    if (!data?.length) {
      body.innerHTML = '<tr><td colspan="6">You have not created any invitations yet.</td></tr>';
      setMessage('');
      return;
    }
    data.forEach(invite => {
      const row = document.createElement('tr');
      const status = invite.status === 'pending' && invite.expires_at && new Date(invite.expires_at) <= new Date() ? 'expired' : invite.status;
      [date(invite.created_at),date(invite.expires_at),Array.isArray(invite.levels)?invite.levels.join(', '):'—',status,invite.accepted_at?'Accepted '+date(invite.accepted_at):'—'].forEach(value => {
        const cell=document.createElement('td'); cell.textContent=value; row.appendChild(cell);
      });
      const action=document.createElement('td');
      if(status==='pending'){
        const revoke=document.createElement('button'); revoke.type='button'; revoke.className='revoke-invite'; revoke.textContent='Revoke';
        revoke.addEventListener('click',async()=>{
          if(!window.confirm('Revoke this unused invitation? The link will stop working.'))return;
          revoke.disabled=true;
          const {error:revokeError}=await client.rpc('teacher_revoke_invite',{p_invite_id:invite.id});
          if(revokeError){revoke.disabled=false;setMessage(revokeError.message,true);return;}
          setMessage('Invitation revoked.'); await load();
        });
        action.appendChild(revoke);
      } else action.textContent='—';
      row.appendChild(action); body.appendChild(row);
    });
    setMessage('');
  }
  window.addEventListener('timsons:role-ready',event=>{
    if(event.detail?.role!=='teacher')return;
    client=window.TimsonsSupabase; void load();
  });
  window.addEventListener('timsons:invite-created',()=>void load());
})();