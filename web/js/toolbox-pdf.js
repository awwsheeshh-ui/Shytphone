/* Toolbox · PDF Compressor for the Telegram Mini App.
 *
 * Android does this with the native PdfRenderer. A Mini App has no native PDF
 * API, so the bypass is: render each page with pdf.js (loaded on demand from a
 * CDN, only when this tool is used), re-encode every page as a JPEG, and write a
 * fresh PDF ourselves (one JPEG image per page, DCTDecode). Nothing is uploaded.
 *
 * Like the Android tool, pages are rebuilt as images, so text stops being
 * selectable. If the result is not smaller than the original it is discarded.
 */
(() => {
  'use strict';
  const PDFJS_VERSION = '4.10.38';
  const PDFJS_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VERSION + '/build/';
  const MAX_PAGES = 120;
  const MAX_INPUT_BYTES = 60 * 1024 * 1024;
  const MAX_EDGE_PX = 2600;

  // scale 1 = 72 dpi. Values mirror the Android "small / balanced / best" levels.
  const QUALITY = {
    small:    { scale: 1.35, jpeg: 0.5 },
    balanced: { scale: 1.8,  jpeg: 0.66 },
    best:     { scale: 2.4,  jpeg: 0.82 },
  };

  const fixed = n => (Math.round(n * 100) / 100).toString();

  /** pages: [{ width, height (PDF points), imageWidth, imageHeight, jpeg:Uint8Array }] -> Uint8Array */
  function buildPdf(pages) {
    if (!pages.length) throw new Error('This PDF has no pages.');
    const enc = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    const push = part => { const bytes = typeof part === 'string' ? enc.encode(part) : part; chunks.push(bytes); length += bytes.length; };
    const beginObject = id => { offsets[id] = length; push(id + ' 0 obj\n'); };

    // Object ids: 1 catalog, 2 pages, then 3 objects per page (page, content, image).
    push('%PDF-1.4\n');
    beginObject(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    const kids = pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
    beginObject(2); push('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids + '] >>\nendobj\n');
    pages.forEach((page, i) => {
      const pageId = 3 + i * 3, contentId = pageId + 1, imageId = pageId + 2;
      const w = fixed(page.width), h = fixed(page.height);
      beginObject(pageId);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /Im0 ' + imageId + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + contentId + ' 0 R >>\nendobj\n');
      const content = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q';
      beginObject(contentId);
      push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\nendobj\n');
      beginObject(imageId);
      push('<< /Type /XObject /Subtype /Image /Width ' + page.imageWidth + ' /Height ' + page.imageHeight + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + page.jpeg.length + ' >>\nstream\n');
      push(page.jpeg);
      push('\nendstream\nendobj\n');
    });
    const count = 3 + pages.length * 3;
    const xrefAt = length;
    let xref = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
    for (let id = 1; id < count; id++) xref += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
    push(xref + 'trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n');

    const out = new Uint8Array(length);
    let at = 0;
    for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
    return out;
  }

  let pdfjsPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_BASE + 'pdf.min.mjs').then(lib => {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.min.mjs';
        try {
          // Cross-origin module workers must be wrapped in a same-origin blob.
          const wrapper = URL.createObjectURL(new Blob(['import "' + PDFJS_BASE + 'pdf.worker.min.mjs";'], { type: 'text/javascript' }));
          lib.GlobalWorkerOptions.workerPort = new Worker(wrapper, { type: 'module' });
        } catch (_) { /* pdf.js falls back to running without a worker */ }
        window.pdfjsLib = lib;
        return lib;
      }).catch(error => {
        pdfjsPromise = null;
        throw new Error('Could not load the PDF engine. Check your connection and try again.');
      });
    }
    return pdfjsPromise;
  }

  function canvasJpeg(canvas, quality) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? blob.arrayBuffer().then(b => resolve(new Uint8Array(b))) : reject(new Error('Could not encode a page.')), 'image/jpeg', quality));
  }

  async function compressPdf(file, level, onProgress) {
    const cfg = QUALITY[level] || QUALITY.balanced;
    if (file.size > MAX_INPUT_BYTES) throw new Error('This PDF is larger than 60 MB. Try a smaller file.');
    const lib = await loadPdfJs();
    const data = new Uint8Array(await file.arrayBuffer());
    let doc;
    try { doc = await lib.getDocument({ data }).promise; }
    catch (error) {
      if (error?.name === 'PasswordException') throw new Error('Password-protected PDFs are not supported.');
      throw new Error('This file could not be read as a PDF.');
    }
    try {
      if (doc.numPages > MAX_PAGES) throw new Error('This PDF has ' + doc.numPages + ' pages. The limit is ' + MAX_PAGES + '.');
      const pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        onProgress?.(n - 1, doc.numPages);
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(cfg.scale, MAX_EDGE_PX / Math.max(base.width, base.height));
        const view = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(view.width));
        canvas.height = Math.max(1, Math.round(view.height));
        const context = canvas.getContext('2d', { alpha: false });
        context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport: view }).promise;
        const jpeg = await canvasJpeg(canvas, cfg.jpeg);
        pages.push({ width: base.width, height: base.height, imageWidth: canvas.width, imageHeight: canvas.height, jpeg });
        canvas.width = canvas.height = 0; // release the bitmap right away
        page.cleanup();
      }
      onProgress?.(doc.numPages, doc.numPages);
      const bytes = buildPdf(pages);
      return { blob: new Blob([bytes], { type: 'application/pdf' }), pages: pages.length, originalBytes: file.size, bytes: bytes.length };
    } finally {
      try { await doc.destroy(); } catch (_) {}
    }
  }

  window.ToolboxPdf = { buildPdf, compressPdf, QUALITY, PDFJS_VERSION };
})();
