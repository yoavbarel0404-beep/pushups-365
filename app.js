import * as L from './logic.js';
import * as S from './store.js';
import { loadPose } from './pose.js';
const $ = id => document.getElementById(id), N = window.Native;
const put = (id, t) => { $(id).textContent = t; };
const reps = n => n === 1 ? 'שכיבה אחת' : `${n} שכיבות`;
const pretty = c => c.match(/.{1,4}/g).join('-');

// מה צריך לעשות עכשיו. תרגול לא נרשם.
function goal() {
  const s = S.get(), t = S.today(), owe = S.alarmOn() ? L.ringing(s, new Date()) : L.owed(s, t), left = L.leftToday(s, t);
  if (S.testing()) return { kind: 'test', n: 1 };
  if (owe) return { kind: 'debt', n: owe };
  return left ? { kind: 'today', n: left } : { kind: 'practice', n: 0 };
}

function render() {
  const s = S.get(), t = S.today(), g = goal(), n = L.dayNo(t), on = S.alarmOn(), alarm = (g.kind === 'debt' && on) || g.kind === 'test';
  document.body.classList.toggle('alarm', alarm);
  put('day', n < 1 ? `מתחילים בעוד ${1 - n === 1 ? 'יום' : 1 - n + ' ימים'}` : n > L.DAYS ? 'השנה הושלמה' : `יום ${n} מתוך 365`);
  put('big', g.kind === 'practice' ? (n < 1 ? 1 : Math.min(n, L.DAYS)) : g.n);
  const late = L.debts(s, t);
  put('what', g.kind === 'test' ? 'ניסיון: עשה שכיבה אחת כדי לכבות את השעון'
    : g.kind === 'debt' ? (late.length && !on ? 'שכיבות חוב מימים קודמים' : late.length ? 'שכיבות חוב. השעון לא נכבה עד שתסיים.' : L.leftToday(s, t) && !s.penalty ? 'שכיבות עד חצות. השעון לא נכבה עד שתסיים.' : `${s.partner?.name || 'החבר'} שלח לך שכיבות עונש. עכשיו.`)
    : g.kind === 'today' ? ((s.done[t] || 0) ? `נשארו להיום, מתוך ${L.target(t)}` : on ? 'שכיבות להיום. ב-23:45 השעון מצלצל.' : 'שכיבות להיום, עד חצות')
    : n < 1 ? 'שכיבה אחת ביום הראשון, 1.1.2027' : n > L.DAYS ? 'ימים של שכיבות. סיימת.' : `סיימת להיום. מחר ${n < L.DAYS ? n + 1 : 0}.`);
  put('go', g.kind === 'practice' ? 'תרגול מול המצלמה' : 'התחל לספור');
  $('endTest').hidden = g.kind !== 'test';
  stairs(s, n);
  duo(s, t); if (N) { perms(); alarmUi(on); }
}
function alarmUi(on) {
  put('alarmText', on ? 'ב-23:45 השעון המעורר מצלצל עד שמסיימים.' : 'השעון המעורר כבוי. יש רק תזכורות רגילות, והוא לא יצלצל.');
  put('alarm', on ? 'כבה את השעון המעורר' : 'הדלק שעון מעורר'); $('test').hidden = !on;
}

function stairs(s, n) {
  // קו המדרגות של השנה: מה שעבר מלא, מה שלפנינו בהיר
  const w = 365, path = (a, b) => { let d = `M${a - 1} 365`; for (let i = a; i <= b; i++) d += `V${365 - i}H${i}`; return d + 'V365Z'; };
  const el = $('stairs'); el.setAttribute('viewBox', `0 0 ${w} 365`); el.setAttribute('preserveAspectRatio', 'none');
  el.innerHTML = `<path d="${path(1, 365)}" fill="var(--step)"/>` + (n > 1 ? `<path d="${path(1, Math.min(n - 1, 365))}" fill="var(--ink)"/>` : '')
    + (n <= 365 ? `<rect x="${Math.max(0, n - 2)}" y="${365 - Math.max(n, 12)}" width="4" height="${Math.max(n, 12)}" fill="var(--hot)"/>` : '');
}

