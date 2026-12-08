'use client';
import { useEffect, useRef } from 'react';

// Full-screen 3D "verified" moment shown right after any successful sign-in (OTP, email + password, Google).
// Uses the three.js r128 build served from /vendor/three.min.js.
//
// Why it is light now:
//  - a pure-CSS coin badge appears instantly (no waiting for the 3D library), then fades into the 3D coin;
//  - three.js is preloaded on the login page (see preloadThree), so it is usually already in the cache;
//  - the coin rain is ONE instanced mesh (1 draw call) instead of 70 separate meshes;
//  - the pixel ratio is capped, so phones don't render a huge full-screen canvas.
let threePromise;
export function preloadThree() {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.THREE) return Promise.resolve(window.THREE);
  if (!threePromise) threePromise = new Promise((res, rej) => {
    let s = document.querySelector('script[data-three]');
    if (!s) { s = document.createElement('script'); s.src = '/vendor/three.min.js'; s.async = true; s.dataset.three = '1'; document.head.appendChild(s); }
    s.addEventListener('load', () => res(window.THREE)); s.addEventListener('error', rej);
  });
  return threePromise;
}

export default function VerifiedScene({ name, onDone, duration = 3000 }) {
  const canvasRef = useRef(null), badgeRef = useRef(null);

  useEffect(() => {
    let raf = 0, dead = false, cleanup = () => {};
    const t0 = performance.now();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let finished = false;
    const finish = () => { if (!finished && !dead) { finished = true; onDone && onDone(); } };
    // Never trap the user: leave after `duration` (or sooner for reduced motion), even if 3D never loads.
    const timer = setTimeout(finish, reduce ? 900 : duration + 600);
    if (reduce) return () => { dead = true; clearTimeout(timer); };

    preloadThree().then(T => {
      if (dead) return;
      const canvas = canvasRef.current;
      let R;
      const dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 700 ? 1.25 : 1.5);
      try { R = new T.WebGLRenderer({ canvas, antialias: dpr < 1.5, alpha: true, powerPreference: 'high-performance' }); } catch { return; } // no WebGL: the CSS badge stays
      R.setPixelRatio(dpr); R.outputEncoding = T.sRGBEncoding;
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;

      const S = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .1, 100); cam.position.set(0, 0, 9);

      // tiny studio environment so the gold looks metallic
      const envS = new T.Scene(), gc = document.createElement('canvas'); gc.width = 2; gc.height = 128;
      const gx = gc.getContext('2d'), g = gx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#9fc3dc'); g.addColorStop(1, '#f1e6cc'); gx.fillStyle = g; gx.fillRect(0, 0, 2, 128);
      envS.add(new T.Mesh(new T.SphereGeometry(50, 16, 12), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), side: T.BackSide })));
      const sb = new T.Mesh(new T.SphereGeometry(6, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(6, 5.3, 4) })); sb.position.set(-18, 24, 20); envS.add(sb);
      const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(envS, .02).texture; pm.dispose();
      S.add(new T.HemisphereLight(0xdfe8f2, 0x8a7a55, .6));
      const sun = new T.DirectionalLight(0xffe7bd, 2); sun.position.set(-4, 6, 8); S.add(sun);

      // coin face with a check mark (one 256px texture)
      const c2 = document.createElement('canvas'); c2.width = c2.height = 256; const x = c2.getContext('2d');
      const gr = x.createRadialGradient(95, 85, 10, 128, 128, 128); gr.addColorStop(0, '#fff0b3'); gr.addColorStop(.6, '#e8a920'); gr.addColorStop(1, '#a8730c'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
      x.strokeStyle = '#8a5d08'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 105, 0, 7); x.stroke();
      x.strokeStyle = '#0f5c3c'; x.lineWidth = 20; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(80, 135); x.lineTo(115, 170); x.lineTo(180, 92); x.stroke();
      const faceTex = new T.CanvasTexture(c2); faceTex.encoding = T.sRGBEncoding; faceTex.anisotropy = 4;
      const edge = new T.MeshStandardMaterial({ color: 0xe8a920, metalness: .9, roughness: .3, envMapIntensity: 1.3 });
      const heroFace = new T.MeshStandardMaterial({ map: faceTex, metalness: .75, roughness: .35, envMapIntensity: 1.2 });

      const hero = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, .26, 48), [edge, heroFace, heroFace]);
      hero.rotation.x = Math.PI / 2; const heroG = new T.Group(); heroG.add(hero); heroG.scale.setScalar(.01); S.add(heroG);

      const rings = [0, 1, 2].map(() => {
        const m = new T.Mesh(new T.RingGeometry(1.9, 2, 48), new T.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0, side: T.DoubleSide }));
        S.add(m); return m;
      });

      // coin rain: ONE instanced mesh, 44 coins
      const rainMat = new T.MeshStandardMaterial({ color: 0xcf8a10, metalness: .35, roughness: .5, envMapIntensity: .3 });
      const N = 44, cg = new T.CylinderGeometry(.28, .28, .06, 16), rain = new T.InstancedMesh(cg, rainMat, N); S.add(rain);
      const P = Array.from({ length: N }, () => ({ x: (Math.random() - .5) * 14, y: 7 + Math.random() * 9, z: (Math.random() - .5) * 5 - 1, v: 3 + Math.random() * 3, sx: Math.random() * 6, sy: Math.random() * 6, d: Math.random() * 1.2 }));
      const dummy = new T.Object3D();

      function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.position.z = w / h < .8 ? 12 : 9; cam.updateProjectionMatrix(); }
      addEventListener('resize', resize); resize();

      const easeOutBack = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
      let start = 0;
      function frame(now) {
        raf = requestAnimationFrame(frame);
        if (!start) { start = now; canvas.style.opacity = '1'; if (badgeRef.current) badgeRef.current.style.opacity = '0'; } // 3D is up: swap out the CSS badge
        const t = (now - start) / 1000;
        heroG.scale.setScalar(Math.max(.01, easeOutBack(Math.min(1, t / .7))));
        heroG.rotation.y = t < .9 ? (1 - t / .9) * Math.PI * 4 + Math.sin(t * 1.4) * .25 : Math.sin(t * 1.4) * .25;
        heroG.position.y = Math.sin(t * 2) * .08;
        rings.forEach((r, i) => { const p = ((t - .5 - i * .35) % 1.4) / 1.4; if (t > .5 + i * .35 && p >= 0) { r.scale.setScalar(1 + p * 2.2); r.material.opacity = (1 - p) * .55; } });
        P.forEach((u, i) => {
          const tt = Math.max(0, t - u.d); let y = u.y - tt * u.v; if (y < -7) y += 16 * Math.ceil((-7 - y) / 16);
          dummy.position.set(u.x, y, u.z); dummy.rotation.set(u.sx + tt * 3, 0, u.sy + tt * 2); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix);
        });
        rain.instanceMatrix.needsUpdate = true;
        R.render(S, cam);
        // leave once the animation has played for `duration`, measured from when 3D really appeared
        if (t * 1000 >= duration) finish();
      }
      raf = requestAnimationFrame(frame);

      cleanup = () => {
        cancelAnimationFrame(raf); removeEventListener('resize', resize);
        [cg, hero.geometry, ...rings.map(r => r.geometry)].forEach(o => o.dispose());
        [edge, heroFace, rainMat, ...rings.map(r => r.material)].forEach(o => o.dispose()); faceTex.dispose(); R.dispose();
      };
    }).catch(() => {});

    return () => { dead = true; clearTimeout(timer); cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center',
      background: 'radial-gradient(ellipse at 50% 40%, #146b47 0%, #0a3d28 60%, #052418 100%)', animation: 'gcFade .25s ease-out' }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, transition: 'opacity .35s ease' }} />
      {/* instant CSS badge, shown until the 3D coin is ready */}
      <div ref={badgeRef} aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: 'min(42vh, 58vw)', height: 'min(42vh, 58vw)', transform: 'translate(-50%, -50%)', borderRadius: '50%',
        background: 'radial-gradient(circle at 35% 30%, #fff0b3, #e8a920 60%, #a8730c)', boxShadow: '0 20px 60px rgba(0,0,0,.35)', border: '6px solid #c98f14',
        display: 'grid', placeItems: 'center', transition: 'opacity .35s ease', animation: 'gcPop .6s cubic-bezier(.16,1,.3,1) both' }}>
        <svg width="52%" height="52%" viewBox="0 0 24 24" fill="none" stroke="#0f5c3c" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '12%', textAlign: 'center', color: '#fff', padding: '0 20px', animation: 'gcUp .6s .35s both ease-out' }}>
        <div style={{ fontFamily: "'Plus Jakarta Sans', Inter, sans-serif", fontWeight: 800, fontSize: 'clamp(1.6rem, 4vw, 2.4rem)' }}>You’re verified{name ? `, ${name}` : ''}!</div>
        <div style={{ opacity: .8, marginTop: 6 }}>Taking you to your dashboard…</div>
      </div>
      <style>{`@keyframes gcFade{from{opacity:0}to{opacity:1}}@keyframes gcUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@keyframes gcPop{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}to{opacity:1;transform:translate(-50%,-50%)}}`}</style>
    </div>
  );
}
