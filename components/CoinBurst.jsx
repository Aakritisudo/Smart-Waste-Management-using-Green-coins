'use client';
import { useEffect, useRef } from 'react';
import { coinTing } from './ui';

// Subway Surfers style reward: gold coins pop up from the middle of the screen, spin,
// then fly into the balance number. Each coin that lands ticks the number up, pings the
// balance, flashes a ring and plays a "ting".
//
// Props:
//   burst     { from, gain }  -> set a new object every time coins are earned (null = nothing)
//   targetRef ref to the balance element the coins fly to
//   onLand    (progress 0..1) -> called each time a coin lands; 1 = all coins landed
export default function CoinBurst({ burst, targetRef, onLand }) {
  const layer = useRef(null), cb = useRef(onLand);
  cb.current = onLand;

  useEffect(() => {
    const host = layer.current;
    if (!burst || !host) return;

    // Respect "reduce motion": skip the animation, just update the number.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { cb.current(1); return; }

    const target = targetRef.current, tb = target && target.getBoundingClientRect();
    const tx = tb ? tb.left + 36 : innerWidth / 2, ty = tb ? tb.top + tb.height / 2 : 90;
    const sx = innerWidth / 2, sy = innerHeight * 0.68;
    const n = Math.min(14, Math.max(6, burst.gain));
    const anims = [], nodes = [];
    let landed = 0;

    const make = cls => { const d = document.createElement('div'); d.className = cls; host.appendChild(d); nodes.push(d); return d; };

    // big "+N" that floats up
    const pop = make('cb-pop'); pop.textContent = '+' + burst.gain;
    const pa = pop.animate([
      { opacity: 0, transform: 'translate(-50%,-50%) scale(.5)' },
      { opacity: 1, transform: 'translate(-50%,-120%) scale(1.3)', offset: .25 },
      { opacity: 1, transform: 'translate(-50%,-150%) scale(1.1)', offset: .7 },
      { opacity: 0, transform: 'translate(-50%,-190%) scale(1)' }], { duration: 1400 });
    pa.onfinish = () => pop.remove(); anims.push(pa);

    // ring flash where the coins land
    const spark = () => {
      const s = make('cb-spark'); s.style.left = tx + 'px'; s.style.top = ty + 'px';
      s.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }], { duration: 420, easing: 'ease-out' })
        .onfinish = () => s.remove();
    };

    for (let i = 0; i < n; i++) {
      const c = make('cb-coin'); c.textContent = 'G';
      const dx = (Math.random() - .5) * 220, dy = 90 + Math.random() * 90, P = 'perspective(600px) ';
      const a = c.animate([
        { transform: `${P}translate(${sx}px,${sy}px) scale(.3) rotateY(0deg)`, opacity: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: `${P}translate(${sx + dx}px,${sy - dy}px) scale(1.25) rotateY(540deg)`, opacity: 1, offset: .28, easing: 'linear' },
        { transform: `${P}translate(${sx + dx}px,${sy - dy - 8}px) scale(1.1) rotateY(720deg)`, opacity: 1, offset: .5, easing: 'cubic-bezier(.5,0,.8,.4)' },
        { transform: `${P}translate(${tx}px,${ty}px) scale(.45) rotateY(1440deg)`, opacity: 1 }],
        { duration: 1150, delay: i * 70, fill: 'both' });
      a.onfinish = () => {
        c.remove(); landed++;
        coinTing(landed); spark();
        cb.current(landed / n);
        target && target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 220 });
      };
      anims.push(a);
    }

    return () => { anims.forEach(a => { a.onfinish = null; a.cancel(); }); nodes.forEach(x => x.remove()); };
  }, [burst]);

  return <div ref={layer} className="cb-layer" aria-hidden="true" />;
}
