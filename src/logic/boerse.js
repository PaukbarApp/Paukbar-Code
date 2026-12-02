// Börse rules shared by the upload sheet, the fake server and the lists (the database checks the same again).
import { COHORTS } from './cohort.js';

export const CATEGORIES = ['lernzettel', 'mitschrift'];
export const CATEGORY_LABEL = { lernzettel: 'Lernzettel', mitschrift: 'Mitschrift' };
export const CATEGORY_PLURAL = { lernzettel: 'Lernzettel', mitschrift: 'Mitschriften' };
export const MAX_COHORTS = 3;
export const LIMITS = { pdfBytes: 10485760, pdfPages: 40, images: 6, title: 80, description: 300, reason: 300, report: 200 };
export const PAGE_SIZE = 30;
export const REPORT_REASONS = ['Arbeitsblatt oder Klausur von Lehrkräften', 'Namen oder Gesichter', 'Falsch oder Unsinn', 'Beleidigend', 'Etwas anderes'];
export const REJECT_REASONS = ['Arbeitsblatt oder Klausur von Lehrkräften', 'Namen oder Gesichter', 'Nicht lesbar', 'Falsches Fach', 'Doppelt', 'Kein Lernmaterial'];
export const STATUS_LABEL = { pending: 'Wartet auf Freigabe', visible: 'Freigegeben', rejected: 'Abgelehnt', hidden: 'Wird geprüft', deleted: 'Im Papierkorb' };
export const UPLOAD_ERROR_TEXT = {
  no_title: 'Gib einen Titel ein (höchstens 80 Zeichen).',
  no_subject: 'Wähl ein Fach.',
  bad_category: 'Wähl Lernzettel oder Mitschrift.',
  too_many_cohorts: `Höchstens ${MAX_COHORTS} Klassen.`,
  too_long: 'Die Beschreibung ist zu lang (höchstens 300 Zeichen).',
  no_file: 'Wähl eine PDF oder Fotos.',
  too_many_images: `Höchstens ${LIMITS.images} Fotos.`,
  too_big: 'Die Datei ist größer als 10 MB.',
  too_many_pages: 'Mehr als 40 Seiten.',
  bad_pdf: 'Das ist keine PDF-Datei (oder sie ist kaputt).',
  pdf_encrypted: 'Die PDF ist passwortgeschützt.',
  bad_image: 'Ein Foto ist kein JPEG-Bild.',
  missing_file: 'Eine Datei ist nicht angekommen. Versuch es nochmal.',
  bad_meta: 'Etwas an den Angaben stimmt nicht.',
  rate_limited: 'Zu viele Uploads in kurzer Zeit. Warte ein paar Minuten.',
  banned: 'Dein Konto ist gesperrt. Du kannst nichts teilen.',
  offline: 'Keine Verbindung – nochmal versuchen.',
  not_signed_in: 'Bitte melde dich erst an.',
};

// Known classes only, each once, in the given order, at most MAX_COHORTS.
export function cleanCohorts(list) {
  return [...new Set((list || []).filter(c => COHORTS.includes(c)))].slice(0, MAX_COHORTS);
}

// First problem of an upload (null = fine). images = number of photos; a PDF gives pdfBytes + pdfPages.
export function uploadError({ title, subjectId, category, cohorts = [], description = '', images = 0, pdfBytes = 0, pdfPages = 0 }) {
  const t = String(title || '').trim();
  if (!t || t.length > LIMITS.title) return 'no_title';
  if (!subjectId) return 'no_subject';
  if (!CATEGORIES.includes(category)) return 'bad_category';
  if ((cohorts || []).length > MAX_COHORTS) return 'too_many_cohorts';
  if (String(description || '').length > LIMITS.description) return 'too_long';
  if (pdfBytes) {
    if (pdfBytes > LIMITS.pdfBytes) return 'too_big';
    if (pdfPages > LIMITS.pdfPages) return 'too_many_pages';
    return null;
  }
  if (!images) return 'no_file';
  if (images > LIMITS.images) return 'too_many_images';
  return null;
}

export function formatBytes(n) {
  if (!n) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}
