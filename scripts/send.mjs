// Envía las notificaciones programadas a los celulares guardados en push/subs.json.
import webpush from 'web-push';
import { readFileSync } from 'node:fs';

const PUBLIC_KEY = 'BDI36QDr0qnm93Mj3aakLzPQS3h2GoI6ru6VpaAEdiftkSdNbnUzNnT2Y5q4Q21SXMjyQ_867tsLdZV_PxtHiGw';
webpush.setVapidDetails('mailto:juandavidpereiraleon-netizen@users.noreply.github.com', PUBLIC_KEY, process.env.VAPID_PRIVATE);

// Hora de Bogotá en el comentario; el cron va en UTC (Bogotá + 5 h), unos minutos antes porque GitHub suele atrasarse.
const MESSAGES = {
  '55 14 * * *': ['Abre tu ventana', 'Ya puedes comer. Desayuna con proteína.'],            // 10:00 am
  '55 15 * * *': ['Toma agua', 'Un vaso ahora. Meta: 3 L hoy.'],                            // 11:00 am
  '55 17 * * *': ['Toma agua', 'Vas por la mitad del día. ¿Cómo va esa agua?'],             // 1:00 pm
  '55 19 * * *': ['Toma agua', 'Otro vaso. Tu cuerpo lo necesita para entrenar.'],          // 3:00 pm
  '55 21 * * *': ['Hora del gym', 'Hoy no se negocia. +120 XP te esperan.'],               // 5:00 pm
  '40 23 * * 2,4': ['Pilates a las 7:30', 'Come algo ligero antes de clase.'],             // 6:45 pm mar/jue
  '55 23 * * *': ['Toma agua', 'Último empujón para llegar a los 3 L.'],                    // 7:00 pm
  '25 1 * * *': ['Tu ventana cierra en 30 min', 'Última comida del día.'],                  // 8:30 pm
  '55 1 * * *': ['Ventana cerrada', 'Toca "Empezar ayuno" para que cuente.'],               // 9:00 pm
  '25 2 * * *': ['No rompas tu racha', 'Revisa tus metas de hoy antes de dormir.'],         // 9:30 pm
  '55 12 * * 0': ['Pesaje del domingo', 'Pésate en ayunas y regístralo. +20 XP.']           // 8:00 am domingo
};

const schedule = process.env.SCHEDULE || '';
const [title, body] = MESSAGES[schedule] || ['FitnessApp', 'Prueba: así te van a llegar los avisos.'];
const subs = JSON.parse(readFileSync(new URL('../push/subs.json', import.meta.url)));
if (!subs.length) { console.log('No hay celulares registrados todavía.'); process.exit(0); }

const payload = JSON.stringify({ title, body });
let ok = 0;
for (const sub of subs) {
  try { await webpush.sendNotification(sub, payload, { TTL: 3600, urgency: 'high' }); ok++; }
  catch (e) { console.error('Falló un envío:', e.statusCode, e.body); }
}
console.log(`Enviado "${title}" a ${ok} de ${subs.length} celulares.`);
