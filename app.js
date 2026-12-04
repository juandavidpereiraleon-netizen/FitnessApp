'use strict';
/* FitnessApp — ayuno, agua, comida, entreno y logros. Todo se guarda en este celular (localStorage). */

const KEY = 'fitnessapp-v1';
const PUSH_KEY = 'BDI36QDr0qnm93Mj3aakLzPQS3h2GoI6ru6VpaAEdiftkSdNbnUzNnT2Y5q4Q21SXMjyQ_867tsLdZV_PxtHiGw';
const b64 = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
const DEFAULTS = {
  settings: { name: 'Juanda', fast: 13, openAt: '10:00', water: 3000, protein: 140, kcal: 2450,
    startW: 79, goalW: 75, goalDate: '2027-01-25', gymUntil: '2027-01-03', notis: false },
  fast: { start: null }, fasts: [], days: {}, kg: {}, weights: [],
  rewards: [
    { prize: 'Tenis nuevas', kind: 'level', target: 5 },
    { prize: 'Salida a cine', kind: 'streak', target: 30 },
    { prize: 'Camiseta de básquet', kind: 'weight', target: 75 }
  ],
  seen: {}, tab: 'hoy', exDay: null
};

let S = load();
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) return { ...structuredClone(DEFAULTS), ...raw, settings: { ...DEFAULTS.settings, ...raw.settings } };
  } catch (e) { /* datos dañados: empezar de cero */ }
  return structuredClone(DEFAULTS);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} clearTimeout(syncT); syncT = setTimeout(sync, 2500); }
let syncT;

