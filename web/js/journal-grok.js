/* Journal Grok — load Phase 1 core from known-good commit, then add mountShell */
(function () {
  const URL = 'https://cdn.jsdelivr.net/gh/awwsheeshh-ui/Shytphone@a6bc3f5b4ed3ec7644a907ac6e58ee13c1927c06/web/js/journal-grok.js';
  function patchAndRun(code) {
    const mount = "function mountShell(){const v=view();if(!v||v.querySelector('.jg-screen'))return;v.innerHTML=window.__JG_SHELL||'';}\n";
    const needle = 'function init() {\n    const v = view();\n    if (!v) return;';
    const repl = mount + 'function init() {\n    mountShell();\n    const v = view();\n    if (!v) return;';
    if (code.indexOf(needle) !== -1) code = code.replace(needle, repl);
    else if (code.indexOf('function init()') !== -1) {
      code = code.replace('function init() {', mount + 'function init() { mountShell();');
    }
    (0, eval)(code);
  }
  fetch(URL)
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(patchAndRun)
    .catch(function (e) {
      console.error('Journal Grok failed to load core', e);
      window.ShytphoneJournalGrok = {
        open: function () { alert('Journal Grok failed to load. Check network.'); },
        close: function () {},
        init: function () {}
      };
    });
})();