function duo(s, t) {
  const p = s.partner, r = p && L.right(s, t), name = p?.name || 'החבר';
  put('duoTitle', !p ? 'עושים את זה בשניים' : r ? `${name} פספס אתמול` : p.name ? `אתה ו${name}` : 'מחכים לחבר');
  put('duoText', !p ? 'מי שמפספס יום, השני מקבל הודעה ויכול לשלוח לו 10 שכיבות בכל רגע באותו יום.'
    : r ? 'יש לך עונש אחד לשלוח היום. בחר את הרגע הכי פחות נוח.'
    : p.name ? 'אם אחד מכם מפספס יום, השני מקבל הודעה וזכות לשלוח 10 שכיבות עונש.' : 'לחץ "הזמן חבר" ושלח לו את הקישור. הוא רק כותב שם וזהו.');
  const o = !N && p ? s.out : [], has = t => o.some(m => m.t === t);
  $('send').hidden = !o.length; put('send', has('order') ? `שלח ל${p?.name || 'חבר'} בוואטסאפ: 10 עכשיו` : has('miss') ? `ספר ל${p?.name || 'חבר'} שפספסת` : `שלח ל${p?.name || 'חבר'} אישור שהצטרפת`);
  $('order').hidden = !r; $('pairForm').hidden = !!p; $('paired').hidden = !p;
  if (p) put('myCode', pretty(p.code));
}

function perms() {
  const p = JSON.parse(N.perms()), names = { notif: 'התראות', camera: 'מצלמה', full: 'שעון מעורר על כל המסך', battery: 'פעולה ברקע בלי הגבלה' };
  $('perms').replaceChildren(...Object.keys(names).map(k => {
    const li = document.createElement('li'); li.append(names[k]);
    if (p[k]) li.append(' פעיל'); else { const b = document.createElement('button'); b.textContent = 'אשר'; b.onclick = () => N.fix(k); li.append(b); }
    return li;
  }));
}

// ---- צלילים ----
let ac, siren;
const audio = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} return ac; };
function beep(f = 880, len = .12) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = f; g.gain.setValueAtTime(.5, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + len);
}
let lastRep = 0;
function webSiren() { // באנדרואיד הצפירה מגיעה מהמערכת
  const on = !N && goal().kind === 'debt' && ac;
  if (on && !siren) {
    const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 900; l.frequency.value = 3; lg.gain.value = 350; l.connect(lg).connect(o.frequency);
    o.connect(g).connect(ac.destination); o.start(); l.start(); siren = { o, l, g };
  }
  if (!on && siren) { siren.o.stop(); siren.l.stop(); siren = null; }
  if (siren) siren.g.gain.value = Date.now() - lastRep < 15000 ? .04 : .5;
}

