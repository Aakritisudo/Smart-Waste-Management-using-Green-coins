export const api = async (url, opts) => {
  const r = await fetch(url, opts), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
};
export const when = d => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
// Shrinks the photo in the browser (faster upload) and drops EXIF/GPS data.
export async function shrink(file, max = 1024) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}

// Next n calendar days in India as { value: 'YYYY-MM-DD', label }, starting today.
export function istDays(n = 8) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const l = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() + i * 864e5); return { value: f.format(d), label: (i === 0 ? 'Today · ' : i === 1 ? 'Tomorrow · ' : '') + l.format(d) }; });
}
export const day = d => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });

// Short "ting" for each coin that lands (Web Audio, no sound file needed). Pitch climbs a little per coin.
let _ac;
export function coinTing(step = 1) {
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state === 'suspended') _ac.resume();
    const t = _ac.currentTime, base = 1318.5 * Math.pow(1.045, Math.min(step, 12));
    [base, base * 1.5].forEach((f, i) => {
      const o = _ac.createOscillator(), g = _ac.createGain(), s = t + i * .05;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.08, s + .01); g.gain.exponentialRampToValueAtTime(.001, s + .25);
      o.connect(g); g.connect(_ac.destination); o.start(s); o.stop(s + .3);
    });
  } catch (e) {}
}
