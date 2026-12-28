import { createPlayer, LENGTH, STEP_SECONDS, type Player } from '../lib/chiptune.ts';

const button = document.querySelector<HTMLButtonElement>('[data-music]');
const KEY = 'hub-musica', VOLUME = 0.3;
let ctx: AudioContext | undefined, master: GainNode, meter: AnalyserNode, play: Player;
let on = false, timer = 0, step = 0, next = 0;

const remembered = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const remember = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* sin almacenamiento */ } };

/** Se programa con adelanto: así el ritmo no depende de lo ocupada que esté la página. */
function fill() {
  while (next < ctx!.currentTime + 0.35) {
    play(step, next);
    step = (step + 1) % LENGTH;
    next += STEP_SECONDS;
  }
}

function start() {
  if (on || !button) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    meter = ctx.createAnalyser();
    meter.fftSize = 64;
    master.connect(meter).connect(ctx.destination);
    master.gain.value = 0;
    play = createPlayer(ctx, master);
    next = ctx.currentTime + 0.1;
  }
  on = true;
  button.setAttribute('aria-pressed', 'true');
  void ctx.resume();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.4);
  fill();
  timer = window.setInterval(fill, 100);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(bars);
}

function stop() {
  if (!on || !ctx) return;
  on = false;
  clearInterval(timer);
  button?.setAttribute('aria-pressed', 'false');
  button?.style.removeProperty('--nivel');
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  window.setTimeout(() => { if (!on) void ctx!.suspend(); }, 300);
}

const eq = button ? [...button.querySelectorAll<HTMLElement>('i')] : [];
function bars() {
  if (!on) { eq.forEach((b) => b.style.removeProperty('height')); return; }
  const levels = new Uint8Array(meter.frequencyBinCount);
  meter.getByteFrequencyData(levels);
  // Alturas en saltos de 4 px: barras de píxeles, no una curva suave.
  eq.forEach((b, i) => { b.style.height = `${4 + Math.round((levels[1 + i * 2]! / 255) * 4) * 4}px`; });
  requestAnimationFrame(bars);
}

button?.addEventListener('click', () => {
  remember(on ? 'off' : 'on');
  if (on) stop(); else start();
});

// Los navegadores no dejan sonar nada hasta que alguien toca la página. Empieza con el primer clic,
// nunca con el teclado (taparía a un lector de pantalla) y nunca si ya se silenció antes.
document.addEventListener('click', function first(e) {
  const t = e.target as Element;
  if (t.closest('[data-music]') || e.detail === 0) return;
  if (t.closest('a[href]:not([data-download])')) return;
  document.removeEventListener('click', first);
  if (remembered() !== 'off') start();
});

// Con la pestaña oculta se calla y sigue donde estaba al volver.
document.addEventListener('visibilitychange', () => {
  if (!on || !ctx) return;
  void (document.hidden ? ctx.suspend() : ctx.resume());
});