/* ---------- fechas ---------- */
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const hm = (d) => { let h = d.getHours(), m = d.getMinutes(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; };
const dur = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(t / 3600)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`; };
const durShort = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
function atTime(hhmm, base = new Date()) { const [h, m] = hhmm.split(':').map(Number); const d = new Date(base); d.setHours(h, m, 0, 0); return d; }
const daysLeft = () => Math.max(0, Math.ceil((parseKey(S.settings.goalDate) - new Date()) / 864e5));
const fmt = (n) => Number(n).toLocaleString('es-CO');
const L = (ml) => (ml / 1000).toFixed(2).replace('.', ',');

function day(k = dkey()) {
  if (!S.days[k]) S.days[k] = { water: 0, meals: [], sets: {}, weight: null };
  return S.days[k];
}

/* ---------- rutina ---------- */
const GYM = {
  1: { focus: 'Pecho + Tríceps', ex: [['Chest Press', 3, '12'], ['Pec Deck', 3, '12–15'], ['Shoulder Press', 3, '10–12'], ['Tríceps en polea', 3, '12–15'], ['Tríceps sobre cabeza', 2, '12']] },
  2: { focus: 'Espalda + Bíceps', ex: [['Lat Pulldown', 4, '10–12'], ['Seated Row', 3, '12'], ['Back Extension', 2, '12–15'], ['Curl en polea', 3, '12'], ['Curl martillo', 2, '12']] },
  3: { focus: 'Pierna + Glúteo', ex: [['Leg Press', 4, '12–15'], ['Leg Extension', 3, '12–15'], ['Leg Curl', 3, '12–15'], ['Glute Kickback', 3, '12'], ['Pantorrillas', 3, '15–20']] },
  4: { focus: 'Cardio + Pilates', ex: [['Elíptica o trote suave', 1, '30 min'], ['Pilates', 1, '7:30 pm']] },
  5: { focus: 'Hombro + Abdomen', ex: [['Shoulder Press', 3, '10–12'], ['Elevaciones laterales', 3, '12–15'], ['Reverse Fly', 3, '12'], ['Crunch Machine', 3, '12–15'], ['Elevación de piernas', 3, '10–12']] },
  6: { focus: 'Full Body', ex: [['Sentadilla Smith', 3, '10–12'], ['Chest Press', 3, '10'], ['Seated Row', 3, '10'], ['Leg Press', 2, '12'], ['Bíceps + tríceps', 2, '12']] },
  0: { focus: 'Descanso', ex: [['Caminar (opcional)', 1, '30 min']] }
};
const RUN = {
  1: { focus: 'Trote continuo', ex: [['Trote', 1, '30 min'], ['Plancha', 3, '40 s']] },
  2: { focus: 'Fuerza en casa', ex: [['Flexiones', 4, '10–15'], ['Sentadillas', 4, '20'], ['Zancadas', 3, '12 c/u'], ['Fondos en silla', 3, '12'], ['Plancha', 3, '45 s']] },
  3: { focus: 'Intervalos', ex: [['Calentar trotando', 1, '8 min'], ['1 min rápido / 2 suave', 6, 'rondas'], ['Enfriar caminando', 1, '5 min']] },
  4: { focus: 'Trote suave + Pilates', ex: [['Trote suave', 1, '25 min'], ['Pilates', 1, '7:30 pm']] },
  5: { focus: 'Fuerza en casa', ex: [['Flexiones', 4, '10–15'], ['Sentadilla búlgara', 3, '10 c/u'], ['Superman', 3, '15'], ['Abdominales bicicleta', 3, '20'], ['Elevación de piernas', 3, '12']] },
  6: { focus: 'Trote largo', ex: [['Trote suave', 1, '40 min']] },
  0: { focus: 'Descanso', ex: [['Caminar (opcional)', 1, '30 min']] }
};
function plan(date = new Date()) {
  const gym = dkey(date) <= S.settings.gymUntil;
  const p = (gym ? GYM : RUN)[date.getDay()];
  const cardio = gym && ![0, 4].includes(date.getDay()) ? 'Cardio: elíptica 12 min + trotadora 24 min' : '';
  return { ...p, gym, cardio };
}
function workoutStats(k) {
  const p = plan(parseKey(k)); const d = S.days[k]; let total = 0, done = 0;
  p.ex.forEach(([, n], i) => { for (let s = 0; s < n; s++) { total++; if (d && d.sets[`${i}-${s}`]) done++; } });
  return { total, done, ok: p.focus !== 'Descanso' && total > 0 && done / total >= 0.8 };
}

/* ---------- ayuno ---------- */
const fastGoalMs = () => S.settings.fast * 3600e3;
function fastOkOn(k) { return S.fasts.some((f) => dkey(new Date(f.end)) === k && f.end - f.start >= fastGoalMs() - 15 * 60e3); }
function streak() {
  let n = 0; const d = new Date();
  if (!fastOkOn(dkey(d))) d.setDate(d.getDate() - 1);
  while (fastOkOn(dkey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------- XP, niveles, medallas ---------- */
const LEVELS = [[0, 'Novato'], [300, 'Arrancando'], [700, 'En ritmo'], [1200, 'Constante'], [2000, 'Bestia'], [3000, 'Imparable'], [4500, 'Leyenda'], [6500, 'Mito']];
function dayXP(k) {
  const d = S.days[k] || { water: 0, meals: [], weight: null }; const s = S.settings; let xp = 0;
  if (fastOkOn(k)) xp += 50;
  if (d.water >= s.water) xp += 30;
  if (d.meals.reduce((a, m) => a + m.p, 0) >= s.protein) xp += 40;
  if (workoutStats(k).ok) xp += 120;
  if (d.weight) xp += 20;
  return xp;
}
function weekKey(date) { const d = new Date(date); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dkey(d); }
function totals() {
  const keys = new Set([...Object.keys(S.days), ...S.fasts.map((f) => dkey(new Date(f.end)))]);
  let xp = 0, workouts = 0, hydrated = 0, protein = 0; const perWeek = {};
  keys.forEach((k) => {
    xp += dayXP(k);
    if (workoutStats(k).ok) { workouts++; const w = weekKey(parseKey(k)); perWeek[w] = (perWeek[w] || 0) + 1; }
    const d = S.days[k]; if (d && d.water >= S.settings.water) hydrated++;
    if (d && d.meals.reduce((a, m) => a + m.p, 0) >= S.settings.protein) protein++;
  });
  Object.values(perWeek).forEach((n) => { if (n >= 5) xp += 300; });
  const okFasts = S.fasts.filter((f) => f.end - f.start >= fastGoalMs() - 15 * 60e3).length;
  const longest = S.fasts.reduce((m, f) => Math.max(m, f.end - f.start), 0);
  return { xp, workouts, hydrated, protein, okFasts, longest, weekWorkouts: perWeek[weekKey(new Date())] || 0 };
}
function level(xp) {
  let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const [from, name] = LEVELS[i]; const next = LEVELS[i + 1];
  return { n: i + 1, name, from, to: next ? next[0] : from, nextName: next ? next[1] : null };
}
const currentW = () => (S.weights.length ? S.weights[S.weights.length - 1].kg : S.settings.startW);
function badges(t) {
  const st = streak(), lost = S.settings.startW - currentW();
  const b = (id, big, name, on, left) => ({ id, big, name, on, state: on ? 'Desbloqueada' : left });
  return [
    b('f1', t.okFasts >= 1 ? '01' : '0/1', 'Primer ayuno', t.okFasts >= 1, 'Completa uno'),
    b('s7', st >= 7 ? '07' : `${st}/7`, 'Racha de 7 días', st >= 7, `Faltan ${7 - st}`),
    b('h5', t.hydrated >= 5 ? '3L' : `${t.hydrated}/5`, 'Hidratado ×5', t.hydrated >= 5, `Faltan ${5 - t.hydrated}`),
    b('w10', t.workouts >= 10 ? '10' : `${t.workouts}/10`, '10 entrenos', t.workouts >= 10, `Faltan ${10 - t.workouts}`),
    b('k1', lost >= 1 ? '-1' : String(Math.max(0, lost).toFixed(1)).replace('.', ','), 'Primer kilo menos', lost >= 1, `Faltan ${Math.max(0, 1 - lost).toFixed(1).replace('.', ',')} kg`),
    b('p7', t.protein >= 7 ? '7' : `${t.protein}/7`, 'Proteína ×7', t.protein >= 7, `Faltan ${7 - t.protein}`),
    b('f16', '16', 'Ventana 16:8', t.longest >= 16 * 3600e3, 'Ayuna 16 h'),
    b('s30', st >= 30 ? '30' : `${st}/30`, 'Mes perfecto', st >= 30, 'Racha de 30'),
    b('goal', String(S.settings.goalW), `Meta ${S.settings.goalW} kg`, currentW() <= S.settings.goalW, 'Bloqueada')
  ];
}

const PHRASES = [
  'Nadie te va a regalar el abdomen, bro.', 'El Juanda de enero te lo va a agradecer.', 'Hoy no se negocia. Se cumple.',
  'La motivación se va. La disciplina se queda.', 'Un día malo no daña nada. Dos seguidos sí.', 'Menos excusas, más series.',
  'Tú dijiste que ibas en serio. Demuéstralo.', 'El gym no se va a ir solo, jefe.', 'Cada vaso de agua cuenta. Cada serie también.'
];
const phrase = () => PHRASES[(new Date().getDate() + new Date().getMonth()) % PHRASES.length];

/* ---------- conexión con el widget (gist privado en GitHub) ---------- */
function summary() {
  const s = S.settings, d = day(), t = totals(), lv = level(t.xp), ws = workoutStats(dkey()), f = fastInfo();
  return {
    updated: Date.now(), fastStart: S.fast.start, fastHours: s.fast, openAt: s.openAt,
    windowClose: f.fasting ? null : f.close.getTime(),
    water: d.water, waterGoal: s.water, protein: d.meals.reduce((a, m) => a + m.p, 0), proteinGoal: s.protein,
    streak: streak(), xp: t.xp, level: lv.n, levelName: lv.name,
    workout: plan().focus, setsDone: ws.done, setsTotal: ws.total, daysLeft: daysLeft(), weight: currentW(), goalW: s.goalW
  };
}
let syncing = false;
async function sync(manual) {
  const tok = S.settings.ghToken; if (!tok || syncing || !navigator.onLine) return;
  syncing = true;
  const files = { 'fitness.json': { content: JSON.stringify(summary()) } };
  try {
    const id = S.settings.gistId;
    const r = await fetch(`https://api.github.com/gists${id ? '/' + id : ''}`, {
      method: id ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { files } : { public: false, description: 'FitnessApp widget', files })
    });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (!id) { S.settings.gistId = j.id; localStorage.setItem(KEY, JSON.stringify(S)); render(); }
    if (manual) toast('Widget conectado');
  } catch (e) { if (manual) toast(String(e.message) === '401' ? 'El token no sirve. Revisa que tenga permiso "gist".' : 'No pude conectar. Revisa tu internet.'); }
  syncing = false;
}

