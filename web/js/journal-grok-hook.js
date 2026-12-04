/* Journal Grok bootstrap — injects app without permanent index edits */
(function () {
  function inject() {
    if (!document.querySelector('link[href="/css/journal-grok.css"]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = '/css/journal-grok.css';
      document.head.appendChild(l);
    }
    if (!document.getElementById('journalGrokView')) {
      const sec = document.createElement('section');
      sec.className = 'app-view hidden';
      sec.id = 'journalGrokView';
      sec.setAttribute('aria-label', 'Journal Grok');
      const anchor = document.getElementById('appStoreView') || document.querySelector('main');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor);
      else document.body.appendChild(sec);
    }
    if (!document.querySelector('[data-open="journal-grok"]')) {
      const journalBtn = document.querySelector('[data-open="journal"]');
      if (journalBtn) {
        const btn = document.createElement('button');
        btn.className = 'app-icon';
        btn.dataset.open = 'journal-grok';
        btn.innerHTML = '<span class="app-art journal-grok-art"><svg viewBox="0 0 48 48" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 6h20l6 6v30H12z"/><path d="M32 6v7h7M18 22h14M18 28h14M18 34h9"/><circle cx="36" cy="36" r="7" fill="#f5a8c8" stroke="none"/><path d="M36 33v6M33 36h6" stroke="#fff" stroke-width="2"/></svg></span><b>Journal Grok</b>';
        journalBtn.parentNode.insertBefore(btn, journalBtn.nextSibling);
      }
    }
    document.querySelectorAll('[data-open="journal-grok"]').forEach(btn => {
      if (btn.dataset.jgBound) return;
      btn.dataset.jgBound = '1';
      btn.addEventListener('click', () => {
        setTimeout(() => {
          document.querySelectorAll('.app-view').forEach(v => v.classList.add('hidden'));
          const view = document.getElementById('journalGrokView');
          if (view) {
            view.classList.remove('hidden');
            window.ShytphoneJournalGrok?.open?.();
          }
          try { window.Telegram?.WebApp?.BackButton?.show(); } catch (_) {}
        }, 0);
      }, true);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
  else inject();
  setTimeout(inject, 300);
  setTimeout(inject, 1000);
})();
