// File checks of the Edge Function "materials" (Deno; tested with node). Nothing here trusts the phone.
import { PDFDocument } from 'pdf-lib';

export const MAX_PDF = 10485760; // 10 MB
export const MAX_PAGES = 40;
export const MAX_IMAGE = 1048576; // one picture page
export const MAX_THUMB = 307200; // preview picture

export class CheckError extends Error {
  constructor(code) { super(code); this.code = code; }
}

// A PDF: starts with %PDF-, opens, is not password-protected, has 1–40 pages.
export async function checkPdf(bytes) {
  if (!bytes?.length) throw new CheckError('missing_file');
  if (bytes.length > MAX_PDF) throw new CheckError('too_big');
  if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-')) throw new CheckError('bad_pdf');
  let pages;
  try { pages = (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount(); } catch (e) {
    throw new CheckError(e?.name === 'EncryptedPDFError' || /encrypted/i.test(String(e?.message)) ? 'pdf_encrypted' : 'bad_pdf');
  }
  if (pages < 1) throw new CheckError('bad_pdf');
  if (pages > MAX_PAGES) throw new CheckError('too_many_pages');
  return { pages };
}

// A JPEG: starts with FF D8 FF and is not too big.
export function checkJpeg(bytes, max = MAX_IMAGE) {
  if (!bytes?.length) throw new CheckError('missing_file');
  if (bytes.length > max) throw new CheckError('too_big');
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new CheckError('bad_image');
  return true;
}
