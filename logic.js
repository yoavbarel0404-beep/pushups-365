// לוח התוכנית וספירת החזרות. בלי DOM, כדי שאפשר יהיה לבדוק ב-node.
// הלוגיקה של החובות משוכפלת ב-Plan.java, ושתי הגרסאות חייבות להישאר זהות.
export const START = '2027-01-01', DAYS = 365; // 1.1.2027 עד 31.12.2027 בחצות

const utc = d => { const [y, m, x] = d.split('-').map(Number); return Date.UTC(y, m - 1, x) / 864e5; };
export const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const localDate = (t = new Date()) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
export const dayNo = d => utc(d) - utc(START) + 1;           // 1 ביום הראשון, 0 ומטה לפני ההתחלה
export const dateOf = n => iso(utc(START) + n - 1);
export const target = d => { const n = dayNo(d); return n >= 1 && n <= DAYS ? n : 0; };

// מצב: {since, done:{date:n}, missed:[{date,ordered}], penalty, partner:{code,me,name}, rights:[{date,used}], out:[msg], last}
// since = יום ההתקנה; ימים שלפניו אינם חוב.
export const PENALTY = 10;
export const fresh = today => ({ since: today, done: {}, missed: [], penalty: 0, partner: null, rights: [], out: [], last: '' });
export function debts(s, today) {
  const res = [];
  const from = Math.max(1, dayNo(s.since)), to = Math.min(DAYS, dayNo(today) - 1);
  for (let n = from; n <= to; n++) {
    const date = dateOf(n), left = n - (s.done[date] || 0);
    if (left > 0) res.push({ date, left });
  }
  return res;
}
export const owed = (s, today) => debts(s, today).reduce((a, d) => a + d.left, 0) + s.penalty;
export const leftToday = (s, today) => Math.max(0, target(today) - (s.done[today] || 0));
// השעון המעורר: ב-23:45 מצלצל גם על מה שנשאר להיום. בחצות מה שנשאר הופך לחוב והצלצול נמשך.
export const RING_AT = 23 * 60 + 45;
export function ringing(s, now) {
  const t = localDate(now), late = now.getHours() * 60 + now.getMinutes() >= RING_AT;
  return owed(s, t) + (late ? leftToday(s, t) : 0);
}
// רושם ימים שפוספסו ומכין הודעה לשותף
export function rollover(s, today) {
  for (const { date } of debts(s, today)) if (!s.missed.some(m => m.date === date)) {
    s.missed.push({ date, ordered: false });
    if (s.partner) s.out.push({ t: 'miss', date });
  }
}
// חזרה נזקפת לחוב הישן ביותר, אחר כך לעונש, ורק אז להיום
export function addRep(s, today) {
  rollover(s, today);
  const d = debts(s, today)[0]?.date;
  if (!d && s.penalty > 0) { s.penalty--; return; }
  const day = d || (target(today) ? today : null);
  if (day) s.done[day] = (s.done[day] || 0) + 1;
}
// הזכות לשלוח עונש תקפה רק ביום שאחרי הפספוס
export const right = (s, today) => s.rights.find(r => !r.used && dayNo(r.date) === dayNo(today) - 1) || null;
export function order(s, today) {
  const r = right(s, today);
  if (!r) return false;
  r.used = true; s.out.push({ t: 'order', date: r.date });
  return true;
}
export function pair(s, code, me) { s.partner = { code, me, name: '' }; s.rights = []; s.last = ''; s.out = [{ t: 'hello' }]; }
export function unpair(s) { s.partner = null; s.rights = []; s.out = []; s.last = ''; }
// מחזיר 'miss' / 'order' / 'hello' אם קרה משהו חדש, אחרת ''
export function receive(s, m, today) {
  if (!s.partner) return '';
  const first = !s.partner.name;
  if (m.name) s.partner.name = m.name;
  if (m.t === 'hello') { if (first && !s.out.some(o => o.t === 'hello')) s.out.push({ t: 'hello' }); return first ? 'hello' : ''; }
  if (m.t === 'miss' && dayNo(m.date) === dayNo(today) - 1 && !s.rights.some(r => r.date === m.date)) {
    s.rights.push({ date: m.date, used: false }); return 'miss';
  }
  if (m.t === 'order') {
    const x = s.missed.find(x => x.date === m.date && !x.ordered);
    if (x && dayNo(today) - dayNo(m.date) <= 2) { x.ordered = true; s.penalty += PENALTY; return 'order'; }
  }
  return '';
}

