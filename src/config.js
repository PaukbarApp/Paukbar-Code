// Business-model switches. For now Paukbar is free for the user's school (spec §18).
export const PREMIUM_ENABLED = false;
// Filled in once the owner provides them; empty = button hidden.
export const SUPPORT_URL = '';      // e.g. a PayPal.me link
export const CONTACT_EMAIL = 'paukbar.feedback@gmail.com'; // where bug reports and ideas go
// Paukbar server (Supabase, Frankfurt). Both values are public by design: access is
// controlled by the database rules in supabase/schema.sql. Never put a secret key here.
export const SERVER_URL = 'https://phxotatzywstsgokadou.supabase.co';
export const SERVER_KEY = 'sb_publishable_MEeJsphNsRQ_ssKVsoeeyg_KUjrMsLr';
