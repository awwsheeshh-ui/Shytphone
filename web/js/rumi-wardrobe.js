/* Rumi's wardrobe — accessories and outfits for the shared character.
 *
 * Every item is a plain SVG fragment drawn in the character's 200x200 space and
 * registered into a category (head, face, neck, outfit, ears, bow). Items only
 * ever ADD layers on top of the untouched base body, so Rumi stays recognisable.
 * Colours follow her secondary/accent colours through CSS variables.
 *
 * Add a new item later with:
 *   ShytCompanionArt.registerAccessory('head', 'myHat', { label, hidesBow?, parts: { head: ctx => '<svg fragment>' } })
 * Valid slot containers: back, outfit, band, head, neck, glasses, cups.
 */
(function (global) {
  'use strict';
  var Art = global.ShytCompanionArt;
  if (!Art || !Art.registerAccessory) return;

  var INK = Art.INK || '#6b463f';
  var SEC = 'style="fill:var(--rm-sec,#f49bb4)"', SEC1 = 'style="fill:var(--rm-s1,#ee8ca6)"', ACC = 'style="fill:var(--rm-acc,#f26d8b)"';
  var BODY = 'M100 53C141 51 176 76 177 117C178 153 148 175 100 175C52 175 22 153 23 117C24 76 59 51 100 53Z';
  var ST = ' stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  var ST2 = ' stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  var GOLD = 'fill="#ffd966"';

  function clip(ctx, id) { return '<clipPath id="' + ctx.uid + '-' + id + '"><path d="' + BODY + '"/></clipPath>'; }
  function flower(cx, cy, r, petal) {
    var s = '<g' + ST2 + '>';
    for (var i = 0; i < 5; i++) { var a = i * 72 * Math.PI / 180; s += '<circle cx="' + (cx + Math.cos(a) * r).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r).toFixed(1) + '" r="' + (r * 0.8).toFixed(1) + '" fill="' + petal + '"/>'; }
    return s + '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.7).toFixed(1) + '" fill="#ffe08a"/></g>';
  }
  function starPath(cx, cy, ro, ri) {
    var p = [];
    for (var i = 0; i < 10; i++) { var r = i % 2 ? ri : ro, a = (i * 36 - 90) * Math.PI / 180; p.push((cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1)); }
    return 'M' + p.join('L') + 'Z';
  }

  var add = Art.registerAccessory;

  /* ----------------------------------------------------------------- head */
  add('head', 'beanie', { label: 'Beanie', icon: '🧶', hidesBow: true, parts: { head: function () {
    return '<g' + ST + '><path d="M58 70C56 42 78 28 100 28C122 28 144 42 142 70Z" ' + SEC + '/>' +
      '<path d="M76 66C74 48 80 38 88 32M100 64V30M124 66C126 48 120 38 112 32" fill="none" stroke-width="2" opacity=".35"/>' +
      '<rect x="54" y="62" width="92" height="15" rx="7.5" ' + SEC1 + '/><path d="M64 66V74M76 66V74M88 66V74M100 66V74M112 66V74M124 66V74M136 66V74" fill="none" stroke-width="1.6" opacity=".35"/>' +
      '<circle cx="100" cy="25" r="9" fill="#fff8f6"/></g>';
  } } });
  add('head', 'crown', { label: 'Crown', icon: '👑', hidesBow: true, parts: { head: function () {
    return '<g' + ST + '><path d="M72 58L75 30L89 44L100 24L111 44L125 30L128 58Q100 66 72 58Z" ' + GOLD + '/>' +
      '<circle cx="75" cy="29" r="3.6" fill="#ff8fab"/><circle cx="100" cy="23" r="4" ' + ACC + '/><circle cx="125" cy="29" r="3.6" fill="#8fd3ff"/>' +
      '<path d="M76 54Q100 61 124 54" fill="none" stroke-width="1.8" opacity=".5"/></g>';
  } } });
  add('head', 'party', { label: 'Party hat', icon: '🎉', hidesBow: true, parts: { head: function () {
    return '<g transform="rotate(-9 100 62)"' + ST + '><path d="M100 6L126 64Q100 72 74 64Z" ' + ACC + '/>' +
      '<path d="M91 28L113 36M85 42L118 51M80 54L123 64" fill="none" stroke="#fff8f6" stroke-width="3.4" opacity=".85"/>' +
      '<circle cx="100" cy="7" r="6" fill="#ffe08a"/></g>';
  } } });
  add('head', 'flowers', { label: 'Flower crown', icon: '🌸', parts: { head: function () {
    return flower(66, 70, 6.5, '#ffd0e0') + flower(77, 57, 6, '#fff3a8') + flower(123, 57, 6, '#ffd0e0') + flower(134, 70, 6.5, '#fff3a8') +
      '<g fill="#8fd49b" stroke="' + INK + '" stroke-width="1.6"><ellipse cx="71" cy="63" rx="3.4" ry="1.8" transform="rotate(-40 71 63)"/><ellipse cx="129" cy="63" rx="3.4" ry="1.8" transform="rotate(40 129 63)"/></g>';
  } } });
  add('head', 'halo', { label: 'Halo', icon: '😇', parts: { head: function () {
    return '<ellipse cx="100" cy="17" rx="27" ry="7" fill="none" stroke="#ffe9a0" stroke-width="9" opacity=".35"/><ellipse cx="100" cy="17" rx="27" ry="7" fill="none" stroke="#ffd24d" stroke-width="5"/><ellipse cx="100" cy="16" rx="27" ry="7" fill="none" stroke="#fff4c4" stroke-width="1.6" opacity=".9"/>';
  } } });
  add('head', 'tophat', { label: 'Top hat', icon: '🎩', hidesBow: true, parts: { head: function () {
    return '<g' + ST + '><ellipse cx="100" cy="64" rx="46" ry="9" fill="#3b3140"/><path d="M75 64L77 20Q100 14 123 20L125 64Q100 71 75 64Z" fill="#4a3f52"/>' +
      '<path d="M76 54Q100 61 124 54L124.6 45Q100 52 75.5 45Z" ' + ACC + '/><path d="M82 24V56" fill="none" stroke="#fff" stroke-width="2.4" opacity=".25"/></g>';
  } } });
  add('head', 'witch', { label: 'Witch hat', icon: '🧙', hidesBow: true, parts: { head: function () {
    return '<g' + ST + '><ellipse cx="100" cy="64" rx="50" ry="9" fill="#5a3f8a"/><path d="M82 64Q88 30 104 8Q108 34 120 64Q100 70 82 64Z" fill="#6c4ba3"/>' +
      '<path d="M84 56Q101 63 118 56L116 47Q100 54 86 47Z" ' + ACC + '/><path d="' + starPath(100, 36, 5, 2.2) + '" fill="#ffe08a" stroke="none"/></g>';
  } } });

  /* ----------------------------------------------------------------- face */
  add('face', 'round', { label: 'Round glasses', icon: '👓', parts: { glasses: function () {
    return '<g fill="rgba(255,255,255,.16)"' + ST + '><circle cx="70" cy="113" r="15"/><circle cx="130" cy="113" r="15"/><path d="M85 111Q100 103 115 111M55 111L40 108M145 111L160 108" fill="none"/></g>' +
      '<path d="M60 106Q66 101 74 102" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>';
  } } });
  add('face', 'sunglasses', { label: 'Sunglasses', icon: '🕶️', parts: { glasses: function () {
    return '<g' + ST + '><path d="M54 104H86Q88 126 70 128Q54 126 54 104Z" fill="#2c2433"/><path d="M114 104H146Q146 126 130 128Q112 126 114 104Z" fill="#2c2433"/><path d="M86 108Q100 102 114 108M54 106L40 104M146 106L160 104" fill="none"/></g>' +
      '<path d="M59 109L68 109M119 109L128 109" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>';
  } } });
  add('face', 'hearts', { label: 'Heart glasses', icon: '💖', parts: { glasses: function () {
    return '<g opacity=".92"' + ST + '><path d="M70 128C52 117 50 104 58 100C64 97 70 101 70 105C70 101 76 97 82 100C90 104 88 117 70 128Z" ' + ACC + '/><path d="M130 128C112 117 110 104 118 100C124 97 130 101 130 105C130 101 136 97 142 100C150 104 148 117 130 128Z" ' + ACC + '/><path d="M86 108Q100 102 114 108M55 108L40 106M145 108L160 106" fill="none"/></g>' +
      '<path d="M58 106Q60 103 64 103M118 106Q120 103 124 103" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>';
  } } });
  add('face', 'stars', { label: 'Star shades', icon: '⭐', parts: { glasses: function () {
    return '<g' + ST + '><path d="' + starPath(70, 114, 17, 7.5) + '" fill="#ffd966"/><path d="' + starPath(130, 114, 17, 7.5) + '" fill="#ffd966"/><path d="M86 112Q100 106 114 112M55 108L40 106M145 108L160 106" fill="none"/></g>';
  } } });

  /* ----------------------------------------------------------------- neck */
  add('neck', 'scarf', { label: 'Scarf', icon: '🧣', parts: { neck: function () {
    return '<g' + ST + '><path d="M130 160L146 192L126 196L116 164Z" ' + SEC1 + '/><path d="M32 147C62 161 138 161 168 147L171 162C140 177 60 177 29 162Z" ' + SEC + '/>' +
      '<path d="M138 172L134 180M130 170L127 178M141 184L137 190" fill="none" stroke-width="2" opacity=".4"/><path d="M52 154L50 168M76 158L75 172M100 160V174M124 158L125 172M148 154L150 168" fill="none" stroke-width="1.8" opacity=".3"/></g>';
  } } });
  add('neck', 'bowtie', { label: 'Bow tie', icon: '🎀', parts: { neck: function () {
    return '<g' + ST + '><path d="M100 152L76 139Q70 150 76 163Z" ' + ACC + '/><path d="M100 152L124 139Q130 150 124 163Z" ' + ACC + '/><rect x="93" y="144" width="14" height="16" rx="5" ' + SEC1 + '/></g>';
  } } });
  add('neck', 'bell', { label: 'Bell collar', icon: '🔔', parts: { neck: function () {
    return '<path d="M48 147Q100 172 152 147" fill="none" stroke="' + INK + '" stroke-width="10" stroke-linecap="round"/><path d="M48 147Q100 172 152 147" fill="none" style="stroke:var(--rm-sec,#f49bb4)" stroke-width="6" stroke-linecap="round"/>' +
      '<g' + ST + '><circle cx="100" cy="166" r="8.5" ' + GOLD + '/><path d="M91.5 166H108.5" fill="none" stroke-width="2"/><circle cx="100" cy="170" r="1.8" fill="' + INK + '" stroke="none"/></g>';
  } } });
  add('neck', 'pendant', { label: 'Star pendant', icon: '✨', parts: { neck: function () {
    return '<path d="M58 143Q100 176 142 143" fill="none" stroke="#e0b24f" stroke-width="2.4" stroke-linecap="round"/><path d="' + starPath(100, 172, 11, 5) + '" ' + GOLD + ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>';
  } } });

  /* --------------------------------------------------------------- outfits */
  add('outfit', 'sweater', { label: 'Knit sweater', icon: '🧶', parts: { outfit: function (c) {
    return '<defs>' + clip(c, 'oc') + '</defs><g clip-path="url(#' + c.uid + '-oc)"><path d="M10 146Q100 176 190 146V190H10Z" ' + SEC + '/>' +
      '<path d="M10 146Q100 176 190 146" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
      '<g fill="none" stroke="#fff" stroke-width="2.4" opacity=".4" stroke-linecap="round"><path d="M34 162V184M50 166V186M66 169V188M82 171V189M98 172V190M114 171V189M130 169V188M146 166V186M162 162V184"/></g></g>';
  } } });
  add('outfit', 'overalls', { label: 'Overalls', icon: '👖', parts: { outfit: function (c) {
    return '<defs>' + clip(c, 'oc') + '</defs><g clip-path="url(#' + c.uid + '-oc)"><path d="M10 154Q100 164 190 154V190H10Z" fill="#7aa6d9"/>' +
      '<path d="M55 132L68 160M145 132L132 160" stroke="#7aa6d9" stroke-width="9" stroke-linecap="round" fill="none"/>' +
      '<g fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".75"><path d="M10 154Q100 164 190 154"/></g><rect x="82" y="166" width="36" height="14" rx="4" fill="#9ec0ea" stroke="' + INK + '" stroke-width="2"/></g>' +
      '<circle cx="58" cy="140" r="3.2" ' + SEC + ' stroke="' + INK + '" stroke-width="1.6"/><circle cx="142" cy="140" r="3.2" ' + SEC + ' stroke="' + INK + '" stroke-width="1.6"/>';
  } } });
  add('outfit', 'sailor', { label: 'Sailor collar', icon: '⚓', parts: { outfit: function (c) {
    return '<defs>' + clip(c, 'oc') + '</defs><g clip-path="url(#' + c.uid + '-oc)"><path d="M10 146L100 186L190 146V190H10Z" fill="#fff8f6"/><path d="M10 146L100 186L190 146L190 156L100 196L10 156Z" fill="#5d7fc4"/>' +
      '<path d="M10 152L100 192M190 152L100 192" stroke="#fff" stroke-width="2.4" fill="none"/></g>' +
      '<path d="M100 170L92 182L100 178L108 182Z" ' + ACC + ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>';
  } } });
  add('outfit', 'pajamas', { label: 'Pajamas', icon: '🌙', parts: { outfit: function (c) {
    var s = '<defs>' + clip(c, 'oc') + '</defs><g clip-path="url(#' + c.uid + '-oc)"><path d="M10 140Q100 168 190 140V190H10Z" fill="#fff8f6"/>';
    for (var x = 0; x < 230; x += 22) s += '<path d="M' + x + ' 130L' + (x - 26) + ' 190" style="stroke:var(--rm-sec,#f49bb4)" stroke-width="9" opacity=".85"/>';
    return s + '<path d="M10 140Q100 168 190 140" fill="none" stroke="' + INK + '" stroke-width="3"/></g><circle cx="100" cy="160" r="3" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/>';
  } } });
  add('outfit', 'cape', { label: 'Hero cape', icon: '🦸', parts: {
    back: function () { return '<g' + ST + '><path d="M44 118C22 150 14 176 22 192L178 192C186 176 178 150 156 118Z" ' + ACC + '/><path d="M60 140C48 160 44 176 48 190M140 140C152 160 156 176 152 190" fill="none" stroke-width="2" opacity=".25"/></g>'; },
    neck: function () { return '<g' + ST + '><path d="M60 150Q100 168 140 150" fill="none" stroke-width="7"/><path d="M60 150Q100 168 140 150" fill="none" style="stroke:var(--rm-s1,#ee8ca6)" stroke-width="3.2"/><circle cx="100" cy="162" r="6.5" ' + GOLD + '/></g>'; }
  } });

  /* ----------------------------------------------------------------- ears */
  add('ears', 'headphones', { label: 'Headphones', icon: '🎧', parts: {
    band: function () { return '<path d="M32 112C22 14 178 14 168 112" fill="none" stroke="' + INK + '" stroke-width="10.5" stroke-linecap="round"/><path d="M32 112C22 14 178 14 168 112" fill="none" stroke="#5b4655" stroke-width="6.5" stroke-linecap="round"/><path d="M52 62C70 36 130 36 148 62" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".35"/>'; },
    cups: function () {
      return '<g class="sc-cups"' + ST + '><rect x="14" y="98" width="27" height="40" rx="12" ' + ACC + '/><rect x="159" y="98" width="27" height="40" rx="12" ' + ACC + '/>' +
        '<rect x="20" y="106" width="9" height="24" rx="4.5" fill="#fff" opacity=".35" stroke="none"/><rect x="171" y="106" width="9" height="24" rx="4.5" fill="#fff" opacity=".35" stroke="none"/></g>';
    }
  } });
  add('ears', 'earmuffs', { label: 'Fluffy earmuffs', icon: '☁️', parts: {
    band: function () { return '<path d="M34 112C26 26 174 26 166 112" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M34 112C26 26 174 26 166 112" fill="none" stroke="#fff8f6" stroke-width="3.4" stroke-linecap="round"/>'; },
    cups: function () { return '<g fill="#fff8f6"' + ST2 + '><circle cx="30" cy="118" r="16"/><circle cx="170" cy="118" r="16"/><circle cx="24" cy="110" r="7" fill="#fff"/><circle cx="176" cy="110" r="7" fill="#fff"/></g>'; }
  } });

  /* ------------------------------------------------------------------ bows */
  add('bow', 'classic', { label: 'Classic bow', icon: '🎀', parts: {} });
  add('bow', 'none', { label: 'No bow', icon: '∅', hidesBow: true, parts: {} });
  add('bow', 'polka', { label: 'Polka bow', icon: '🔴', parts: { head: function () {
    return '<g fill="#fff8f6" opacity=".9"><circle cx="82" cy="36" r="2.8"/><circle cx="90" cy="43" r="2.2"/><circle cx="122" cy="35" r="2.8"/><circle cx="115" cy="43" r="2.2"/><circle cx="76" cy="42" r="1.8"/><circle cx="128" cy="42" r="1.8"/></g>';
  } } });
  add('bow', 'starclip', { label: 'Star clip', icon: '⭐', hidesBow: true, parts: { head: function () {
    return '<g' + ST2 + '><path d="' + starPath(82, 44, 14, 6.5) + '" ' + GOLD + '/><path d="' + starPath(115, 48, 9, 4) + '" fill="#ffe9a0"/></g>';
  } } });
  add('bow', 'heartclip', { label: 'Heart pin', icon: '💗', hidesBow: true, parts: { head: function () {
    return '<path d="M96 62C78 50 74 36 84 31C91 28 96 33 96 37C96 33 101 28 108 31C118 36 114 50 96 62Z" ' + ACC + ' stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/><path d="M85 38Q87 35 91 36" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>';
  } } });
})(typeof window !== 'undefined' ? window : globalThis);
