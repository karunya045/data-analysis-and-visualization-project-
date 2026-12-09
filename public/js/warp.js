// Canvas coordinates are CSS pixels. Depth runs from 1 (far) to 0 (near).
export const WARP = {
  speed: 0.19, burstMultiplier: 4.5,
  desktopStars: 400, mobileStars: 180, rings: 8,
  colors: ['#ffffff', '#63ded0', '#e58a1f'],
  center: '#0b4f43', edge: '#072e26'
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let dispose, speed = WARP.speed, boostUntil = 0;

export function setSpeed(n) {
  if (Number.isFinite(n)) speed = Math.min(3, Math.max(0, n));
}
export function burst(ms) {
  if (Number.isFinite(ms)) boostUntil = performance.now() + Math.max(0, ms);
}
export function stopWarp() {
  dispose?.();
  dispose = undefined;
  boostUntil = 0;
}

export function startWarp(canvas) {
  stopWarp();
  if (reduced.matches) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  let width, height, background, frame, previous, phase = 0, velocity = speed;
  let cx = 0.5, cy = 0.5, targetX = cx, targetY = cy;
  const stars = [];
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true };

  function seed(star, depth) {
    star.x = Math.random() - 0.5;
    star.y = Math.random() - 0.5;
    star.z = depth;
    const tint = Math.random();
    star.color = WARP.colors[tint < 0.06 ? 2 : tint < 0.47 ? 1 : 0];
    return star;
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    background = ctx.createRadialGradient(width/2, height/2, 0, width/2, height/2, Math.hypot(width, height)/2);
    background.addColorStop(0, WARP.center);
    background.addColorStop(1, WARP.edge);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const count = width <= 700 ? WARP.mobileStars : WARP.desktopStars;
    stars.length = Math.min(stars.length, count);
    while (stars.length < count) stars.push(seed({}, 0.05 + Math.random() * 0.95));
  }
  function draw(now) {
    const dt = Math.min((now - previous) / 1000, 0.04);
    previous = now;
    const blend = 1 - Math.exp(-6 * dt);
    velocity += ((now < boostUntil ? WARP.burstMultiplier : 1) * speed - velocity) * blend;
    cx += (targetX - cx) * blend;
    cy += (targetY - cy) * blend;
    const ox = cx * width, oy = cy * height;
    ctx.globalAlpha = 0.33;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    phase = (phase + velocity * dt) % 1;
    const radius = Math.hypot(width, height) * 0.62;
    ctx.strokeStyle = WARP.colors[1];
    ctx.lineWidth = 1;
    for (let i = 0; i < WARP.rings; i++) {
      const t = (phase + i / WARP.rings) % 1;
      ctx.globalAlpha = 0.12 * Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.arc(ox, oy, radius * (0.012 + t * t * t), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const star of stars) {
      star.z -= dt * velocity;
      if (star.z < 0.055) seed(star, 1);
      const z = star.z;
      const x = star.x * width * 0.85, y = star.y * height * 0.85;
      const headX = ox + x/z, headY = oy + y/z;
      if (headX < -20 || headX > width+20 || headY < -20 || headY > height+20) {
        seed(star, 1);
        continue;
      }
      const tail = z + 0.009 + velocity * 0.065;
      ctx.strokeStyle = star.color;
      ctx.globalAlpha = 0.18 + (1-z) * 0.82;
      ctx.lineWidth = 0.55 + (1-z) * 1.7;
      ctx.beginPath();
      ctx.moveTo(ox + x/tail, oy + y/tail);
      ctx.lineTo(headX, headY);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }
  function visibility() {
    cancelAnimationFrame(frame);
    if (!document.hidden && !reduced.matches) {
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  window.addEventListener('pointermove', e => {
    targetX = 0.5 + (e.clientX / width - 0.5) * 0.14;
    targetY = 0.5 + (e.clientY / height - 0.5) * 0.14;
  }, options);
  window.addEventListener('resize', resize, options);
  document.addEventListener('visibilitychange', visibility, options);
  reduced.addEventListener('change', visibility, options);
  dispose = () => { listeners.abort(); cancelAnimationFrame(frame); };
  resize();
  visibility();
}

// The modal owns focus. Route bursts are decorative and never intercept input.
export function initWarp() {
  const dialog = document.querySelector('#warp-intro');
  const replay = document.querySelector('#warp-replay');
  const enter = dialog.querySelector('button');
  const skip = dialog.querySelector('a');
  const seenKey = 'tt-warp-intro-seen';
  let overlay, fadeTimer, closeTimer, returnTo;

  function clear() {
    clearTimeout(fadeTimer);
    clearTimeout(closeTimer);
    fadeTimer = closeTimer = undefined;
    stopWarp();
    overlay?.querySelector('canvas')?.remove();
    if (overlay === dialog) {
      dialog.close();
      dialog.setAttribute('aria-hidden', 'true');
      dialog.classList.remove('warp-leaving', 'warp-glow');
      returnTo?.focus({ preventScroll: true });
    } else {
      overlay?.remove();
    }
    overlay = null;
  }
  function mount(layer) {
    overlay = layer;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    layer.prepend(canvas);
    startWarp(canvas);
  }
  function openIntro() {
    if (reduced.matches || dialog.open) return;
    clear();
    returnTo = document.activeElement === replay ? replay : document.querySelector('#view');
    try { sessionStorage.setItem(seenKey, '1'); } catch { /* Storage is optional. */ }
    dialog.removeAttribute('aria-hidden');
    dialog.showModal();
    mount(dialog);
    enter.focus();
  }
  enter.addEventListener('click', () => {
    if (closeTimer) return;
    burst(1200);
    fadeTimer = setTimeout(() => dialog.classList.add('warp-glow', 'warp-leaving'), 1200);
    closeTimer = setTimeout(clear, 1480);
  });
  skip.addEventListener('click', e => { e.preventDefault(); clear(); });
  dialog.addEventListener('cancel', e => { e.preventDefault(); clear(); });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation();
    if (e.key === 'Tab') {
      e.preventDefault();
      (document.activeElement === enter ? skip : enter).focus();
    }
  });
  replay.addEventListener('click', openIntro);
  window.addEventListener('hashchange', () => {
    if (dialog.open || reduced.matches || document.hidden) return;
    clear();
    const layer = document.createElement('div');
    layer.className = 'warp-route';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    mount(layer);
    burst(450);
    fadeTimer = setTimeout(() => layer.classList.add('warp-leaving'), 210);
    closeTimer = setTimeout(clear, 450);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlay && !dialog.open) clear();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) clear(); });
  window.addEventListener('pagehide', clear);
  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === '1'; } catch { /* Use this visit only. */ }
  if (!seen || new URLSearchParams(location.search).get('intro') === '1') openIntro();
}