// ---- זיהוי שכיבת סמיכה ----
const angle = (a, b, c) => {
  const u = [a.x - b.x, a.y - b.y, a.z - b.z], v = [c.x - b.x, c.y - b.y, c.z - b.z];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return Math.acos(Math.max(-1, Math.min(1, dot / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * 180 / Math.PI;
};
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });

export class RepCounter {
  constructor() { this.count = 0; this.reset(); }
  reset() { this.phase = 'find'; this.elbow = null; this.top = 0; this.seen = 0; this.bad = 0; this.lowAt = 0; this.low = 0; }
  // lm = נקודות מנורמלות בתמונה, w = נקודות עולם במטרים, aspect = רוחב/גובה, t = אלפיות שנייה
  // מחזיר {rep, hint, depth}
  update(lm, w, aspect, t) {
    const lost = () => { if (t - this.seen > 1500) this.reset(); return { rep: false, hint: this.phase === 'find' ? 'noBody' : null, depth: 0 }; };
    if (!lm || !w) return lost();
    const vis = i => lm[i].visibility ?? 1;
    // הזרוע שנראית טוב יותר; אם שתיהן ברורות, ממוצע
    const arms = [[11, 13, 15], [12, 14, 16]].map(a => ({ a, v: Math.min(...a.map(vis)) }));
    const best = Math.max(arms[0].v, arms[1].v);
    if (best < 0.5) return lost();
    const use = arms.filter(x => x.v > 0.5 && x.v > best - 0.25);
    this.seen = t;

    const sh = mid(w[11], w[12]), hip = mid(w[23], w[24]);
    const len = Math.hypot(sh.x - hip.x, sh.y - hip.y, sh.z - hip.z) || 1;
    const lean = Math.asin(Math.min(1, Math.abs(hip.y - sh.y) / len)) * 180 / Math.PI; // 0 שוכב, 90 עומד
    let raw = 0, reach = 0;
    for (const { a: [s, e, h] } of use) {
      raw += angle(w[s], w[e], w[h]) / use.length;
      reach += (lm[h].y - lm[s].y) / aspect / use.length;    // גובה הכתף מעל כף היד
    }
    const onHands = use.every(({ a: [s, , h] }) => lm[h].y > lm[s].y - (this.phase === 'find' ? 0 : 0.06));
    if (lean > 55 || !onHands) {
      if (++this.bad > 5) this.reset();
      return { rep: false, hint: 'getDown', depth: 0 };
    }
    this.bad = 0;
    this.elbow = this.elbow === null ? raw : this.elbow * 0.4 + raw * 0.6;
    const el = this.elbow, depth = Math.max(0, Math.min(1, (150 - el) / 50));

    if (this.phase === 'find') {
      if (el > 145) { this.phase = 'up'; this.top = reach; }
      return { rep: false, hint: this.phase === 'up' ? 'ready' : 'armsUp', depth };
    }
    if (this.phase === 'up') {
      this.top = Math.max(reach, this.top * 0.995);          // מתאים את עצמו אם הטלפון או הגוף זזו
      // גם המרפק התכופף וגם הכתפיים באמת ירדו
      // בצילום חזיתי המרפק נראה פחות כפוף, אז ירידה עמוקה של הכתפיים מפצה
      if ((el < 105 && reach < this.top * 0.78) || (el < 130 && reach < this.top * 0.5)) { if (++this.low >= 2) { this.phase = 'down'; this.lowAt = t; } }
      else this.low = 0;
      return { rep: false, hint: null, depth };
    }
    if (el > 142 && reach > this.top * 0.8 && t - this.lowAt > 200) {
      this.phase = 'up'; this.low = 0; this.top = reach; this.count++;
      return { rep: true, hint: null, depth };
    }
    return { rep: false, hint: null, depth };
  }
}
