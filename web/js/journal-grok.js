/* =========================================================
   Journal Grok — Phase 1
   New app (does not touch Notes or existing Journal)
   ========================================================= */
(() => {
  const STORAGE_KEY = 'shytphone-journal-grok-v1';

  const telegramUserId = Number(window.Telegram?.WebApp?.initDataUnsafe?.user?.id) || 0;
  const accountScope = telegramUserId > 0 ? 'shytphone:user:' + telegramUserId + ':' : 'shytphone:guest:';
  const store = {
    get: (k) => {
      try { return JSON.parse(localStorage.getItem(accountScope + k)); } catch { return null; }
    },
    set: (k, v) => {
      localStorage.setItem(accountScope + k, JSON.stringify(v));
      window.ShytphonePreferences?.changed?.(k);
    }
  };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let journals = store.get(STORAGE_KEY) || [];
  let currentJournalId = null;
  let currentPageIndex = 0;
  let createCfg = {
    size: '9:16',
    format: 'page',
    orientation: 'portrait',
    paperStyle: 'lined',
    paperColor: '#ffffff',
    book: 'single',
    template: null
  };

  let tool = 'pen';
  let strokeColor = '#2a2430';
  let strokeWidth = 2.2;
  let drawing = false;
  let lastX = 0, lastY = 0;
  let strokes = [];
  let textBoxes = [];

  const view = () => document.getElementById('journalGrokView');
  const $ = (sel, root = view()) => root?.querySelector(sel);
  const $$ = (sel, root = view()) => [...(root?.querySelectorAll(sel) || [])];

  function showScreen(name) {
    $$('.jg-screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  }

  function saveAll() {
    flushCurrentPage();
    store.set(STORAGE_KEY, journals);
  }

  function flushCurrentPage() {
    const j = journals.find(x => x.id === currentJournalId);
    if (!j || !j.pages[currentPageIndex]) return;
    const canvas = $('.jg-draw-layer');
    j.pages[currentPageIndex].strokes = strokes.slice();
    j.pages[currentPageIndex].texts = textBoxes.map(t => ({
      id: t.id,
      x: t.x,
      y: t.y,
      text: t.el?.textContent || t.text || '',
      color: t.color || '#2a2430',
      size: t.size || 16
    }));
    if (canvas) {
      try { j.pages[currentPageIndex].snapshot = canvas.toDataURL('image/png'); } catch (_) {}
    }
  }

  function renderHome() {
    const grid = $('.jg-journal-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const newCard = document.createElement('button');
    newCard.type = 'button';
    newCard.className = 'jg-journal-card jg-new-card';
    newCard.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
      <span>New Journal</span>`;
    newCard.addEventListener('click', () => {
      resetCreateCfg();
      showScreen('create');
      renderCreate();
    });
    grid.appendChild(newCard);

    journals.forEach(j => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'jg-journal-card';
      const pageCount = j.pages?.length || 1;
      card.innerHTML = `
        <div class="cover" style="background:${j.coverColor || 'linear-gradient(160deg,#fce8f0,#e8d5f0)'}">
          <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 7h23l6 6v28H10z"/><path d="M33 7v7h6M16 21h17M16 27h17"/></svg>
        </div>
        <div class="meta">
          <strong>${escapeHtml(j.title || 'Untitled')}</strong>
          <small>${pageCount} page${pageCount === 1 ? '' : 's'} · ${formatDate(j.updatedAt)}</small>
        </div>`;
      card.addEventListener('click', () => openJournal(j.id));
      grid.appendChild(card);
    });
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function resetCreateCfg() {
    createCfg = {
      size: '9:16',
      format: 'page',
      orientation: 'portrait',
      paperStyle: 'lined',
      paperColor: '#ffffff',
      book: 'single',
      template: null
    };
  }

  function renderCreate() {
    $$('.jg-create-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === (createCfg._tab || 'customize'));
    });
    $$('.jg-create-panel').forEach(p => {
      p.style.display = p.dataset.panel === (createCfg._tab || 'customize') ? 'block' : 'none';
    });

    const prev = $('.jg-paper-preview');
    if (prev) {
      prev.className = 'jg-paper-preview';
      if (createCfg.paperStyle === 'lined') prev.classList.add('lined');
      if (createCfg.paperStyle === 'dotted') prev.classList.add('dotted');
      if (createCfg.paperStyle === 'grid') prev.classList.add('grid');
      if (createCfg.paperStyle === 'notebook') prev.classList.add('notebook', 'lined');
      if (createCfg.book === 'open') prev.classList.add('book-open');
      prev.style.backgroundColor = createCfg.paperColor || '#fff';
    }

    $$('.jg-chip[data-size]').forEach(c => c.classList.toggle('selected', c.dataset.size === createCfg.size));
    $$('.jg-chip[data-format]').forEach(c => c.classList.toggle('selected', c.dataset.format === createCfg.format));
    $$('.jg-chip[data-orient]').forEach(c => c.classList.toggle('selected', c.dataset.orient === createCfg.orientation));
    $$('.jg-style-item').forEach(s => s.classList.toggle('selected', s.dataset.style === createCfg.paperStyle));
    $$('.jg-color-swatch').forEach(s => s.classList.toggle('selected', s.dataset.color === createCfg.paperColor));
    $$('.jg-book-item').forEach(b => b.classList.toggle('selected', b.dataset.book === createCfg.book));
  }

  function bindCreate() {
    $$('.jg-create-tab').forEach(t => {
      t.addEventListener('click', () => {
        createCfg._tab = t.dataset.tab;
        renderCreate();
      });
    });
    $$('.jg-chip[data-size]').forEach(c => c.addEventListener('click', () => { createCfg.size = c.dataset.size; renderCreate(); }));
    $$('.jg-chip[data-format]').forEach(c => c.addEventListener('click', () => { createCfg.format = c.dataset.format; renderCreate(); }));
    $$('.jg-chip[data-orient]').forEach(c => c.addEventListener('click', () => { createCfg.orientation = c.dataset.orient; renderCreate(); }));
    $$('.jg-style-item').forEach(s => s.addEventListener('click', () => { createCfg.paperStyle = s.dataset.style; createCfg.template = null; renderCreate(); }));
    $$('.jg-color-swatch').forEach(s => s.addEventListener('click', () => { createCfg.paperColor = s.dataset.color; renderCreate(); }));
    $$('.jg-book-item').forEach(b => b.addEventListener('click', () => { createCfg.book = b.dataset.book; renderCreate(); }));
    $$('.jg-template-card').forEach(t => t.addEventListener('click', () => {
      createCfg.template = t.dataset.template;
      createCfg.paperStyle = t.dataset.style || 'lined';
      renderCreate();
      $$('.jg-template-card').forEach(x => x.classList.toggle('selected', x === t));
    }));

    $('.jg-create-btn')?.addEventListener('click', createJournal);
    $('.jg-reset-btn')?.addEventListener('click', () => { resetCreateCfg(); renderCreate(); });
  }

  function createJournal() {
    const id = uid();
    const now = Date.now();
    const title = createCfg.template
      ? createCfg.template.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
      : 'My Journal';
    const journal = {
      id,
      title,
      createdAt: now,
      updatedAt: now,
      coverColor: createCfg.paperColor === '#ffffff' ? 'linear-gradient(160deg,#fce8f0,#e8d5f0)' : createCfg.paperColor,
      config: { ...createCfg },
      pages: [{
        id: uid(),
        paperStyle: createCfg.paperStyle,
        paperColor: createCfg.paperColor,
        strokes: [],
        texts: [],
        snapshot: null
      }]
    };
    journals.unshift(journal);
    saveAll();
    openJournal(id);
  }

  function openJournal(id) {
    const j = journals.find(x => x.id === id);
    if (!j) return;
    currentJournalId = id;
    currentPageIndex = 0;
    showScreen('editor');
    loadPage();
    $('.jg-editor-title').textContent = j.title || 'Journal';
  }

  function loadPage() {
    const j = journals.find(x => x.id === currentJournalId);
    if (!j) return;
    const page = j.pages[currentPageIndex] || j.pages[0];
    strokes = (page.strokes || []).slice();
    textBoxes = [];

    const canvasEl = $('.jg-page-canvas');
    if (canvasEl) {
      canvasEl.className = 'jg-page-canvas paper-' + (page.paperStyle || 'lined');
      canvasEl.style.backgroundColor = page.paperColor || '#fff';
    }

    const wrap = $('.jg-canvas-wrap');
    let drawCanvas = $('.jg-draw-layer');
    if (drawCanvas) drawCanvas.remove();
    drawCanvas = document.createElement('canvas');
    drawCanvas.className = 'jg-draw-layer';
    const pageEl = $('.jg-page-canvas');
    if (pageEl) {
      const w = pageEl.offsetWidth || 360;
      const h = Math.max(pageEl.offsetHeight || 520, 520);
      drawCanvas.width = w * 2;
      drawCanvas.height = h * 2;
      drawCanvas.style.width = w + 'px';
      drawCanvas.style.height = h + 'px';
      pageEl.appendChild(drawCanvas);
      pageEl.style.minHeight = h + 'px';
    }

    const ctx = drawCanvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokes.forEach(s => {
      if (!s.points || s.points.length < 2) return;
      ctx.strokeStyle = s.color || '#2a2430';
      ctx.lineWidth = s.width || 2.2;
      ctx.globalCompositeOperation = s.eraser ? 'destination-out' : 'source-over';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
      ctx.stroke();
    });
    ctx.globalCompositeOperation = 'source-over';

    let textLayer = $('.jg-text-layer');
    if (textLayer) textLayer.innerHTML = '';
    else {
      textLayer = document.createElement('div');
      textLayer.className = 'jg-text-layer';
      pageEl?.appendChild(textLayer);
    }
    (page.texts || []).forEach(t => addTextBox(t.x, t.y, t.text, t.id, t.color, t.size));

    const nav = $('.jg-page-nav-label');
    if (nav) nav.textContent = (currentPageIndex + 1) + ' / ' + j.pages.length;

    bindDrawing(drawCanvas);
  }

  function bindDrawing(canvas) {
    if (!canvas) return;
    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      const touch = e.touches ? e.touches[0] : e;
      return {
        x: (touch.clientX - r.left),
        y: (touch.clientY - r.top)
      };
    };

    const start = (e) => {
      if (tool === 'text') return;
      e.preventDefault();
      drawing = true;
      const p = getPos(e);
      lastX = p.x; lastY = p.y;
      const stroke = {
        color: strokeColor,
        width: tool === 'eraser' ? 16 : strokeWidth,
        eraser: tool === 'eraser',
        points: [{ x: p.x, y: p.y }]
      };
      strokes.push(stroke);
      const ctx = canvas.getContext('2d');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };

    const move = (e) => {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      const stroke = strokes[strokes.length - 1];
      if (!stroke) return;
      stroke.points.push({ x: p.x, y: p.y });
      const ctx = canvas.getContext('2d');
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      lastX = p.x; lastY = p.y;
    };

    const end = () => {
      if (!drawing) return;
      drawing = false;
      saveAll();
    };

    canvas.onpointerdown = start;
    canvas.onpointermove = move;
    canvas.onpointerup = end;
    canvas.onpointercancel = end;
    canvas.onpointerleave = end;
    canvas.ontouchstart = start;
    canvas.ontouchmove = move;
    canvas.ontouchend = end;
  }

  function addTextBox(x, y, text = '', id = null, color = '#2a2430', size = 16) {
    const layer = $('.jg-text-layer');
    if (!layer) return;
    const box = document.createElement('div');
    box.className = 'jg-text-box';
    box.contentEditable = 'true';
    box.style.left = x + 'px';
    box.style.top = y + 'px';
    box.style.color = color;
    box.style.fontSize = size + 'px';
    box.textContent = text || '';
    box.dataset.id = id || uid();
    layer.appendChild(box);

    const entry = { id: box.dataset.id, x, y, el: box, color, size, text: text || '' };
    textBoxes.push(entry);

    box.addEventListener('focus', () => {
      $$('.jg-text-box').forEach(b => b.classList.remove('selected'));
      box.classList.add('selected');
    });
    box.addEventListener('blur', () => {
      entry.text = box.textContent;
      saveAll();
    });
    box.addEventListener('input', () => { entry.text = box.textContent; });

    let dragging = false, ox = 0, oy = 0;
    box.addEventListener('pointerdown', (e) => {
      if (e.detail > 1) return;
      dragging = true;
      ox = e.clientX - box.offsetLeft;
      oy = e.clientY - box.offsetTop;
      box.setPointerCapture?.(e.pointerId);
    });
    box.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const nx = e.clientX - ox;
      const ny = e.clientY - oy;
      box.style.left = nx + 'px';
      box.style.top = ny + 'px';
      entry.x = nx; entry.y = ny;
    });
    box.addEventListener('pointerup', () => { dragging = false; saveAll(); });

    if (!text) setTimeout(() => box.focus(), 50);
    return box;
  }

  function setTool(name) {
    tool = name;
    $$('.jg-tool[data-tool]').forEach(t => t.classList.toggle('active', t.dataset.tool === name));
  }

  function addPage() {
    flushCurrentPage();
    const j = journals.find(x => x.id === currentJournalId);
    if (!j) return;
    j.pages.push({
      id: uid(),
      paperStyle: j.config?.paperStyle || 'lined',
      paperColor: j.config?.paperColor || '#ffffff',
      strokes: [],
      texts: [],
      snapshot: null
    });
    j.updatedAt = Date.now();
    currentPageIndex = j.pages.length - 1;
    saveAll();
    loadPage();
  }

  function prevPage() {
    if (currentPageIndex <= 0) return;
    flushCurrentPage();
    currentPageIndex--;
    loadPage();
  }

  function nextPage() {
    const j = journals.find(x => x.id === currentJournalId);
    if (!j) return;
    if (currentPageIndex >= j.pages.length - 1) {
      addPage();
      return;
    }
    flushCurrentPage();
    currentPageIndex++;
    loadPage();
  }

  function open() {
    const v = view();
    if (!v) return;
    v.classList.remove('hidden');
    showScreen('home');
    renderHome();
  }

  function close() {
    flushCurrentPage();
    saveAll();
    view()?.classList.add('hidden');
  }

  function init() {
    const v = view();
    if (!v) return;

    $('[data-jg-back-home]')?.addEventListener('click', () => {
      close();
    });

    $('[data-jg-back-create]')?.addEventListener('click', () => {
      showScreen('home');
      renderHome();
    });

    $('[data-jg-back-editor]')?.addEventListener('click', () => {
      flushCurrentPage();
      saveAll();
      showScreen('home');
      renderHome();
    });

    $('.jg-fab')?.addEventListener('click', () => {
      resetCreateCfg();
      showScreen('create');
      renderCreate();
    });

    $$('.jg-tool[data-tool]').forEach(t => {
      t.addEventListener('click', () => {
        setTool(t.dataset.tool);
        if (t.dataset.tool === 'text') {
          const page = $('.jg-page-canvas');
          if (page) addTextBox(40, 80, '');
        }
      });
    });
    $$('.jg-tool-color').forEach(c => {
      c.addEventListener('click', () => {
        strokeColor = c.dataset.color;
        $$('.jg-tool-color').forEach(x => x.classList.toggle('active', x === c));
      });
    });

    $('[data-jg-prev]')?.addEventListener('click', prevPage);
    $('[data-jg-next]')?.addEventListener('click', nextPage);
    $('[data-jg-add-page]')?.addEventListener('click', addPage);

    $('[data-jg-save]')?.addEventListener('click', () => {
      flushCurrentPage();
      saveAll();
      const btn = $('[data-jg-save]');
      if (btn) {
        const old = btn.textContent;
        btn.textContent = '✓';
        setTimeout(() => { btn.textContent = old; }, 900);
      }
    });

    bindCreate();
    setTool('pen');
  }

  window.ShytphoneJournalGrok = { open, close, init };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