/* ---------- UI helpers ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function ring(pct, size, stroke, color, track, inner = '') {
  const r = (100 - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${Math.round(p * 100)} por ciento">
  <circle cx="50" cy="50" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/>
  ${p > 0.005 ? `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}${inner}</svg>`;
}
const bar = (pct) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
const ICON = {
  bell: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>',
  clock: '<path d="M50 30v20l12 8" fill="none" stroke="#0B0D0A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
};

function fastInfo() {
  const now = Date.now();
  if (S.fast.start) {
    const el = now - S.fast.start, goal = fastGoalMs();
    return { fasting: true, el, pct: el / goal, left: goal - el, opens: new Date(S.fast.start + goal) };
  }
  const open = atTime(S.settings.openAt);
  const close = new Date(open.getTime() + (24 - S.settings.fast) * 3600e3);
  return { fasting: false, close };
}

/* ---------- pantallas ---------- */
function vHoy() {
  const s = S.settings, d = day(), f = fastInfo(), now = new Date(), t = totals(), lv = level(t.xp);
  const p = plan(), ws = workoutStats(dkey());
  const prot = d.meals.reduce((a, m) => a + m.p, 0);
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday); x.setDate(monday.getDate() + i); const k = dkey(x);
    return `<div class="day ${k === dkey() ? 'on' : ''}"><span>${'LMMJVSD'[i]}</span><span class="n">${x.getDate()}</span><span class="dot ${dayXP(k) > 0 ? 'ok' : ''}"></span></div>`;
  }).join('');
  const goalsDone = [fastOkOn(dkey()), d.water >= s.water, prot >= s.protein, ws.ok, !!d.weight].filter(Boolean).length;
  const fastCard = f.fasting
    ? `<div class="white">${ring(f.pct, 104, 12, '#7FA11A', '#E6EAD9', ICON.clock)}
        <div class="col" style="flex:1"><span class="label" style="color:#55604A">Ayunando</span>
        <span class="num" style="font-size:30px;font-weight:700;line-height:1"><span id="tick">${dur(f.el).slice(0, -3)}</span> <span style="font-size:15px;font-weight:500;color:#55604A">de ${s.fast} h</span></span>
        <span style="font-size:15px;color:#3F4935">${f.left > 0 ? `Abres tu ventana a las ${hm(f.opens)}` : '¡Meta cumplida! Ya puedes comer.'}</span></div></div>`
    : `<div class="white">${ring(0, 104, 12, '#7FA11A', '#E6EAD9', ICON.clock)}
        <div class="col" style="flex:1"><span class="label" style="color:#55604A">Ventana abierta</span>
        <span class="num" style="font-size:22px;font-weight:700;line-height:1.15">Cierra a las ${hm(f.close)}</span>
        <button class="btn dark" data-act="startFast" style="align-self:flex-start;height:44px">Empezar ayuno</button></div></div>`;
  return `
  <section class="top">
    <div class="between"><div class="col" style="gap:2px"><span style="font-size:13px;color:#55604A">${DIAS[now.getDay()]} ${now.getDate()} de ${MESES[now.getMonth()]}</span>
      <h1 class="h1">Hola, ${esc(s.name)}</h1></div>
      <button class="iconbtn" aria-label="Notificaciones" data-act="notis">${ICON.bell}</button></div>
    <div class="week">${week}</div>
    ${fastCard}
  </section>
  <div class="between"><h2 class="title">Tu día</h2><span class="small">${goalsDone} de 5 metas</span></div>
  <button class="glow" data-act="tab" data-v="entreno" style="min-height:180px;text-align:left;border:0">
    <div class="between" style="width:100%"><span class="sub">Entreno de hoy</span><span class="pill">${p.gym ? 'Gym' : 'Sin gym'}</span></div>
    <div class="col"><span class="num" style="font-size:28px;font-weight:700;line-height:1.05">${p.focus}</span>
    <span style="font-size:14px">${ws.done} de ${ws.total} listos${p.focus !== 'Descanso' ? ' · +120 XP' : ''}</span></div>
  </button>
  <div class="grid2">
    <div class="glow" style="min-height:196px;background:radial-gradient(90% 80% at 80% 100%,#C6F432 0%,#6E8F14 30%,#1D260A 62%,#12160C 85%)">
      <span class="sub">Agua</span><span class="num big">${L(d.water)} L</span><span style="font-size:13px">de ${L(s.water)} L</span>
      <button class="btn light" data-act="water" data-v="250" style="height:44px">+ 250 ml</button></div>
    <div class="card" style="min-height:196px;justify-content:space-between">
      <span class="small" style="font-weight:600">Racha</span><span class="num huge" style="color:var(--lime)">${pad(streak())}</span>
      <span style="font-size:13px;color:#DDE3D2">días sin romper la ventana</span>
      <span class="small">Proteína ${prot} / ${s.protein} g</span></div>
  </div>
  <button class="paper" data-act="tab" data-v="logros" style="text-align:left;border:0">
    <div class="between" style="width:100%"><span class="num" style="font-size:18px;font-weight:700">Nivel ${lv.n} · ${lv.name}</span><span style="font-size:13px;font-weight:600;color:#55604A">${fmt(t.xp)} XP</span></div>
    <div style="width:100%">${bar(lv.to > lv.from ? (t.xp - lv.from) / (lv.to - lv.from) * 100 : 100)}</div>
    <span style="font-size:13px;color:#3F4935">${lv.nextName ? `Te faltan ${fmt(lv.to - t.xp)} XP para ser ${lv.nextName}.` : 'Nivel máximo. Leyenda.'}</span>
  </button>
  <div class="card"><span class="label" style="color:var(--lime)">Mensaje del día</span>
    <span class="num" style="font-size:20px;font-weight:600;line-height:1.25">${phrase()} Faltan ${daysLeft()} días.</span></div>`;
}

