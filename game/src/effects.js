// Feel: synthesized sound (no audio files), floating damage numbers, ember
// particles and screen shake. Everything is generated in the browser, so the
// game loads nothing over the network.

let audio = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, seconds, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch { /* sound is decoration; never break the duel for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  play: () => { tone(220, 0.16, 'triangle', 0.1, 440); tone(880, 0.1, 'sine', 0.05, null, 0.05); },
  chain: () => { tone(523, 0.12, 'triangle', 0.08); tone(784, 0.14, 'triangle', 0.08, null, 0.08); tone(1046, 0.2, 'sine', 0.07, null, 0.16); },
  hit: () => tone(140, 0.18, 'sawtooth', 0.09, 60),
  heroHit: () => { tone(90, 0.3, 'sawtooth', 0.12, 45); tone(392, 0.2, 'square', 0.04, 196, 0.03); },
  death: () => tone(320, 0.35, 'triangle', 0.08, 70),
  spell: () => tone(1200, 0.25, 'sine', 0.06, 300),
  draw: () => tone(440, 0.08, 'triangle', 0.04, 660),
  turn: () => tone(392, 0.14, 'triangle', 0.06),
  win: () => [523, 659, 784, 1046, 1318].forEach((freq, i) => tone(freq, 0.35, 'triangle', 0.09, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.4, 'triangle', 0.08, null, i * 0.16)),
};

/** A rising number over an element: -4 in red, +3 in green, CHAIN in gold. */
export function floatText(anchor, text, kind = 'damage') {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-text float-${kind}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height * 0.3}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

export function shakeTable(big = false) {
  const table = document.getElementById('table');
  if (!table) return;
  table.classList.remove('shake', 'shake-big');
  void table.offsetWidth; // restart the animation
  table.classList.add(big ? 'shake-big' : 'shake');
}

/** Burst of suit-coloured embers from an element's centre. */
export function emberBurst(anchor, colour = '#ffb347', count = 16) {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * 90;
    spark.style.left = `${rect.left + rect.width / 2}px`;
    spark.style.top = `${rect.top + rect.height / 2}px`;
    spark.style.background = colour;
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance - 40}px`);
    document.body.appendChild(spark);
    setTimeout(() => spark.remove(), 900);
  }
}

/** Slow drifting ash behind the title and table, drawn on one canvas. */
export function startAshfall(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0; let height = 0;
  const motes = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2,
    speed: 0.008 + Math.random() * 0.03, sway: Math.random() * Math.PI * 2,
    warm: Math.random() < 0.35,
  }));
  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    ctx.clearRect(0, 0, width, height);
    for (const mote of motes) {
      mote.y -= mote.speed * dt;
      mote.sway += dt;
      if (mote.y < -0.02) { mote.y = 1.02; mote.x = Math.random(); }
      const x = (mote.x + Math.sin(mote.sway) * 0.008) * width;
      ctx.beginPath();
      ctx.arc(x, mote.y * height, mote.r, 0, Math.PI * 2);
      ctx.fillStyle = mote.warm ? 'rgba(255,150,70,0.55)' : 'rgba(220,215,205,0.35)';
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