// ---- אימון ----
const HINT = { noBody: 'אני לא רואה אותך. התרחק עד שהראש, הידיים והגוף בתמונה.', getDown: 'רד למצב שכיבת סמיכה', armsUp: 'יישר ידיים כדי להתחיל', ready: 'מעולה, התחל' };
let run = null, facing = 'user', wake;
async function start() {
  if (run) return;
  const me = run = { rc: new L.RepCounter(), practice: 0, kind: goal().kind, last: -1 };
  audio(); $('home').hidden = true; $('work').hidden = false; $('tap').hidden = true; put('hint', 'מפעיל מצלמה וזיהוי תנועה'); count();
  try { wake = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    const [pose] = await Promise.all([loadPose(), camera(me)]);
    if (run !== me) return;
    loop(me, pose);
  } catch (e) {
    if (run !== me) return;
    // רק תקלה אמיתית פותחת ספירה במגע, כדי שהשעון לא ייתקע לנצח
    put('hint', e?.name === 'NotAllowedError' ? 'אין אישור למצלמה. אשר אותה ונסה שוב.' : 'המצלמה לא נפתחה');
    if (e?.name !== 'NotAllowedError') $('tap').hidden = false;
  }
}
async function camera(me) {
  me.stream?.getTracks().forEach(t => t.stop());
  const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } } });
  if (run !== me) return st.getTracks().forEach(t => t.stop());
  me.stream = st; $('work').classList.toggle('mir', facing === 'user');
  const v = $('cam'); v.srcObject = st; await v.play();
}
function loop(me, pose) {
  const v = $('cam'), c = $('bones'), x = c.getContext('2d'); let wait = 0, fails = 0;
  const say = (t, now) => { if (t) { put('hint', t); wait = now + 900; } else if (now > wait) put('hint', ''); };
  const tick = () => {
    if (run !== me) return;
    requestAnimationFrame(tick);
    if (v.readyState < 2 || v.currentTime === me.last) return;
    me.last = v.currentTime;
    const now = performance.now(); let r;
    try { r = pose.detectForVideo(v, now); fails = 0; } catch { if (++fails > 30) { $('tap').hidden = false; run === me && put('hint', 'זיהוי התנועה נכשל'); } return; }
    const lm = r.landmarks[0], W = v.videoWidth, H = v.videoHeight;
    const o = me.rc.update(lm, r.worldLandmarks[0], W / H, now);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    x.clearRect(0, 0, W, H);
    if (lm) {
      x.strokeStyle = '#ffd21f'; x.lineWidth = 7; x.lineCap = 'round';
      for (const [a, b] of [[15, 13], [13, 11], [11, 12], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]])
        if (lm[a].visibility > .5 && lm[b].visibility > .5) { x.beginPath(); x.moveTo(lm[a].x * W, lm[a].y * H); x.lineTo(lm[b].x * W, lm[b].y * H); x.stroke(); }
    }
    $('depth').style.transform = `scaleY(${o.depth})`;
    say(HINT[o.hint], now);
    if (o.rep) rep(me);
  };
  tick();
}
function rep(me) {
  if (run !== me) return;
  lastRep = Date.now(); beep(); navigator.vibrate?.(60);
  if (me.kind === 'practice') { me.practice++; return count(); }
  if (me.kind === 'test') { N.endTest(); return finish(); }
  S.rep();
  const g = goal();
  // סיום חוב לא גולש אוטומטית למכסה של היום
  if (g.kind !== me.kind) return finish();
  count();
}
function count() {
  const g = goal();
  put('left', run.kind === 'practice' ? run.practice : g.n);
  put('leftLabel', run.kind === 'practice' ? 'תרגול, לא נרשם' : g.n === 1 ? 'אחרונה' : 'נשארו');
}
function finish() { beep(660, .2); setTimeout(() => beep(990, .5), 180); stop(); S.sync(); }
function stop() {
  run?.stream?.getTracks().forEach(t => t.stop()); run = null; wake?.release?.(); $('cam').srcObject = null;
  $('work').hidden = true; $('home').hidden = false; render(); webSiren();
}
window.appBack = () => { if (run) { stop(); return true; } return false; };  // כפתור "חזור" באנדרואיד
window.appRefresh = () => { if (!run) render(); };