function vAyuno() {
  const s = S.settings, f = fastInfo();
  const plans = [12, 13, 14, 16].map((h) => `<button class="chip ${s.fast === h ? 'on' : ''}" data-act="plan" data-v="${h}" aria-pressed="${s.fast === h}">${h}:${24 - h}</button>`).join('');
  const now = new Date(); const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  let okCount = 0;
  const bars = Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday); x.setDate(monday.getDate() + i); const k = dkey(x);
    const best = S.fasts.filter((q) => dkey(new Date(q.end)) === k).reduce((m, q) => Math.max(m, q.end - q.start), 0) / 3600e3;
    const ok = fastOkOn(k); if (ok) okCount++;
    return `<div class="col" style="align-items:center;gap:6px;justify-content:flex-end;height:100%"><div style="width:100%;height:${Math.max(4, Math.round(Math.min(best, 18) / 18 * 80))}px;border-radius:8px;background:${ok ? 'var(--lime)' : best ? '#3A4232' : 'var(--line)'}"></div><span class="small" style="font-size:12px">${'LMMJVSD'[i]}</span></div>`;
  }).join('');
  const main = f.fasting
    ? `${ring(f.pct, 200, 10, '#C6F432', '#262C22', `<text x="50" y="56" text-anchor="middle" fill="#F3F5EE" font-family="Space Grotesk, Inter, sans-serif" font-size="16" font-weight="700">${Math.min(100, Math.round(f.pct * 100))}%</text>`)}
       <div class="col" style="align-items:center"><span class="small" style="font-size:14px">Llevas</span><span class="num" id="tick" style="font-size:44px;font-weight:700;line-height:1">${dur(f.el)}</span>
       <span style="font-size:14px;font-weight:600;color:var(--lime)">${f.left > 0 ? `Faltan ${durShort(f.left)}` : '¡Cumpliste! Puedes romper el ayuno.'}</span></div>
       <div class="grid2" style="width:100%"><div style="background:var(--bg);border-radius:18px;padding:14px" class="col"><span class="small" style="font-size:12px">Empezaste</span><span class="num" style="font-size:18px;font-weight:600">${hm(new Date(S.fast.start))}</span></div>
       <div style="background:var(--bg);border-radius:18px;padding:14px" class="col"><span class="small" style="font-size:12px">Abres ventana</span><span class="num" style="font-size:18px;font-weight:600">${hm(f.opens)}</span></div></div>
       <button class="btn block" data-act="endFast">Terminar ayuno</button>
       <button class="btn ghost block" data-act="editStart">Ajustar hora de inicio</button>`
    : `${ring(0, 200, 10, '#C6F432', '#262C22', '<text x="50" y="56" text-anchor="middle" fill="#A9B39A" font-family="Inter, sans-serif" font-size="11">Ventana abierta</text>')}
       <div class="col" style="align-items:center;text-align:center"><span class="num" style="font-size:24px;font-weight:700">Cierra a las ${hm(f.close)}</span>
       <span class="small">Cuando termines tu última comida, empieza el ayuno.</span></div>
       <button class="btn block" data-act="startFast">Empezar ayuno ahora</button>
       <button class="btn ghost block" data-act="editStart">Empecé antes (poner hora)</button>`;
  return `
  <div class="row"><h1 class="h1">Ayuno</h1></div>
  <div class="card" style="align-items:center;gap:18px;padding:24px 18px">${main}</div>
  <div class="col" style="gap:10px"><h2 class="title" style="font-size:18px">Tu plan</h2><div class="chips">${plans}</div>
    <span class="small">Primera comida a las <b style="color:var(--text)">${hm(atTime(s.openAt))}</b>. Empieza en 12:12 o 13:11 y sube cada dos semanas si te sientes bien.</span>
    <label class="field">Hora en que abres la ventana<input type="time" value="${s.openAt}" data-set="openAt"></label></div>
  <div class="card"><div class="between"><h2 class="title" style="font-size:18px">Esta semana</h2><span style="font-size:13px;color:var(--lime);font-weight:600">${okCount} de 7</span></div>
    <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;height:110px">${bars}</div></div>`;
}

