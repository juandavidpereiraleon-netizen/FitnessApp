// FitnessApp — widget para la app Scriptable (iPhone).
// Muestra el estado del ayuno, el entreno de hoy y los días que faltan para la meta.
// Ajusta estos valores si cambias tu plan:
const CONFIG = {
  openAt: 10,            // hora en que abres la ventana (10 = 10:00 am)
  fastHours: 13,         // horas de ayuno (13:11)
  goalDate: new Date(2027, 0, 25),
  gymUntil: new Date(2027, 0, 3),
  appUrl: 'https://juandavidpereiraleon-netizen.github.io/FitnessApp/'
};

const C = {
  bg1: new Color('#12160C'), bg2: new Color('#2A360D'), lime: new Color('#C6F432'),
  text: new Color('#F3F5EE'), muted: new Color('#C9D0BC'), track: new Color('#262C22')
};
const GYM = { 1: 'Pecho + Tríceps', 2: 'Espalda + Bíceps', 3: 'Pierna + Glúteo', 4: 'Cardio + Pilates', 5: 'Hombro + Abdomen', 6: 'Full Body', 0: 'Descanso' };
const RUN = { 1: 'Trote continuo', 2: 'Fuerza en casa', 3: 'Intervalos', 4: 'Trote + Pilates', 5: 'Fuerza en casa', 6: 'Trote largo', 0: 'Descanso' };
const PHRASES = ['Hoy no se negocia.', 'Nadie te regala el abdomen.', 'Menos excusas, más series.', 'La disciplina se queda.', 'El Juanda de enero te lo agradece.'];

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const hm = (d) => { let h = d.getHours(); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${pad(d.getMinutes())} ${ap}`; };
const left = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

// Calcula la ventana de hoy
const open = new Date(now); open.setHours(CONFIG.openAt, 0, 0, 0);
const close = new Date(open.getTime() + (24 - CONFIG.fastHours) * 3600e3);
let fasting, pct, title, sub;
if (now >= open && now < close) {
  fasting = false; pct = (close - now) / (close - open);
  title = 'Ventana abierta'; sub = `Cierra a las ${hm(close)}`;
} else {
  fasting = true;
  const start = now >= close ? close : new Date(close.getTime() - 864e5);
  const end = new Date(start.getTime() + CONFIG.fastHours * 3600e3);
  pct = (now - start) / (end - start);
  title = 'Ayunando'; sub = `Faltan ${left(end - now)}`;
}
const daysLeft = Math.max(0, Math.ceil((CONFIG.goalDate - now) / 864e5));
const workout = (now <= CONFIG.gymUntil ? GYM : RUN)[now.getDay()];

function ringImage(p, size) {
  const dc = new DrawContext(); dc.size = new Size(size, size); dc.opaque = false; dc.respectScreenScale = true;
  const lw = size * 0.13, r = (size - lw) / 2, c = size / 2;
  const arc = (from, to, color) => {
    const path = new Path(); const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const a = from + (to - from) * (i / steps) - Math.PI / 2;
      const pt = new Point(c + r * Math.cos(a), c + r * Math.sin(a));
      i === 0 ? path.move(pt) : path.addLine(pt);
    }
    dc.addPath(path); dc.setStrokeColor(color); dc.setLineWidth(lw); dc.strokePath();
  };
  arc(0, Math.PI * 2, C.track);
  const q = Math.max(0, Math.min(1, p));
  if (q > 0.01) arc(0, Math.PI * 2 * q, C.lime);
  dc.setFont(Font.boldRoundedSystemFont(size * 0.22)); dc.setTextColor(C.text); dc.setTextAlignedCenter();
  dc.drawTextInRect(`${Math.round(q * 100)}%`, new Rect(0, c - size * 0.14, size, size * 0.3));
  return dc.getImage();
}

const w = new ListWidget();
const g = new LinearGradient(); g.colors = [C.bg1, C.bg2]; g.locations = [0.35, 1]; g.startPoint = new Point(0.5, 0); g.endPoint = new Point(0.5, 1);
w.backgroundGradient = g;
w.url = CONFIG.appUrl;
w.setPadding(14, 14, 14, 14);
const family = config.widgetFamily || 'medium';

if (family === 'small') {
  const top = w.addText(title.toUpperCase()); top.font = Font.semiboldSystemFont(11); top.textColor = C.lime;
  w.addSpacer(6);
  const img = w.addImage(ringImage(pct, 160)); img.imageSize = new Size(64, 64);
  w.addSpacer(6);
  const s = w.addText(sub); s.font = Font.semiboldSystemFont(13); s.textColor = C.text; s.minimumScaleFactor = 0.7; s.lineLimit = 1;
  const d = w.addText(`${daysLeft} días para la meta`); d.font = Font.systemFont(11); d.textColor = C.muted;
} else {
  const row = w.addStack(); row.centerAlignContent();
  const img = row.addImage(ringImage(pct, 220)); img.imageSize = new Size(92, 92);
  row.addSpacer(14);
  const col = row.addStack(); col.layoutVertically();
  const t = col.addText(title.toUpperCase()); t.font = Font.semiboldSystemFont(11); t.textColor = C.lime;
  const s = col.addText(sub); s.font = Font.boldSystemFont(18); s.textColor = C.text; s.minimumScaleFactor = 0.7; s.lineLimit = 1;
  col.addSpacer(6);
  const wo = col.addText(`Hoy: ${workout}`); wo.font = Font.mediumSystemFont(13); wo.textColor = C.text; wo.lineLimit = 1; wo.minimumScaleFactor = 0.8;
  const d = col.addText(`${daysLeft} días para el 25 de enero`); d.font = Font.systemFont(12); d.textColor = C.muted;
  w.addSpacer(8);
  const ph = w.addText(PHRASES[(now.getDate() + now.getMonth()) % PHRASES.length]); ph.font = Font.semiboldSystemFont(12); ph.textColor = C.lime; ph.lineLimit = 1;
}

w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
