/* Public contact form: submissions are insert-only under Supabase RLS. */
(() => {
  const form = document.getElementById('contact-form');
  if (!form || !window.supabase?.createClient) return;

  const SUPABASE_URL = 'https://dtgspwsxwslntlayqcbe.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf';
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const status = document.getElementById('contact-status');
  const submit = document.getElementById('contact-submit');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = document.getElementById('contact-name')?.value.trim() || '';
    const phone = document.getElementById('contact-phone')?.value.trim() || '';
    const message = document.getElementById('contact-message')?.value.trim() || '';

    if (!name || !phone || !message) {
      status.textContent = 'Please complete all three fields.';
      status.className = 'error';
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Sending…';
    status.textContent = 'Sending your message…';
    status.className = '';

    const { error } = await client.from('contact_messages').insert({ name, phone, message });

    if (error) {
      status.textContent = 'Your message could not be sent. Please try again in a moment.';
      status.className = 'error';
      submit.disabled = false;
      submit.textContent = 'Send Message';
      return;
    }

    form.reset();
    status.textContent = 'Thank you. Your message has been sent to the administrator.';
    status.className = 'success';
    submit.disabled = false;
    submit.textContent = 'Send Message';
  });
})();