function vEntreno() {
  const now = new Date();
  const sel = S.exDay == null ? now.getDay() : S.exDay;
  const date = new Date(now); date.setDate(now.getDate() + (((sel - now.getDay()) + 7) % 7) - (sel === now.getDay() ? 0 : 0));
  const isToday = sel === now.getDay();
  const k = isToday ? dkey() : null;
  const p = plan(isToday ? now : date), d = k ? day(k) : { sets: {} };
  const order = [1, 2, 3, 4, 5, 6, 0];
  const chips = order.map((i) => `<button class="chip ${i === sel ? 'on' : ''}" data-act="exDay" data-v="${i}" aria-pressed="${i === sel}" style="min-width:0;height:56px;font-size:13px">${'DLMMJVS'[i]}</button>`).join('');
  let total = 0, done = 0;
  const ex = p.ex.map(([name, n, reps], i) => {
    const sets = Array.from({ length: n }, (_, s) => { total++; const on = !!d.sets[`${i}-${s}`]; if (on) done++;
      return `<button class="set ${on ? 'on' : ''}" ${isToday ? `data-act="set" data-v="${i}-${s}"` : 'disabled'} aria-pressed="${on}" aria-label="${esc(name)} serie ${s + 1}">${s + 1}</button>`; }).join('');
    const kg = S.kg[name] ?? '';
    const weighted = p.gym && !/min|pm|\d s$/.test(reps);
    return `<div class="ex"><div class="between"><b style="font-size:15px">${esc(name)}</b><span class="small" style="white-space:nowrap">${n > 1 ? `${n}×` : ''}${reps}</span></div>
      <div class="sets">${sets}${weighted ? `<input class="kg" inputmode="decimal" placeholder="kg" aria-label="Peso en ${esc(name)}" value="${kg}" data-kg="${esc(name)}">` : ''}</div></div>`;
  }).join('');
  return `
  <div class="row"><h1 class="h1">Entreno</h1></div>
  <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">${chips}</div>
  <div class="lime"><span class="label">${DIAS[sel]} · ${p.gym ? 'Gym' : 'Sin gym'}</span>
    <h2 class="num" style="font-size:28px;font-weight:700;line-height:1.1">${p.focus}</h2>
    <span style="font-size:14px;font-weight:600">${p.ex.length} ejercicios${p.cardio ? ' · descanso 45–75 s' : ''}</span>
    ${bar(total ? done / total * 100 : 0)}<span style="font-size:13px;font-weight:600">${isToday ? `${done} de ${total} series` : 'Vista previa: marca las series el día que toca'}</span></div>
  ${ex}
  ${p.cardio ? `<div class="paper"><span style="font-size:13px;font-weight:600">Después de pesas</span><span class="num" style="font-size:20px;font-weight:700">${p.cardio.replace('Cardio: ', '')}</span></div>` : ''}
  <span class="small">Hasta el ${parseKey(S.settings.gymUntil).getDate()} de ${MESES[parseKey(S.settings.gymUntil).getMonth()]} usas la rutina de gym. Después cambia sola a correr y fuerza en casa.</span>`;
}

const FOODS = [['Pericos + arepa', 24, 480], ['Pollo + arroz + ensalada', 38, 650], ['Yogur griego', 15, 150], ['Batido de proteína', 25, 160], ['Atún + papa', 30, 380], ['Carne + papa + verduras', 35, 600], ['3 huevos', 18, 230], ['Fruta', 1, 90]];
function vComida() {
  const s = S.settings, d = day();
  const prot = d.meals.reduce((a, m) => a + m.p, 0), kcal = d.meals.reduce((a, m) => a + m.k, 0);
  const quick = FOODS.map(([n, p, k], i) => `<button class="food" data-act="food" data-v="${i}"><b>${n}</b><span>${p} g prot · ${k} kcal</span></button>`).join('');
  const log = d.meals.length ? d.meals.map((m, i) => `<div><span><span class="small" style="display:inline-block;width:64px">${m.time}</span>${esc(m.name)}</span><span class="row" style="gap:4px"><b style="font-size:13px;color:var(--lime)">${m.p} g</b><button class="x" data-act="delFood" data-v="${i}" aria-label="Quitar ${esc(m.name)}">✕</button></span></div>`).join('')
    : '<div><span class="small">Todavía nada. Toca una comida arriba.</span></div>';
  const glasses = Array.from({ length: Math.round(s.water / 250) }, (_, i) => `<div style="height:26px;border-radius:6px;background:${i < Math.round(d.water / 250) ? 'var(--ink)' : 'rgba(11,13,10,.16)'}"></div>`).join('');
  return `
  <div class="row"><h1 class="h1">Comida y agua</h1></div>
  <div class="grid2">
    <div class="lime"><span style="font-size:13px;font-weight:600">Proteína</span><span class="num" style="font-size:30px;font-weight:700;line-height:1">${prot} g</span><span style="font-size:13px">de ${s.protein} g</span>${bar(prot / s.protein * 100)}</div>
    <div class="card" style="gap:10px"><span class="small" style="font-weight:600">Calorías</span><span class="num" style="font-size:30px;font-weight:700;line-height:1">${fmt(kcal)}</span><span class="small">de ${fmt(s.kcal)} kcal</span>${bar(kcal / s.kcal * 100)}</div>
  </div>
  <div class="card"><div class="between"><h2 class="title" style="font-size:18px">Registro rápido</h2><button class="btn ghost" data-act="customFood" style="height:40px;font-size:13px">+ Otra</button></div>
    <div class="grid2" style="gap:8px">${quick}</div></div>
  <div class="card"><h2 class="title" style="font-size:18px">Hoy comiste</h2><div class="list">${log}</div></div>
  <div class="paper" style="gap:14px;background:#E4F7A8">
    <div class="between"><h2 class="title" style="font-size:18px;font-weight:700">Agua</h2><span style="font-size:13px;font-weight:600">Meta ${L(s.water)} L</span></div>
    <span class="num" style="font-size:44px;font-weight:700;line-height:1">${L(d.water)} L</span>
    <div style="display:grid;grid-template-columns:repeat(${Math.round(s.water / 250)},minmax(0,1fr));gap:4px">${glasses}</div>
    <div class="row"><button class="btn dark" style="flex:1" data-act="water" data-v="250">+ 250 ml</button><button class="btn" style="flex:1;background:transparent;border:2px solid var(--ink)" data-act="water" data-v="500">+ 500 ml</button>
    <button class="iconbtn" style="background:transparent;border:2px solid var(--ink);color:var(--ink)" data-act="water" data-v="-250" aria-label="Quitar 250 ml">−</button></div>
  </div>`;
}

