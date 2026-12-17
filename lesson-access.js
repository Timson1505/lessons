/* Role-aware visibility for the Timson's lesson catalogue.
   Admin access is verified against the Supabase profiles table and is not
   restricted by the teacher/student level subscription list. */
(() => {
  const englishLevels = [
    'Beginner-1', 'Beginner-2', 'Beginner-3',
    'Elementary-1', 'Elementary-2', 'Elementary-3',
    'Intermediate', 'Upper-Intermediate', 'Advanced'
  ];
  const frenchLevels = [
    'French-A1', 'French-A2', 'French-B1',
    'French-B2', 'French-C1', 'French-C2'
  ];
  const normalizeLevel = value => String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/_/g, '-');
  const allLevels = new Set([...englishLevels, ...frenchLevels].map(normalizeLevel));

  async function applyLessonAccess() {
    const container = document.getElementById('protectedContent');
    if (!container) return;
    const dropdowns = [...container.querySelectorAll('.dropdown')];
    let notice = document.getElementById('lesson-access-notice');

    if (!notice) {
      notice = document.createElement('p');
      notice.id = 'lesson-access-notice';
      notice.className = 'lesson-access-notice';
      container.prepend(notice);
    }

    const showAllForAdmin = () => {
      dropdowns.forEach(item => { item.hidden = false; });
      notice.hidden = false;
      notice.textContent = 'Administrator access: all published lesson levels are available.';
      container.dataset.lessonAccessRole = 'admin';
    };
    const showNone = message => {
      dropdowns.forEach(item => { item.hidden = true; });
      notice.textContent = message;
      notice.hidden = false;
      delete container.dataset.lessonAccessRole;
    };

    try {
      if (!window.supabase?.createClient) {
        showNone('The lesson service could not load. Check your connection and reload the page.');
        return;
      }
      const client = window.supabase.createClient(
        'https://dtgspwsxwslntlayqcbe.supabase.co',
        'sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf',
        { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
      );
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.user) {
        showNone('Sign in to see the lessons available to your account.');
        return;
      }

      // Check the authoritative profile role independently of the access RPC.
      const { data: profile, error: profileError } = await client
        .from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      if (!profileError && profile?.role === 'admin') {
        showAllForAdmin();
        return;
      }

      const { data, error } = await client.rpc('my_lesson_access');
      if (error) throw error;
      const access = Array.isArray(data) ? data[0] : data;
      if (access?.role === 'admin') {
        showAllForAdmin();
        return;
      }
      if (!access) {
        showNone('No lesson access is assigned to this account yet. Contact the administrator.');
        return;
      }

      const granted = new Set((access.approved_levels || []).map(normalizeLevel));
      let visibleCount = 0;
      dropdowns.forEach(item => {
        const title = item.querySelector('.dropdown-title')?.textContent || '';
        const level = normalizeLevel(title);
        const allowed = allLevels.has(level) && granted.has(level);
        item.hidden = !allowed;
        if (allowed) visibleCount++;
      });
      notice.hidden = false;
      notice.textContent = visibleCount
        ? 'Showing only the lesson levels approved for your account.'
        : 'No lesson levels are currently approved for your account. Contact the administrator.';
      container.dataset.lessonAccessRole = access.role || 'user';
    } catch (error) {
      console.error('Lesson access verification failed:', error);
      showNone('We could not verify your lesson access. Please reload the page or contact the administrator.');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyLessonAccess, { once: true });
  } else {
    applyLessonAccess();
  }
})();
