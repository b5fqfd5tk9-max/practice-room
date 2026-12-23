// Morning reminder. A phone cannot wake a web app by itself, so a timer in the owner's private repository sends the message.
// This app only makes a code that says where to send it. The owner pastes the code once into Sì, which looks after that timer.
// The signing key is made here, on the device. It is part of the code and is never put in a backup or in this repository.
const KEY = 'practice-room.remind';
const $ = id => document.getElementById(id);
let S = null;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
const keep = () => { if (S) localStorage.setItem(KEY, JSON.stringify(S)); else localStorage.removeItem(KEY); };

const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const phone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const device = () => /iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : phone() ? 'iPad' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Another device';
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('The app is not fully installed yet. Close it, open it again and try once more.')), 8000))]);

async function makeKeys() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', k.privateKey);
  return { pub: text(await crypto.subtle.exportKey('raw', k.publicKey)), priv: { kty, crv, x, y, d } };
}

async function subscribe() {
  const reg = await worker(), keys = S?.keys || await makeKeys();
  let sub = await reg.pushManager.getSubscription();
  const same = sub?.options?.applicationServerKey && text(sub.options.applicationServerKey) === keys.pub;
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(keys.pub) });
  const j = sub.toJSON();
  const next = { id: S?.id || Math.random().toString(36).slice(2, 10), keys, sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } };
  next.copied = S?.sub?.endpoint === j.endpoint && !!S.copied;   // a new address needs its code pasted again
  S = next; keep();
  return reg;
}

export const code = () => S?.sub ? 'REM1.' + text(new TextEncoder().encode(JSON.stringify({ app: 'practice', id: S.id, name: device(), keys: S.keys, sub: S.sub }))) : '';
const isOn = () => !!S?.sub && can() && Notification.permission === 'granted';

function draw(msg) {
  const on = isOn();
  $('mr-on').hidden = on || !can();
  $('mr-off').hidden = $('mr-steps').hidden = !on;
  $('mr-copy').textContent = S?.copied ? 'Copy the code again' : 'Copy the code';
  $('mr-msg').textContent = msg ?? (!can() ? (phone() ? 'On an iPhone or iPad this only works when Practice room is on the Home Screen and opened from there.' : 'This browser cannot show notifications.')
    : !on ? '' : S.copied ? 'On. Settings in Sì shows whether each reminder was delivered.' : 'One step left: give the code to Sì.');
}

async function turnOn() {
  $('mr-on').disabled = true;
  try {
    const p = await Notification.requestPermission();   // first, while the tap still counts
    if (p !== 'granted') throw new Error(`Notifications are not allowed for Practice room. Allow them in the settings of ${phone() ? 'your phone, under Notifications,' : 'your browser'} and try again.`);
    const reg = await subscribe();
    await reg.showNotification('Practice room', { body: 'This is how a reminder will look.', icon: 'icons/icon-192.png', tag: 'reminder' });
    draw();
  } catch (e) { draw(e.name === 'Error' ? e.message : 'This device could not be registered for notifications. Try again later.'); }
  $('mr-on').disabled = false;
}

async function turnOff() {
  try { const s = await (await worker()).pushManager.getSubscription(); await s?.unsubscribe(); } catch { /* already gone */ }
  S = S && { id: S.id, keys: S.keys }; keep();   // the same name next time, so that a new code replaces the old one in Sì
  draw('Off on this device. In Sì, under Settings, you can also remove Practice room from the list.');
}

async function copy() {
  try { await navigator.clipboard.writeText(code()); S.copied = true; keep(); $('mr-box').hidden = true; draw('Copied. Now open Sì, go to Settings, Reminders for my other apps, and paste it there.'); }
  catch { $('mr-box').hidden = false; $('mr-code').value = code(); $('mr-code').select(); S.copied = true; keep(); draw('Copying was blocked, so the code is in the box: select it all and copy it.'); }
}

export function initRemind() {
  $('mr-on').addEventListener('click', turnOn);
  $('mr-off').addEventListener('click', turnOff);
  $('mr-copy').addEventListener('click', copy);
  draw();
}
export const renderRemind = () => draw();

// A phone can change its address for messages. If it has, a new code has to go to Sì: say so when the app is opened.
export async function checkRemind(tell) {
  if (!isOn()) return;
  try { const was = S.sub.endpoint; await subscribe(); if (S.sub.endpoint !== was) { draw(); tell('Your morning reminder needs its code again: see Settings.'); } } catch { /* next time */ }
}