function vLogros() {
  const s = S.settings, t = totals(), lv = level(t.xp), st = streak(), w = currentW();
  const bs = badges(t).map((b) => `<div class="badge ${b.on ? 'on' : ''}"><span class="num">${b.big}</span><b>${b.name}</b><span>${b.state}</span></div>`).join('');
  const rw = S.rewards.map((r, i) => {
    let pct, goal;
    if (r.kind === 'level') { pct = lv.n >= r.target ? 100 : t.xp / (LEVELS[r.target - 1] || LEVELS[LEVELS.length - 1])[0] * 100; goal = `Al llegar a nivel ${r.target}`; }
    else if (r.kind === 'streak') { pct = st / r.target * 100; goal = `Racha de ${r.target} días`; }
    else { pct = (s.startW - w) / Math.max(0.1, s.startW - r.target) * 100; goal = `Llegar a ${r.target} kg`; }
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    return `<div><span class="col" style="gap:2px"><b style="font-size:15px">${esc(r.prize)}</b><span class="small">${goal}</span></span><span class="row" style="gap:4px"><b style="font-size:13px;color:var(--lime)">${pct === 100 ? '¡Ganada!' : pct + '%'}</b><button class="x" data-act="delReward" data-v="${i}" aria-label="Quitar ${esc(r.prize)}">✕</button></span></div>`;
  }).join('');
  const wk = Math.min(5, t.weekWorkouts);
  return `
  <div class="row"><h1 class="h1">Logros</h1></div>
  <div class="glow" style="min-height:240px">
    <div class="between"><span class="sub">Nivel ${lv.n}</span>${lv.nextName ? `<span class="pill">Siguiente: ${lv.nextName}</span>` : ''}</div>
    <div class="col" style="align-items:center;gap:4px"><span class="num" style="font-size:60px;font-weight:700;line-height:1">${fmt(t.xp)}</span><span style="font-size:14px">XP · ${lv.name}</span></div>
    <div class="col"><div class="bar" style="background:rgba(243,245,238,.2)"><i style="background:var(--paper);width:${lv.to > lv.from ? (t.xp - lv.from) / (lv.to - lv.from) * 100 : 100}%"></i></div>
    <span style="font-size:13px;text-align:center">${lv.nextName ? `${fmt(lv.to - t.xp)} XP para el nivel ${lv.n + 1}` : 'Nivel máximo'}</span></div>
  </div>
  <div class="paper"><div class="between"><h2 class="title" style="font-size:18px;font-weight:700">Reto de la semana</h2><span style="font-size:13px;font-weight:600;color:#3F4935">+300 XP</span></div>
    <span style="font-size:15px">5 entrenos antes del domingo</span>
    <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px">${Array.from({ length: 5 }, (_, i) => `<div style="height:12px;border-radius:6px;background:${i < wk ? '#7FA11A' : '#E0E6CF'}"></div>`).join('')}</div>
    <span style="font-size:13px;color:#3F4935">${wk >= 5 ? '¡Reto cumplido! Bestia.' : `${wk} de 5. ${wk >= 3 ? 'Ya casi.' : 'Tú puedes.'}`}</span></div>
  <div class="col" style="gap:10px"><h2 class="title" style="font-size:18px">Medallas</h2><div class="grid3">${bs}</div></div>
  <div class="card"><div class="between"><h2 class="title" style="font-size:18px">Tus recompensas</h2><span class="small">Tú las eliges</span></div>
    <div class="list">${rw || '<div><span class="small">Agrega algo que de verdad quieras.</span></div>'}</div>
    <button class="btn ghost block" data-act="addReward" style="border-style:dashed">+ Agregar recompensa</button></div>
  <div class="card"><div class="between"><h2 class="title" style="font-size:18px">Peso</h2><span class="small">Meta ${s.goalW} kg · faltan ${daysLeft()} días</span></div>
    <div class="between"><span class="num big">${String(w).replace('.', ',')} kg</span><button class="btn" data-act="weigh" style="height:44px">Registrar</button></div>
    ${bar((s.startW - w) / Math.max(0.1, s.startW - s.goalW) * 100)}<span class="small">Empezaste en ${String(s.startW).replace('.', ',')} kg. Pésate los domingos en ayunas (+20 XP).</span></div>
  <div class="card"><h2 class="title" style="font-size:18px">Cómo ganas XP</h2>
    <div class="list">${[['Entreno completo', 120], ['Ayuno cumplido', 50], ['Meta de proteína', 40], ['Meta de agua', 30], ['Pesaje', 20], ['Reto semanal', 300]].map(([a, b]) => `<div><span style="font-size:14px">${a}</span><b style="color:var(--lime)">+${b}</b></div>`).join('')}</div></div>
  <div class="card"><h2 class="title" style="font-size:18px">Ajustes</h2>
    <div class="grid2">
      <label class="field">Agua (ml)<input type="number" inputmode="numeric" value="${s.water}" data-set="water"></label>
      <label class="field">Proteína (g)<input type="number" inputmode="numeric" value="${s.protein}" data-set="protein"></label>
      <label class="field">Calorías<input type="number" inputmode="numeric" value="${s.kcal}" data-set="kcal"></label>
      <label class="field">Peso meta (kg)<input type="number" inputmode="decimal" step="0.1" value="${s.goalW}" data-set="goalW"></label>
      <label class="field">Fecha meta<input type="date" value="${s.goalDate}" data-set="goalDate"></label>
      <label class="field">Gym hasta<input type="date" value="${s.gymUntil}" data-set="gymUntil"></label>
    </div>
    <button class="btn ghost block" data-act="notis">${S.pushSub ? 'Notificaciones activadas' : 'Activar notificaciones'}</button>
    ${S.pushSub ? `<div class="col" style="gap:8px"><span class="small">Código de este celular (cópialo y pégaselo a Claude una sola vez):</span>
      <textarea id="subcode" readonly rows="3" style="width:100%;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:var(--muted);font-size:11px;padding:10px">${esc(S.pushSub)}</textarea>
      <button class="btn block" data-act="copySub">Copiar código</button></div>` : ''}</div>
  <div class="card"><h2 class="title" style="font-size:18px">Widget</h2>
    ${s.gistId ? `<span class="small">Conectado. Copia este código y pégalo en el widget, en <b style="color:var(--text)">Parameter</b>:</span>
      <span class="num" style="font-size:15px;word-break:break-all">${esc(s.gistId)}</span>
      <button class="btn block" data-act="copyGist">Copiar código del widget</button>`
    : `<span class="small">Pega aquí tu token de GitHub (permiso "gist") para que el widget muestre tu agua, racha y ayuno real.</span>
      <input id="ghtoken" type="password" autocomplete="off" placeholder="ghp_…" style="height:48px;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:var(--text);padding:0 14px">
      <button class="btn block" data-act="connectWidget">Conectar widget</button>`}</div>`;
}

