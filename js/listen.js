// Runs pitch detection on the microphone about 20 times a second.
import { startMic, stopMic } from './audio.js';
import { detectPitch } from './pitch.js';

let timer = null;

export async function listen(cb, opts = {}) {
  stopListening();
  const m = await startMic();
  timer = setInterval(() => {
    m.an.getFloatTimeDomainData(m.buf);
    cb(detectPitch(m.buf, m.sr, opts));
  }, 50);
}

export function stopListening(releaseMic = true) {
  clearInterval(timer);
  timer = null;
  if (releaseMic) stopMic();
}

export const listening = () => timer !== null;

export function micError(err) {
  if (err?.name === 'NotAllowedError') return 'Microphone access was refused. In Settings, find Safari (or this app) and allow the microphone, then try again.';
  if (err?.name === 'NotFoundError') return 'No microphone was found.';
  return err?.message || 'The microphone could not be started.';
}
