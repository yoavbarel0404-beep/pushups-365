// שכבת הנתונים. באנדרואיד הכול יושב בקוד ה-Java (כי האזעקה חייבת לעבוד גם כשהמסך סגור); באייפון ובדפדפן, כאן.
import * as L from './logic.js';
const N = window.Native, KEY = 'pushups365';
export const isAndroid = !!N;
export const SERVER = 'https://ntfy.sh/';
export const today = () => L.localDate();

// ---- הצפנה: הקוד המשותף לא יוצא מהטלפונים. השרת רואה רק נושא אקראי ומידע מוצפן ----
const enc = new TextEncoder(), dec = new TextDecoder();
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const topic = async code => 'p365' + [...(await sha('topic:' + code))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
const key = async code => crypto.subtle.importKey('raw', await sha('key:' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function seal(code, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(code), enc.encode(JSON.stringify(obj))));
  return btoa(String.fromCharCode(...iv, ...ct));
}
export async function open(code, b64) {
  const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await key(code), b.slice(12))));
}
export function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(12))].map(b => A[b % 32]).join('');
}
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z2-9]/g, '');

// ntfy.sh לא מקבל הודעות מאתרים, רק מאפליקציות. לכן הדף רק קורא משם, ומה שהוא שולח עובר כקישור בוואטסאפ.
export async function outLink(site) {
  const s = web.load(), p = s.partner;
  const b = await seal(p.code, { from: s.id, name: p.me, list: s.out });
  return site + '#msg=' + b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function outSent() { web.load().out = []; web.save(); }
export async function takeMsg(b) { // קישור שהגיע מאייפון אחר
  const s = web.load(); if (!s.partner) return false;
  try {
    const o = await open(s.partner.code, b.replace(/-/g, '+').replace(/_/g, '/'));
    if (o.from !== s.id) for (const m of o.list) L.receive(s, { ...m, name: o.name }, today());
    web.save(); return true;
  } catch { return false; }
}

const web = {
  s: null,
  load() {
    if (!this.s) {
      try { this.s = JSON.parse(localStorage.getItem(KEY)); } catch {}
      this.s = { ...L.fresh(today()), ...this.s };
      this.s.id ??= newCode();
      navigator.storage?.persist?.();
    }
    L.rollover(this.s, today());
    return this.s;
  },
  save() { localStorage.setItem(KEY, JSON.stringify(this.s)); },
  async sync() {
    const s = this.load(); if (!s.partner || this.busy) return;
    this.busy = true;
    try {
      const { code } = s.partner, url = SERVER + await topic(code);
      const r = await fetch(`${url}/json?poll=1&since=${s.last || 'all'}`);
      for (const line of (await r.text()).split('\n')) if (line) {
        const m = JSON.parse(line); if (m.event !== 'message') continue;
        try { const o = await open(code, m.message); if (o.from !== s.id) L.receive(s, o, today()); } catch {}
        s.last = m.id;
      }
      this.save();
    } finally { this.busy = false; }
  },
};

export const get = () => N ? JSON.parse(N.state()) : web.load();
export function rep() { if (N) N.rep(); else { L.addRep(web.load(), today()); web.save(); } }
export function order() { if (N) N.order(); else { L.order(web.load(), today()); web.save(); } return sync(); }
export function pair(code, me) { if (N) N.pair(code, me); else { L.pair(web.load(), code, me); web.save(); } return sync(); }
export function unpair() { if (N) N.unpair(); else { L.unpair(web.load()); web.save(); } }
export const sync = async () => { if (N) N.sync(); else await web.sync().catch(() => {}); };
export const alarmOn = () => N ? N.alarm() : true;
export const testing = () => !!N?.testing();