const VIEWS = { hoy: vHoy, ayuno: vAyuno, entreno: vEntreno, comida: vComida, logros: vLogros };
function render() {
  const before = level(totals().xp).n;
  $('#app').innerHTML = VIEWS[S.tab]();
  document.querySelectorAll('.tabbar button').forEach((b) => { const on = b.dataset.tab === S.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  return before;
}

/* ---------- XP: celebrar cambios ---------- */
function withXP(fn) {
  const t0 = totals(), lv0 = level(t0.xp).n, b0 = badges(t0).filter((b) => b.on).map((b) => b.id);
  fn(); save(); render();
  const t1 = totals(), lv1 = level(t1.xp), b1 = badges(t1).filter((b) => b.on);
  const newBadge = b1.find((b) => !b0.includes(b.id) && !S.seen[b.id]);
  if (lv1.n > lv0) { toast(`¡Subiste a nivel ${lv1.n}: ${lv1.name}!`); notify('¡Subiste de nivel!', `Ahora eres ${lv1.name}. Sigue así.`); }
  else if (newBadge) { S.seen[newBadge.id] = 1; save(); toast(`Medalla nueva: ${newBadge.name}`); }
  else if (t1.xp > t0.xp) toast(`+${t1.xp - t0.xp} XP`);
}

/* ---------- acciones ---------- */
function askTime(msg) {
  const v = prompt(msg, hm(new Date()).replace(/ (am|pm)/, (m) => m));
  if (!v) return null;
  const m = v.trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) { toast('Escribe la hora así: 8:30 pm'); return null; }
  let h = +m[1]; const mi = +(m[2] || 0);
  if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0;
  const d = new Date(); d.setHours(h, mi, 0, 0); if (d > new Date()) d.setDate(d.getDate() - 1);
  return d.getTime();
}
const ACT = {
  tab: (v) => { S.tab = v; save(); render(); window.scrollTo(0, 0); },
  startFast: () => { S.fast.start = Date.now(); save(); render(); toast('Ayuno iniciado. Tú puedes.'); },
  editStart: () => { const t = askTime('¿A qué hora empezaste? (ej: 8:30 pm)'); if (t) { S.fast.start = t; save(); render(); } },
  endFast: () => {
    const el = Date.now() - S.fast.start;
    if (el < fastGoalMs() - 15 * 60e3 && !confirm(`Llevas ${durShort(el)}. Te faltan ${durShort(fastGoalMs() - el)}. ¿Seguro que lo terminas?`)) return;
    withXP(() => { if (el > 30 * 60e3) S.fasts.push({ start: S.fast.start, end: Date.now() }); S.fast.start = null; });
  },
  plan: (v) => { S.settings.fast = +v; save(); render(); },
  water: (v) => withXP(() => { const d = day(); d.water = Math.max(0, d.water + +v); }),
  food: (v) => withXP(() => { const [name, p, k] = FOODS[+v]; day().meals.push({ name, p, k, time: hm(new Date()) }); }),
  customFood: () => {
    const name = prompt('¿Qué comiste?'); if (!name) return;
    const p = parseInt(prompt('¿Cuánta proteína más o menos? (g)', '20'), 10) || 0;
    const k = parseInt(prompt('¿Calorías más o menos?', '400'), 10) || 0;
    withXP(() => day().meals.push({ name: name.slice(0, 40), p, k, time: hm(new Date()) }));
  },
  delFood: (v) => withXP(() => day().meals.splice(+v, 1)),
  exDay: (v) => { S.exDay = +v; save(); render(); },
  set: (v) => withXP(() => { const d = day(); d.sets[v] = d.sets[v] ? 0 : 1; }),
  weigh: () => {
    const v = parseFloat(String(prompt('¿Cuánto pesas hoy? (kg)', String(currentW()))).replace(',', '.'));
    if (!v || v < 30 || v > 250) return;
    withXP(() => { S.weights = S.weights.filter((w) => w.date !== dkey()); S.weights.push({ date: dkey(), kg: v }); day().weight = v; });
  },
  addReward: () => {
    const prize = prompt('¿Qué te vas a regalar? (ej: unas tenis)'); if (!prize) return;
    const kind = (prompt('¿Cómo se gana?\n1 = subir de nivel\n2 = racha de días\n3 = llegar a un peso', '1') || '').trim();
    const map = { 1: ['level', '¿A qué nivel? (1–8)', 5], 2: ['streak', '¿Racha de cuántos días?', 14], 3: ['weight', '¿A qué peso? (kg)', S.settings.goalW] };
    const m = map[kind]; if (!m) return;
    const target = parseFloat(String(prompt(m[1], m[2])).replace(',', '.')); if (!target) return;
    S.rewards.push({ prize: prize.slice(0, 40), kind: m[0], target }); save(); render(); toast('Recompensa agregada. A ganársela.');
  },
  delReward: (v) => { if (confirm('¿Quitar esta recompensa?')) { S.rewards.splice(+v, 1); save(); render(); } },
  notis: async () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) { toast('Abre la app desde el ícono de tu pantalla de inicio.'); return; }
    const r = await Notification.requestPermission();
    S.settings.notis = r === 'granted'; save();
    if (r !== 'granted') { render(); toast('Sin permiso no puedo avisarte.'); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(PUSH_KEY) });
      S.pushSub = JSON.stringify(sub); save();
    } catch (e) { toast('No pude registrar el celular para avisos.'); }
    render(); notify('FitnessApp', 'Así te van a llegar los avisos.');
  },
  connectWidget: () => {
    const v = (document.getElementById('ghtoken')?.value || '').trim();
    if (!v) { toast('Pega primero el token'); return; }
    S.settings.ghToken = v; localStorage.setItem(KEY, JSON.stringify(S)); sync(true);
  },
  copyGist: async () => { try { await navigator.clipboard.writeText(S.settings.gistId); toast('Código copiado'); } catch (e) { toast(S.settings.gistId); } },
  copySub: async () => {
    try { await navigator.clipboard.writeText(S.pushSub); toast('Código copiado. Pégaselo a Claude.'); }
    catch (e) { const t = document.getElementById('subcode'); t.select(); toast('Mantén presionado y copia el texto.'); }
  }
};

