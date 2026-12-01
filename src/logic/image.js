// Browser-only: shrink phone photos before storing or sending them. With maxBytes the JPEG
// quality goes down step by step (and, if needed, the size) until the file fits.
const bytesOf = dataUrl => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 3 / 4);
export async function downscaleImage(file, maxSide = 1024, quality = 0.7, maxBytes = Infinity) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let side = maxSide;
    for (;;) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      let q = quality;
      let out = c.toDataURL('image/jpeg', q);
      while (bytesOf(out) > maxBytes && q > 0.4) { q = Math.round((q - 0.1) * 10) / 10; out = c.toDataURL('image/jpeg', q); }
      if (bytesOf(out) <= maxBytes || side <= 400) return out;
      side = Math.round(side * 0.8);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const type = head.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}
