(() => {
  const $ = id => document.getElementById(id);
  let teachers = [];
  let db = null;
  const status = (message, error = false) => {
    const el = $('teachers-status');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('error', error);
    el.classList.toggle('success', Boolean(message) && !error);
  };
  function render() {
    const query = ($('teacher-search')?.value || '').trim().toLocaleLowerCase();
    const filtered = teachers.filter(t => [t.full_name, t.email, t.phone].some(v => String(v || '').toLocaleLowerCase().includes(query)));
    $('teacher-count').textContent = String(teachers.length);
    const root = $('teacher-directory');
    root.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = teachers.length ? 'No teachers match your search.' : 'No teacher accounts have been registered yet.';
      root.appendChild(empty);
      return;
    }
    filtered.forEach(t => {
      const card = document.createElement('article');
      card.className = 'teacher-card';
      const name = document.createElement('h3');
      name.textContent = t.full_name || 'Unnamed teacher';
      const email = document.createElement('p');
      email.textContent = 'Email: ' + (t.email || 'Not available');
      const phone = document.createElement('p');
      phone.textContent = 'Phone: ' + (t.phone || 'Not provided');
      const date = document.createElement('p');
      date.className = 'teacher-date';
      date.textContent = 'Registered: ' + (t.created_at ? new Date(t.created_at).toLocaleDateString() : 'Date unavailable');
      card.append(name, email, phone, date);
      root.appendChild(card);
    });
  }
  async function load() {
    if (!db) db = window.TimsonsSupabase;
    if (!db) { status('Supabase is not ready. Reload this page.', true); return; }
    const button = $('teachers-refresh');
    if (button) { button.disabled = true; button.textContent = 'Loading…'; }
    status('Loading teacher accounts…');
    try {
      const { data, error } = await db.rpc('admin_list_all_accounts');
      if (error) throw error;
      // Filter on the server-returned role field; no student/admin rows are rendered.
      teachers = (Array.isArray(data) ? data : []).filter(account => String(account.role || '').toLowerCase() === 'teacher');
      teachers.sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || '')));
      render();
      status('Teacher directory updated. Showing ' + teachers.length + ' teacher account(s).');
    } catch (error) {
      teachers = [];
      $('teacher-count').textContent = '—';
      $('teacher-directory').replaceChildren();
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Teacher accounts could not be loaded. Please check the administrator account-list permission.';
      $('teacher-directory').appendChild(empty);
      status(error?.message || 'Could not load teacher accounts.', true);
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Refresh list'; }
    }
  }
  window.addEventListener('timsons:role-ready', event => {
    if (event.detail?.role === 'admin') void load();
  });
  document.addEventListener('DOMContentLoaded', () => {
    $('teachers-refresh')?.addEventListener('click', load);
    $('teacher-search')?.addEventListener('input', render);
  });
})();