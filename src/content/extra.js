// Content modules written per release (helper-authored, validated by tools/validate-content.mjs).
import { TOPICS as LG4 } from './bvw.js';
import { TOPICS as LG2 } from './lg2.js';
import { TOPICS as BIO } from './biologie.js';
import { TOPICS as MARKT } from './markt.js';
// Markt topics (from the class notes) follow the overview topic 'bv-preis'.
const at = LG4.findIndex(t => t.id === 'bv-preis') + 1;
export const EXTRA_TOPICS = { lg4: [...LG4.slice(0, at), ...MARKT, ...LG4.slice(at)], lg2: LG2, biologie: BIO };
