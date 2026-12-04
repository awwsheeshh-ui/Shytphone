/* Journal Grok openApp hook — does not modify app.js */
(function () {
  const tryHook = () => {
    const view = document.getElementById('journalGrokView');
    if (!view) return;
    document.querySelectorAll('[data-open="journal-grok"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        setTimeout(() => {
          document.querySelectorAll('.app-view').forEach(v => v.classList.add('hidden'));
          view.classList.remove('hidden');
          window.ShytphoneJournalGrok?.open?.();
          try { window.Telegram?.WebApp?.BackButton?.show(); } catch (_) {}
        }, 0);
      }, true);
    });
    document.querySelectorAll('[data-reopen="journal-grok"]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.app-view').forEach(v => v.classList.add('hidden'));
        view.classList.remove('hidden');
        window.ShytphoneJournalGrok?.open?.();
      });
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryHook);
  else setTimeout(tryHook, 100);
})();
