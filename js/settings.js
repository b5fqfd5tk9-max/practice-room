// Settings: look, note names, tuning pitch. (Sounds and backup controls live here too, wired elsewhere.)
import { data, save } from './store.js';
import { segSet, segOn } from './ui.js';
import { setMicBoost } from './audio.js';
import * as Sync from './sync.js';

const $ = id => document.getElementById(id);

export const a4 = () => data.prefs.a4 || 440;

export function applyTheme() {
  const t = data.prefs.theme || 'auto';
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

export function renderSettings() {
  segSet('st-theme', data.prefs.theme || 'auto');
  segSet('st-acc', data.prefs.accidentals || 'sharps');
  $('st-a4').textContent = a4();
  segSet('st-mic', data.prefs.mic || 'high');
}

// ---------- practice reminder: a repeating calendar event with an alert ----------
function ics(time, days) {
  const [h, m] = time.split(':');
  const d = new Date(); const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const rule = days === 'weekdays' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : days === 'weekends' ? 'FREQ=WEEKLY;BYDAY=SA,SU' : 'FREQ=DAILY';
  const url = location.origin + location.pathname;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Practice room//EN', 'BEGIN:VEVENT', `UID:practice-reminder-${Date.now()}@practice-room`, `DTSTAMP:${stamp}`,
    `DTSTART:${ymd}T${h}${m}00`, 'DURATION:PT30M', `RRULE:${rule}`, 'SUMMARY:Practice time', `DESCRIPTION:Open Practice room: ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Practice time', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
async function addReminder() {
  const time = $('rm-time').value || '18:00', days = $('rm-days').value;
  data.prefs.reminder = { time, days }; save();
  const file = new File([ics(time, days)], 'practice-reminder.ics', { type: 'text/calendar' });
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad/.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file] }); } catch { /* closed */ }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  $('rm-msg').textContent = `Reminder at ${time}, ${days === 'daily' ? 'every day' : days}. Choose Calendar (or open the file) and tap Add. To change it later, delete the event in Calendar and add a new one here.`;
}
// True when a reminder time has passed today and nothing is logged yet.
export function reminderDue() {
  const r = data.prefs.reminder;
  if (!r) return false;
  const now = new Date(), day = now.getDay();
  if (r.days === 'weekdays' && (day === 0 || day === 6)) return false;
  if (r.days === 'weekends' && day > 0 && day < 6) return false;
  const [h, m] = r.time.split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return false;
  const k = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return !(data.sessions || []).some(s => s.day === k);
}

// ---------- linked devices ----------
function drawLink(msg) {
  const on = Sync.linked(), { repo, last } = Sync.about();
  $('ln-off').hidden = on; $('ln-on').hidden = !on; $('p-sync').hidden = on;
  $('ln-name').textContent = repo;
  const when = last ? new Date(last).toDateString() === new Date().toDateString() ? `today at ${new Date(last).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : `on ${new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : '';
  $('ln-msg').textContent = msg ?? (!on ? '' : Sync.state.text === 'busy' ? 'Updating…' : [Sync.state.error, when && `Last updated ${when}.`].filter(Boolean).join(' '));
}
function initLink() {
  $('ln-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('ln-go').disabled = true; $('ln-msg').textContent = 'Linking…';
    try { await Sync.link($('ln-repo').value, $('ln-key').value); $('ln-key').value = ''; drawLink(); dispatchEvent(new Event('link-changed')); } catch (err) { drawLink(err.message); }
    $('ln-go').disabled = false;
  });
  $('ln-now').addEventListener('click', () => Sync.now());
  $('ln-un').addEventListener('click', () => { Sync.unlink(); drawLink('Unlinked. Your progress is still on this device.'); dispatchEvent(new Event('link-changed')); });
  Sync.listen(() => drawLink());
  drawLink();
}

export function initSettings(onA4) {
  initLink();
  if (data.prefs.reminder) { $('rm-time').value = data.prefs.reminder.time; $('rm-days').value = data.prefs.reminder.days; }
  $('rm-add').addEventListener('click', addReminder);
  $('rm-off').addEventListener('click', () => { delete data.prefs.reminder; save(); $('rm-msg').textContent = 'Today will not nag you. (Any calendar event stays until you delete it in Calendar.)'; });
  applyTheme();
  segOn('st-theme', v => { data.prefs.theme = v; save(); applyTheme(); segSet('st-theme', v); });
  segOn('st-mic', v => { setMicBoost(v); segSet('st-mic', v); });
  segOn('st-acc', v => { data.prefs.accidentals = v; save(); segSet('st-acc', v); });
  const setA4 = v => {
    data.prefs.a4 = Math.max(430, Math.min(450, v));
    save();
    $('st-a4').textContent = a4();
    onA4?.(a4());
  };
  $('st-a4m').addEventListener('click', () => setA4(a4() - 1));
  $('st-a4p').addEventListener('click', () => setA4(a4() + 1));
  $('st-a4r').addEventListener('click', () => setA4(440));
}
