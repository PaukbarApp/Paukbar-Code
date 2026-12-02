// PDFs in the browser (website only). pdf.js is loaded on first use from pdf/ next to index.html
// (legacy build: older phones too). It draws pages as pictures and never runs scripts from a PDF.
let lib = null;
const base = () => new URL('pdf/', document.baseURI).href;
const err = code => Object.assign(new Error(code), { code });

export async function loadPdfJs() {
  if (!lib) {
    const url = `${base()}pdf.min.mjs`;
    lib = import(/* @vite-ignore */ url).then(m => { m.GlobalWorkerOptions.workerSrc = `${base()}pdf.worker.min.mjs`; return m; });
  }
  try { return await lib; } catch { lib = null; throw err('offline'); }
}

// The loading task owns the document: task.destroy() frees it (pdf.js 6 has no doc.destroy()).
async function open(blob) {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, enableXfa: false });
  try {
    return { task, doc: await task.promise };
  } catch (e) {
    task.destroy();
    throw err(e?.name === 'PasswordException' ? 'pdf_encrypted' : 'bad_pdf');
  }
}

async function pageToJpeg(doc, n, width, quality) {
  const page = await doc.getPage(n);
  const vp1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: width / vp1.width });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, canvas: c, viewport: vp }).promise;
  page.cleanup();
  return new Promise(res => c.toBlob(res, 'image/jpeg', quality));
}

// Page count + preview picture of page 1 (before uploading).
export async function pdfInfo(blob, thumbWidth = 480) {
  const { task, doc } = await open(blob);
  try { return { pages: doc.numPages, thumb: await pageToJpeg(doc, 1, thumbWidth, 0.72) }; } finally { task.destroy(); }
}

// Draws every page one after the other; onPage(i, objectUrl) as soon as a page is ready.
// Returns a stop function (closing the viewer stops the work).
export function renderPdfPages(blob, width, onPage, onError) {
  let stopped = false, task = null;
  (async () => {
    try {
      let doc;
      ({ task, doc } = await open(blob));
      for (let n = 1; n <= doc.numPages && !stopped; n++) {
        const jpg = await pageToJpeg(doc, n, width, 0.85);
        if (!stopped) onPage(n - 1, URL.createObjectURL(jpg));
      }
    } catch (e) { if (!stopped) onError?.(e); } finally { task?.destroy(); }
  })();
  return () => { stopped = true; };
}
