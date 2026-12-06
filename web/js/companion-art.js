/* Shytphone companion — character art.
 *
 * One layered SVG. Every expression is the SAME body, ears, forelock, bow,
 * feet and whiskers; only the face / arm / effect layers fade in and out
 * (driven by the data-expr attribute and companion.css), so her proportions
 * and colours can never drift between states.
 */
(function (global) {
  'use strict';

  var INK = '#6b463f';          // dark brown outline
  var U = 'sc';                 // per-instance id prefix (gradients, clip paths)
  var EXPRESSIONS = [
    'idle', 'happy', 'angry', 'sad', 'sleepy', 'sleeping', 'surprised',
    'mischievous', 'love', 'bored', 'sassy', 'yawn', 'eating',
    'excited', 'curious', 'shy', 'confused', 'blushing', 'laughing', 'thinking', 'dancing'
  ];

  var line = 'fill="none" stroke="' + INK + '" stroke-linecap="round" stroke-linejoin="round"';

  function heart(cx, cy) {
    return '<path d="M' + cx + ' ' + (cy + 11) + 'C' + (cx - 14) + ' ' + (cy + 1) + ' ' + (cx - 12) + ' ' + (cy - 11) + ' ' + (cx - 4) + ' ' + (cy - 11) +
      'C' + cx + ' ' + (cy - 11) + ' ' + cx + ' ' + (cy - 7) + ' ' + cx + ' ' + (cy - 7) + 'C' + cx + ' ' + (cy - 7) + ' ' + cx + ' ' + (cy - 11) + ' ' + (cx + 4) + ' ' + (cy - 11) +
      'C' + (cx + 12) + ' ' + (cy - 11) + ' ' + (cx + 14) + ' ' + (cy + 1) + ' ' + cx + ' ' + (cy + 11) + 'Z" fill="#f47d9c" stroke="#d9587c" stroke-width="2"/>';
  }

  function star(cx, cy, r) {
    var s = r * 0.28;
    return '<path d="M' + cx + ' ' + (cy - r) + 'Q' + (cx + s) + ' ' + (cy - s) + ' ' + (cx + r) + ' ' + cy + 'Q' + (cx + s) + ' ' + (cy + s) + ' ' + cx + ' ' + (cy + r) +
      'Q' + (cx - s) + ' ' + (cy + s) + ' ' + (cx - r) + ' ' + cy + 'Q' + (cx - s) + ' ' + (cy - s) + ' ' + cx + ' ' + (cy - r) + 'Z" fill="#ffe08a" stroke="#e0b24f" stroke-width="1.6" stroke-linejoin="round"/>';
  }

  function cloud(cx, cy) {
    return '<g fill="#fff8f6" stroke="' + INK + '" stroke-width="2"><circle cx="' + cx + '" cy="' + cy + '" r="7"/><circle cx="' + (cx + 8) + '" cy="' + (cy + 3) + '" r="6"/><circle cx="' + (cx - 7) + '" cy="' + (cy + 4) + '" r="5.5"/></g>';
  }

  function arm(side) {
    // Hangs down from its shoulder at (0,0); poses rotate it in CSS.
    return '<g class="sc-arm sc-arm-' + side + '"><path d="M0 -3C-9 -3-12 9-10 22C-8 33 8 33 10 22C12 9 9 -3 0 -3Z" fill="url(#' + U + '-g-body)" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/></g>';
  }

  function svg(opts) {
    U = (opts && opts.uid) || 'sc';
    return '' +
'<svg class="sc-art" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pink cat-like companion" data-expr="idle" data-uid="' + U + '" focusable="false">' +
'<defs>' +
'<radialGradient id="' + U + '-g-body" cx=".42" cy=".3" r=".85"><stop offset="0" style="stop-color:var(--rm-b0,#fff2f3)"/><stop offset=".55" style="stop-color:var(--rm-b1,#ffdce2)"/><stop offset="1" style="stop-color:var(--rm-b2,#f6bdca)"/></radialGradient>' +
'<linearGradient id="' + U + '-g-ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rm-e0,#ffe3e7)"/><stop offset="1" style="stop-color:var(--rm-e1,#f9c3cd)"/></linearGradient>' +
'<linearGradient id="' + U + '-g-bow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rm-s0,#fbb7c6)"/><stop offset="1" style="stop-color:var(--rm-s1,#ee8ca6)"/></linearGradient>' +
'<radialGradient id="' + U + '-g-blush"><stop offset="0" style="stop-color:var(--rm-accent,#f26d8b)" stop-opacity=".78"/><stop offset="1" style="stop-color:var(--rm-accent,#f26d8b)" stop-opacity="0"/></radialGradient>' +
'</defs>' +
'<g class="sc-all">' +
  '<g class="sc-slot" data-slot="back"></g>' +

  /* feet */
  '<g class="sc-feet" fill="url(#' + U + '-g-body)" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
    '<path d="M50 170C43 172 38 179 43 185C50 189 67 188 77 181C81 175 73 168 62 168Z"/>' +
    '<path d="M150 170C157 172 162 179 157 185C150 189 133 188 123 181C119 175 127 168 138 168Z"/>' +
  '</g>' +

  /* ears (dark brown inner ear) */
  '<g class="sc-ear sc-ear-l"><path d="M30 100C23 78 25 56 32 38C49 41 69 52 84 68Z" fill="url(#' + U + '-g-ear)" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/>' +
    '<path d="M37 88C33 74 34 60 38 48C49 52 60 59 70 68Z" fill="#7b4a3a" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></g>' +
  '<g class="sc-ear sc-ear-r"><path d="M170 100C177 78 175 56 168 38C151 41 131 52 116 68Z" fill="url(#' + U + '-g-ear)" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/>' +
    '<path d="M163 88C167 74 166 60 162 48C151 52 140 59 130 68Z" fill="#7b4a3a" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></g>' +

  /* round, chubby body */
  '<path class="sc-body" d="M100 53C141 51 176 76 177 117C178 153 148 175 100 175C52 175 22 153 23 117C24 76 59 51 100 53Z" fill="url(#' + U + '-g-body)" stroke="' + INK + '" stroke-width="3.4" stroke-linejoin="round"/>' +
  /* soft watercolour shading */
  '<g class="sc-wash" pointer-events="none"><ellipse cx="100" cy="160" rx="62" ry="12" fill="#f4b3c1" opacity=".32"/><ellipse cx="124" cy="136" rx="30" ry="19" fill="#fbc8d2" opacity=".3"/><ellipse cx="63" cy="82" rx="22" ry="9" fill="#fff" opacity=".5" transform="rotate(-28 63 82)"/><ellipse cx="146" cy="96" rx="9" ry="14" fill="#fff" opacity=".22"/></g>' +

  '<g class="sc-slot" data-slot="outfit"></g>' +
  /* arms (hidden at rest, posed per expression) */
  '<g class="sc-arms">' + arm('l') + arm('r') + '</g>' +

  /* curled forelock */
  '<g class="sc-forelock"><path d="M76 77C70 57 84 42 102 44C123 46 129 67 115 79C104 87 83 86 76 77Z" fill="url(#' + U + '-g-body)" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/>' +
    '<path d="M112 70C113 60 101 56 93 62C85 69 89 81 100 81C110 81 113 73 107 67C102 63 95 67 98 72" ' + line + ' stroke-width="2.6"/>' +
    '<path d="M86 52Q92 47 100 47" ' + line + ' stroke="#fff" stroke-width="3" opacity=".6"/></g>' +

  '<g class="sc-slot" data-slot="band"></g>' +
  /* pink ribbon bow */
  '<g class="sc-bow" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M99 39C88 26 69 28 69 39C69 50 88 52 99 42Z" fill="url(#' + U + '-g-bow)"/>' +
    '<path d="M105 39C116 26 135 28 135 39C135 50 116 52 105 42Z" fill="url(#' + U + '-g-bow)"/>' +
    '<path d="M79 36Q86 38 91 42M125 36Q118 38 113 42" fill="none" stroke-width="1.6" opacity=".55"/>' +
    '<ellipse cx="102" cy="41" rx="6.2" ry="6" style="fill:var(--rm-s2,#ec86a1)"/>' +
  '</g>' +

  '<g class="sc-slot" data-slot="head"></g>' +
  /* ---- face ---- */
  '<g class="sc-face">' +
    '<g class="sc-whiskers" ' + line + ' stroke-width="1.9" opacity=".75"><path d="M37 111L53 113M35 121L53 121M39 131L54 128M163 111L147 113M165 121L147 121M161 131L146 128"/></g>' +

    /* cheeks */
    '<g class="l l-blush"><ellipse cx="60" cy="128" rx="13" ry="8" fill="url(#' + U + '-g-blush)"/><ellipse cx="140" cy="128" rx="13" ry="8" fill="url(#' + U + '-g-blush)"/></g>' +
    '<g class="l l-hatch" ' + line + ' stroke="#ea5f80" stroke-width="2"><path d="M52 126l3-4M57 127l3-4M62 128l3-4M138 128l3-4M143 127l3-4M148 126l3-4"/></g>' +
    '<g class="l l-puff" ' + line + ' stroke-width="2.4" opacity=".55"><path d="M46 122Q40 132 50 141M154 122Q160 132 150 141"/></g>' +

    /* eyes */
    '<g class="sc-look">' +
      '<g class="l l-dot" style="fill:var(--rm-eyes,#4a2a24)"><ellipse class="sc-eye" cx="70" cy="113" rx="6.3" ry="7.2"/><ellipse class="sc-eye" cx="130" cy="113" rx="6.3" ry="7.2"/></g>' +
      '<g class="l l-dotL" style="fill:var(--rm-eyes,#4a2a24)"><ellipse class="sc-eye" cx="70" cy="113" rx="6.3" ry="7.2"/></g>' +
      '<g class="l l-wink" ' + line + ' stroke-width="3.4"><path d="M120 115Q131 104 141 114"/></g>' +
      '<g class="l l-arc" ' + line + ' stroke-width="3.6"><path d="M59 117Q70 102 81 117M119 117Q130 102 141 117"/></g>' +
      '<g class="l l-squint" ' + line + ' stroke-width="3.6"><path d="M60 103L80 113L60 123M140 103L120 113L140 123"/></g>' +
      '<g class="l l-cry" ' + line + ' stroke-width="3.6"><path d="M61 106L80 115L61 124M139 106L120 115L139 124"/></g>' +
      '<g class="l l-lid"><g style="fill:var(--rm-eyes,#4a2a24)"><ellipse cx="70" cy="116" rx="6.4" ry="3.6"/><ellipse cx="130" cy="116" rx="6.4" ry="3.6"/></g><path d="M58 112Q70 108 82 113M118 113Q130 108 142 112" ' + line + ' stroke-width="3"/><path d="M62 123Q70 126 78 123M122 123Q130 126 138 123" ' + line + ' stroke-width="1.6" opacity=".5"/></g>' +
      '<g class="l l-sassy"><g style="fill:var(--rm-eyes,#4a2a24)"><ellipse cx="70" cy="115" rx="6.3" ry="4.4"/><ellipse cx="130" cy="115" rx="6.3" ry="4.4"/></g><path d="M58 108L82 112M142 108L118 112" ' + line + ' stroke-width="3.2"/></g>' +
      '<g class="l l-closed" ' + line + ' stroke-width="3.4"><path d="M59 112Q70 124 81 112M119 112Q130 124 141 112"/></g>' +
      '<g class="l l-wide"><g fill="#fff" stroke="' + INK + '" stroke-width="2.8"><circle cx="70" cy="113" r="9.5"/><circle cx="130" cy="113" r="9.5"/></g><g style="fill:var(--rm-eyes,#4a2a24)"><circle class="sc-eye" cx="70" cy="113" r="2.3"/><circle class="sc-eye" cx="130" cy="113" r="2.3"/></g></g>' +
      '<g class="l l-love">' + heart(70, 112) + heart(130, 112) + '</g>' +
    '</g>' +

    /* brows */
    '<g class="l l-brow-worry" ' + line + ' stroke-width="3.2"><path d="M58 99L81 93M142 99L119 93"/></g>' +
    '<g class="l l-brow-mad" ' + line + ' stroke-width="3.6"><path d="M56 94L82 103M144 94L118 103"/></g>' +

    /* mouths */
    '<g class="l l-m-idle" ' + line + ' stroke-width="2.9"><path d="M91 121Q95.5 128.5 100 121Q104.5 128.5 109 121"/></g>' +
    '<g class="l l-m-happy"><path d="M91 118Q95.5 124 100 118Q104.5 124 109 118" ' + line + ' stroke-width="2.6"/><path class="sc-chew" d="M92 124Q100 126.5 108 124Q107 136 100 136Q93 136 92 124Z" fill="#ea7d87" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="100" cy="132" rx="5" ry="2.6" fill="#f7a5aa"/></g>' +
    '<g class="l l-m-puff" ' + line + ' stroke-width="2.7"><path d="M88 126Q92 120 96 126Q100 131 104 126Q108 120 112 126"/></g>' +
    '<g class="l l-m-sad"><path d="M89 133Q93 121 100 126Q107 121 111 133Q100 127 89 133Z" fill="#e48a94" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/></g>' +
    '<g class="l l-m-yawn"><path d="M91 118Q100 114 109 118Q114 135 100 140Q86 135 91 118Z" fill="#ea7d87" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/><ellipse cx="100" cy="133" rx="7" ry="3.8" fill="#f7a5aa"/></g>' +
    '<g class="l l-m-o"><ellipse class="sc-talk" cx="100" cy="127" rx="4.6" ry="6" fill="#ea7d87" stroke="' + INK + '" stroke-width="2.4"/></g>' +
    '<g class="l l-m-smirk" ' + line + ' stroke-width="2.9"><path d="M90 124Q95 130 99 124Q104 130 113 119"/></g>' +
    '<g class="l l-m-pout" ' + line + ' stroke-width="2.8"><path d="M90 129Q95 122 100 127Q105 122 110 129"/></g>' +

    /* extra expression layers (excited, curious, shy, confused, laughing, thinking, dancing) */
    '<g class="l l-starry">' + star(70, 113, 11.5) + star(130, 113, 11.5) + '</g>' +
    '<g class="l l-brow-curious" ' + line + ' stroke-width="3.2"><path d="M58 96Q70 88 82 95M118 101L142 101"/></g>' +
    '<g class="l l-m-wavy" ' + line + ' stroke-width="2.8"><path d="M88 125Q94 119 100 125Q106 131 112 125"/></g>' +
    '<g class="l l-sweat"><path class="sc-tear" d="M147 76C142 83 143 90 147 90C151 90 152 83 147 76Z" fill="#cfeaf8" stroke="#7fb9dd" stroke-width="1.8"/></g>' +
    '<g class="l l-joy"><path d="M52 104C45 109 45 117 50 117C55 117 56 109 52 104Z" fill="#b6e2f7" stroke="#7fb9dd" stroke-width="1.8"/><path d="M148 104C155 109 155 117 150 117C145 117 144 109 148 104Z" fill="#b6e2f7" stroke="#7fb9dd" stroke-width="1.8"/></g>' +
    '<g class="l l-qmark"><g class="sc-qm" ' + line + ' stroke-width="4.2"><path d="M170 30Q170 17 181 17Q192 17 192 27Q192 34 183 38Q180 40 180 46"/><circle cx="180" cy="56" r="2.6" fill="' + INK + '" stroke="none"/></g></g>' +
    '<g class="l l-think"><g class="sc-th"><circle cx="160" cy="40" r="3.4" fill="#fff8f6" stroke="' + INK + '" stroke-width="2"/><circle cx="170" cy="27" r="5" fill="#fff8f6" stroke="' + INK + '" stroke-width="2"/>' + cloud(184, 8) + '<g fill="' + INK + '"><circle cx="177" cy="10" r="1.5"/><circle cx="184" cy="10" r="1.5"/><circle cx="191" cy="10" r="1.5"/></g></g></g>' +
    '<g class="l l-notes" ' + line + ' stroke-width="3"><g class="sc-spark-a"><path d="M16 70V54l9-2v14"/><circle cx="13" cy="70" r="3.4" fill="' + INK + '"/><circle cx="22" cy="66" r="3.4" fill="' + INK + '"/></g><g class="sc-spark-c"><path d="M180 84V70l8-2v12"/><circle cx="177" cy="84" r="3" fill="' + INK + '"/><circle cx="185" cy="80" r="3" fill="' + INK + '"/></g></g>' +

    /* effects */
    '<g class="l l-tears"><path class="sc-tear" d="M60 123C55 133 59 141 64 136C67 132 65 127 60 123Z" fill="#b6e2f7" stroke="#7fb9dd" stroke-width="1.8"/><path class="sc-tear sc-tear-2" d="M140 123C145 133 141 141 136 136C133 132 135 127 140 123Z" fill="#b6e2f7" stroke="#7fb9dd" stroke-width="1.8"/>' +
      '<path d="M62 120C70 126 66 140 52 150M138 120C130 126 134 140 148 150" fill="none" stroke="#9fd2ee" stroke-width="2" stroke-linecap="round" opacity=".7"/></g>' +
    '<g class="l l-vein" ' + line + ' stroke="#c9503f" stroke-width="2.7"><path d="M140 80Q146 82 146 88M156 80Q150 82 150 88M140 98Q146 96 146 90M156 98Q150 96 150 90"/></g>' +
    '<g class="l l-steam"><g class="sc-steam-l">' + cloud(13, 150) + '</g><g class="sc-steam-r">' + cloud(187, 146) + '</g></g>' +
    '<g class="l l-sparkle"><g class="sc-spark-a">' + star(17, 58, 10) + '</g><g class="sc-spark-b">' + star(184, 60, 8) + '</g><g class="sc-spark-c">' + star(8, 100, 5) + '</g><g class="sc-spark-d">' + star(192, 98, 5) + '</g></g>' +
  '</g>' +
  '<g class="sc-slot" data-slot="neck"></g>' +
  '<g class="sc-slot" data-slot="glasses"></g>' +
  '<g class="sc-slot" data-slot="cups"></g>' +

'</g></svg>';
  }

  /* ------------------------------------------------------------------
   * Modular look system: colours, accessories, expression metadata.
   * The base character above is never edited by customisation; colours are
   * CSS variables and accessories are plain SVG fragments dropped into fixed
   * slot containers, so new items/expressions can be registered later with
   * registerAccessory() / registerExpression() without touching the body.
   * ------------------------------------------------------------------ */
  var DEFAULT_COLORS = { primary: '#ffdce2', secondary: '#f49bb4', accent: '#f26d8b', eyes: '#4a2a24' };
  var HEX = /^#[0-9a-f]{6}$/i;
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(a) { return '#' + a.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function validColor(c, fallback) { return typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : fallback; }

  /** CSS custom properties (without the --rm- prefix) for a colour set. */
  function themeVars(colors) {
    colors = colors || {};
    var p = validColor(colors.primary, DEFAULT_COLORS.primary), q = validColor(colors.secondary, DEFAULT_COLORS.secondary);
    var a = validColor(colors.accent, DEFAULT_COLORS.accent), e = validColor(colors.eyes, DEFAULT_COLORS.eyes);
    var v = { accent: a, eyes: e };
    if (p === DEFAULT_COLORS.primary) { v.b0 = '#fff2f3'; v.b1 = '#ffdce2'; v.b2 = '#f6bdca'; v.e0 = '#ffe3e7'; v.e1 = '#f9c3cd'; }
    else { v.b0 = mix(p, '#ffffff', 0.62); v.b1 = p; v.b2 = mix(p, a, 0.25); v.e0 = mix(p, '#ffffff', 0.4); v.e1 = mix(p, a, 0.12); }
    if (q === DEFAULT_COLORS.secondary) { v.s0 = '#fbb7c6'; v.s1 = '#ee8ca6'; v.s2 = '#ec86a1'; }
    else { v.s0 = mix(q, '#ffffff', 0.3); v.s1 = q; v.s2 = mix(q, '#000000', 0.1); }
    v.sec = q; v.acc = a;
    return v;
  }

  var SLOTS = ['back', 'outfit', 'band', 'head', 'neck', 'glasses', 'cups'];
  var CATEGORIES = ['head', 'face', 'neck', 'outfit', 'ears', 'bow'];
  var registry = {};
  CATEGORIES.forEach(function (c) { registry[c] = {}; });

  /** def: { label, icon?, hidesBow?, hideBow?, parts: { slot: function(ctx) -> svg string } } */
  function registerAccessory(category, id, def) {
    if (!registry[category] || !id || !def || !def.parts) return false;
    registry[category][id] = def; return true;
  }
  function listAccessories(category) {
    var r = registry[category] || {};
    return Object.keys(r).map(function (id) { return { id: id, label: r[id].label || id, icon: r[id].icon || '' }; });
  }
  function hasAccessory(category, id) { return !!(registry[category] && registry[category][id]); }

  function resolveItems(look) {
    var items = (look && look.items) || {}, overlay = (look && look.overlay) || {}, out = {};
    CATEGORIES.forEach(function (c) {
      var u = items[c], o = overlay[c];
      // User choice wins; transient overlays (headphones while music plays,
      // weather scarf, ...) only fill an otherwise empty category.
      var pick = (u && u !== 'none' && hasAccessory(c, u)) ? u : ((o && o !== 'none' && hasAccessory(c, o)) ? o : (c === 'bow' ? 'classic' : 'none'));
      if (c === 'bow' && u && hasAccessory('bow', u)) pick = u;
      out[c] = pick;
    });
    return out;
  }

  /** Apply colours + accessories to one rendered svg (any instance). */
  function applyLook(el, look) {
    if (!el || !el.style) return;
    var vars = themeVars(look && look.colors);
    for (var k in vars) el.style.setProperty('--rm-' + k, vars[k]);
    var items = resolveItems(look), key = JSON.stringify(items);
    if (el.__lookKey === key) return;
    el.__lookKey = key;
    var ctx = { uid: el.getAttribute('data-uid') || 'sc' }, html = {}, hidesBow = false;
    SLOTS.forEach(function (sl) { html[sl] = ''; });
    CATEGORIES.forEach(function (c) {
      var def = registry[c][items[c]];
      if (!def) return;
      if (def.hidesBow) hidesBow = true;
      Object.keys(def.parts).forEach(function (sl) { if (html[sl] !== undefined) html[sl] += def.parts[sl](ctx); });
    });
    var slots = el.querySelectorAll('.sc-slot');
    for (var i = 0; i < slots.length; i++) slots[i].innerHTML = html[slots[i].getAttribute('data-slot')] || '';
    if (el.classList) { el.classList.toggle('acc-no-bow', hidesBow); el.classList.toggle('has-headphones', items.ears !== 'none'); }
    el.setAttribute('data-items', Object.keys(items).map(function (c) { return c + ':' + items[c]; }).join(' '));
  }

  /* Expression metadata for the studio / home. `expr` is the data-expr the
   * art understands; `anim` an optional looping/one-shot body animation. */
  var EXPRESSION_META = {};
  function registerExpression(id, meta) { EXPRESSION_META[id] = meta; if (EXPRESSIONS.indexOf(meta.expr || id) === -1) return false; return true; }
  [
    ['happy', 'Happy', '😊', 'happy', 'a-hop', 0, 0, 2400],
    ['excited', 'Excited', '🤩', 'excited', 'a-hop2', 0, 0, 3200],
    ['sleepy', 'Sleepy', '😴', 'sleepy', 'a-stretch', 0, 0, 3600],
    ['sad', 'Sad', '😢', 'sad', '', 0, 0, 3600],
    ['angry', 'Angry', '💢', 'angry', 'a-tantrum', 0, 0, 2600],
    ['curious', 'Curious', '🤔', 'curious', 'a-tilt-r', 3, -2, 3400],
    ['shy', 'Shy', '🙈', 'shy', 'a-wobble', -2.6, 3, 3400],
    ['confused', 'Confused', '😵‍💫', 'confused', 'a-tilt-l', 2, 0, 3400],
    ['blushing', 'Blushing', '😳', 'blushing', 'a-squish', 0, 0, 3400],
    ['laughing', 'Laughing', '😆', 'laughing', 'a-shake', 0, 0, 3000],
    ['thinking', 'Thinking', '💭', 'thinking', 'a-nod', 3.4, -3.4, 3600],
    ['dancing', 'Dancing', '💃', 'dancing', 'a-dance', 0, 0, 4400]
  ].forEach(function (r) { EXPRESSION_META[r[0]] = { id: r[0], label: r[1], emoji: r[2], expr: r[3], anim: r[4], look: [r[5], r[6]], ms: r[7] }; });
  var STUDIO_EXPRESSIONS = ['happy', 'excited', 'sleepy', 'sad', 'angry', 'curious', 'shy', 'confused', 'blushing', 'laughing', 'thinking', 'dancing'];
  var LOOK = {};
  Object.keys(EXPRESSION_META).forEach(function (k) { var m = EXPRESSION_META[k]; if (m.look && (m.look[0] || m.look[1])) LOOK[m.expr] = m.look; });

  global.ShytCompanionArt = {
    svg: svg, EXPRESSIONS: EXPRESSIONS, INK: INK,
    DEFAULT_COLORS: DEFAULT_COLORS, themeVars: themeVars, validColor: validColor,
    applyLook: applyLook, registerAccessory: registerAccessory, listAccessories: listAccessories, hasAccessory: hasAccessory,
    CATEGORIES: CATEGORIES, SLOTS: SLOTS, resolveItems: resolveItems,
    EXPRESSION_META: EXPRESSION_META, STUDIO_EXPRESSIONS: STUDIO_EXPRESSIONS, LOOK: LOOK, registerExpression: registerExpression
  };
})(typeof window !== 'undefined' ? window : globalThis);