document.addEventListener('click', (e) => {
  const tab = e.target.closest('.tabbar button'); if (tab) return ACT.tab(tab.dataset.tab);
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act]; if (fn) fn(el.dataset.v);
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.kg != null) { const v = parseFloat(el.value.replace(',', '.')); if (v) S.kg[el.dataset.kg] = v; else delete S.kg[el.dataset.kg]; save(); toast('Peso guardado'); }
  if (el.dataset.set) {
    const k = el.dataset.set; const num = ['water', 'protein', 'kcal', 'goalW'].includes(k);
    const v = num ? parseFloat(el.value) : el.value; if (num && !(v > 0)) return;
    S.settings[k] = v; save(); render(); toast('Guardado');
  }
});

/* ---------- avisos (mientras la app está abierta o en segundo plano reciente) ---------- */
async function notify(title, body) {
  if (!S.settings.notis || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); else new Notification(title, { body }); } catch (e) {}
}
function once(id, title, body) { const k = `${dkey()}:${id}`; if (S.seen[k]) return; S.seen[k] = 1; save(); notify(title, body); toast(body); }
function checkReminders() {
  const now = new Date(), f = fastInfo(), d = day(), h = now.getHours();
  if (f.fasting && f.left <= 0) once('open', '¡Ayuno cumplido!', 'Ya puedes abrir tu ventana. +50 XP al terminarlo.');
  if (!f.fasting) {
    const toClose = f.close - now;
    if (toClose > 0 && toClose <= 30 * 60e3) once('close30', 'Cierra tu ventana', `Tu ventana cierra a las ${hm(f.close)}. Última comida.`);
    if (toClose <= 0 && toClose > -60 * 60e3) once('closed', 'Ventana cerrada', 'Empieza tu ayuno en la app para que cuente.');
  }
  if (h >= 9 && h <= 21 && d.water < S.settings.water && h % 2 === 0 && now.getMinutes() < 10) once(`water${h}`, 'Toma agua', `Llevas ${L(d.water)} de ${L(S.settings.water)} L.`);
  if (h === 17 && now.getMinutes() < 10 && !workoutStats(dkey()).ok && plan().focus !== 'Descanso') once('gym', 'Hora del gym', `Hoy toca ${plan().focus}. +120 XP te esperan.`);
}
function tick() {
  const el = document.getElementById('tick'), f = fastInfo();
  if (el && f.fasting) el.textContent = S.tab === 'ayuno' ? dur(f.el) : dur(f.el).slice(0, -3);
}

/* ---------- arranque ---------- */
render();
setInterval(tick, 1000);
setInterval(() => { checkReminders(); if (!document.hidden && !document.activeElement?.matches('input')) render(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkReminders(); } });
checkReminders();
sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
