(function(){
  try {
    const b64 = (window.__JG_B64||[]).join('');
    const bin = atob(b64);
    let s = '';
    for (let i = 0; i < bin.length; i++) s += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
    const code = decodeURIComponent(s);
    (0, eval)(code);
  } catch (e) { console.error('Journal Grok load failed', e); }
})();