$('go').onclick = start; $('close').onclick = stop;
$('flip').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; run && camera(run).catch(() => put('hint', 'אין מצלמה נוספת')); };
let lastTap = 0; $('tap').onclick = () => { if (Date.now() - lastTap > 900) { lastTap = Date.now(); run && rep(run); } };
$('order').onclick = async () => { if (N) { await S.order(); return render(); } S.order(); render(); sendOut(); };
async function sendOut() {
  const o = S.get().out, has = t => o.some(m => m.t === t);
  const text = (has('order') ? '10 שכיבות. עכשיו. לחץ: ' : has('miss') ? 'פספסתי יום. לחץ כדי לקבל זכות לעונש: ' : 'הצטרפתי ל-365 שכיבות. לחץ לאישור: ') + await S.outLink(location.origin + location.pathname);
  try { if (navigator.share) await navigator.share({ text }); else location.href = 'https://wa.me/?text=' + encodeURIComponent(text); } catch { return; } // בוטל: הכפתור נשאר
  S.outSent(); render();
}
$('send').onclick = sendOut;
$('pairForm').onsubmit = async e => {
  e.preventDefault(); const c = S.cleanCode($('code').value);
  if (!$('me').value.trim()) return $('me').focus();
  if (c && c.length !== 12) { $('code').setCustomValidity('הקוד צריך להיות 12 תווים'); $('code').reportValidity(); return; }
  await S.pair(c || S.newCode(), $('me').value.trim()); render();
};
$('code').oninput = () => $('code').setCustomValidity('');
// ההזמנה היא קישור עם הקוד אחרי ה-#, כך שהקוד לא נשלח לשרת של האתר
const SITE = 'https://yoavbarel0404-beep.github.io/pushups-365/';
$('share').onclick = async () => {
  const c = S.get().partner.code, link = (N ? SITE : location.origin + location.pathname) + '#join=' + c;
  const text = 'בוא נעשה 365 שכיבות. לחץ, כתוב שם וזהו: ' + link;
  if (N) return N.share(text);
  try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); put('share', 'הועתק'); setTimeout(() => put('share', 'הזמן חבר'), 1500); } catch {}
};
// לאייקון באייפון יש זיכרון נפרד מספארי. לכן מי שרוצה אייקון מוסיף אותו לפני ההצטרפות, והקוד נשמר בכתובת שלו.
const iosTab = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
if (iosTab && location.hash.startsWith('#join=')) $('mf')?.remove(); // בלי מניפסט האייקון שומר את הכתובת המלאה
function invited() {
  const c = S.cleanCode(location.hash.match(/^#join=([\w-]+)/)?.[1] || '');
  const show = !N && c.length === 12 && S.get().partner?.code !== c;
  $('join').hidden = !show; $('home').hidden = show || !!run;
  $('icon').hidden = !iosTab;
  return show && c;
}
$('joinForm').onsubmit = async e => {
  e.preventDefault(); const c = invited(), me = $('joinName').value.trim();
  if (!me) return $('joinName').focus();
  if (c) await S.pair(c, me);
  invited(); render(); scrollTo(0, 0);
};
async function message() { // קישור #msg= שהגיע בוואטסאפ
  const b = !N && location.hash.match(/^#msg=([\w-]+)/)?.[1]; if (!b) return;
  if (/Android/.test(navigator.userAgent)) {
    $('msgOpen').href = `intent://m/${b}#Intent;scheme=pushups365;package=il.pushups365;end`;
    put('msgText', 'לחץ כדי לקבל אותה באפליקציה. לא קורה כלום? התקן קודם את הגרסה החדשה.');
    $('home').hidden = true; $('msg').hidden = false; return;
  }
  await S.takeMsg(b); history.replaceState(null, '', location.pathname); render();
}
addEventListener('hashchange', () => { invited(); message(); });
let sure = 0; $('unpair').onclick = () => { if (Date.now() - sure > 3000) { sure = Date.now(); put('unpair', 'בטוח? הקש שוב'); setTimeout(() => put('unpair', 'נתק'), 3000); } else { S.unpair(); render(); } };
$('endTest').onclick = () => { N.endTest(); render(); };
$(N ? 'android' : 'ios').hidden = false;
if (N) { $('hour').value = N.hour(); $('hour').onchange = () => $('hour').value && N.setHour($('hour').value); $('alarm').onclick = () => { N.setAlarm(!N.alarm()); render(); }; $('test').onclick = () => N.startTest(); }
else if ('serviceWorker' in navigator) {
  // גרסה חדשה נטענת לבד, אבל לא באמצע אימון או מילוי שם
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!run && !document.activeElement?.matches('input')) location.reload(); });
  navigator.serviceWorker.register('sw.js');
}

document.addEventListener('visibilitychange', () => { if (document.hidden) { if (run) stop(); } else tickAll(); });
async function tickAll() { if (document.hidden) return; await S.sync(); if (!run) render(); webSiren(); }
render(); invited(); message(); tickAll(); setInterval(tickAll, 20000); setInterval(webSiren, 1000);
