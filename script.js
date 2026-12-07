const phrases = ["clear structure", "practical English", "teacher guidance"];
    let index = 0;
    let charIndex = 0;
    let isDeleting = false;

    function type() {
      const text = phrases[index];
      const element = document.getElementsByClassName('typing')[0]; // Select the first element

      if (isDeleting) {
        element.innerHTML = text.substring(0, charIndex - 1);
      } else {
        element.innerHTML = text.substring(0, charIndex + 1);
      }

      charIndex = isDeleting ? charIndex - 1 : charIndex + 1;

      if (!isDeleting && charIndex === text.length + 1) {
        isDeleting = true;
      }

      if (isDeleting && charIndex === 0) {
        isDeleting = false;
        index = (index + 1) % phrases.length;
      }

      setTimeout(type, isDeleting ? 100 : 200);
    }

    document.addEventListener('DOMContentLoaded', type);


    /* === For Menu Links === */

  const buttons = document.querySelectorAll('.dropdown-title');

  buttons.forEach(btn => {
    btn.setAttribute('aria-expanded', 'false');
    const list = btn.nextElementSibling;
    if (list) list.setAttribute('aria-hidden', 'true');

    btn.addEventListener('click', () => {
      const list = btn.nextElementSibling;
      if (!list) return;

      const isOpening = !list.classList.contains('open');
      if (isOpening) {
        list.classList.add('open');
        list.setAttribute('aria-hidden', 'false');
        btn.setAttribute('aria-expanded', 'true');
        // Use the actual content height: long levels are never clipped.
        list.style.maxHeight = list.scrollHeight + 'px';
      } else {
        list.style.maxHeight = list.scrollHeight + 'px';
        requestAnimationFrame(() => {
          list.style.maxHeight = '0px';
          list.classList.remove('open');
          list.setAttribute('aria-hidden', 'true');
          btn.setAttribute('aria-expanded', 'false');
        });
      }
    });
  });

  // Keep the full list visible after mobile/desktop layout changes.
  window.addEventListener('resize', () => {
    document.querySelectorAll('.child.open').forEach(list => {
      list.style.maxHeight = list.scrollHeight + 'px';
    });
  });


/* Accessible responsive navigation for the homepage and protected lesson viewer. */
(() => {
  function initResponsiveNavigation() {
    const toggle = document.querySelector('.lesson-mobile-menu-toggle, .mobile-menu-toggle');
    const sidebar = document.querySelector('.aside');
    if (!toggle || !sidebar || toggle.dataset.menuReady === 'true') return;

    let overlay = document.querySelector('.lesson-mobile-menu-overlay, .mobile-menu-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = toggle.classList.contains('lesson-mobile-menu-toggle')
        ? 'lesson-mobile-menu-overlay'
        : 'mobile-menu-overlay';
      overlay.hidden = true;
      document.body.appendChild(overlay);
    }

    toggle.dataset.menuReady = 'true';
    if (!sidebar.id) sidebar.id = 'site-navigation';
    toggle.setAttribute('aria-controls', sidebar.id);
    toggle.setAttribute('aria-haspopup', 'true');

    const isMobile = () => window.matchMedia('(max-width: 767px)').matches;
    let isOpen = false;
    let lastFocusedElement = null;

    function setMenuOpen(open, options = {}) {
      const shouldOpen = Boolean(open && isMobile());
      isOpen = shouldOpen;

      sidebar.classList.toggle('active', shouldOpen);
      document.body.classList.toggle('menu-open', shouldOpen);
      document.body.classList.toggle('lesson-menu-open', shouldOpen);
      toggle.setAttribute('aria-expanded', String(shouldOpen));
      toggle.setAttribute('aria-label', shouldOpen ? 'Close navigation menu' : 'Open navigation menu');
      toggle.setAttribute('title', shouldOpen ? 'Close navigation menu' : 'Open navigation menu');
      overlay.hidden = !shouldOpen;
      overlay.setAttribute('aria-hidden', String(!shouldOpen));
      sidebar.setAttribute('aria-hidden', String(isMobile() && !shouldOpen));
      sidebar.inert = isMobile() && !shouldOpen;

      if (shouldOpen) {
        lastFocusedElement = document.activeElement;
        requestAnimationFrame(() => {
          const firstItem = sidebar.querySelector('.nav a, .dropdown-title, .sidebar-auth-actions a, .lesson-sidebar-cabinet');
          if (firstItem) firstItem.focus();
        });
      } else if (options.restoreFocus && toggle.isConnected) {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', () => {
      setMenuOpen(!isOpen);
    });

    overlay.addEventListener('click', () => {
      setMenuOpen(false, { restoreFocus: true });
    });

    sidebar.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link && (link.closest('.nav') || link.closest('.sidebar-auth-actions') || link.closest('.lesson-sidebar-cabinet'))) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', event => {
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false, { restoreFocus: true });
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = [...sidebar.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )].filter(el => !el.hidden && el.getAttribute('aria-hidden') !== 'true');

      if (!focusable.length) {
        event.preventDefault();
        toggle.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === sidebar)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (!isMobile()) {
        isOpen = false;
        sidebar.classList.remove('active');
        document.body.classList.remove('menu-open', 'lesson-menu-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open navigation menu');
        overlay.hidden = true;
        overlay.setAttribute('aria-hidden', 'true');
        sidebar.removeAttribute('aria-hidden');
        sidebar.inert = false;
      } else {
        sidebar.setAttribute('aria-hidden', String(!isOpen));
        sidebar.inert = !isOpen;
      }
    });

    // Correct initial state and make the closed off-canvas menu unreachable by keyboard.
    if (isMobile()) {
      sidebar.setAttribute('aria-hidden', 'true');
      sidebar.inert = true;
    } else {
      sidebar.removeAttribute('aria-hidden');
      sidebar.inert = false;
    }
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation menu');
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initResponsiveNavigation, { once: true });
  } else {
    initResponsiveNavigation();
  }
})();
