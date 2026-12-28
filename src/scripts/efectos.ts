/** Efectos de la portada. Sin JavaScript o con «reducir movimiento», la página queda completa y quieta. */
const hero = document.querySelector<HTMLElement>('.hero');
const canvas = document.querySelector<HTMLCanvasElement>('[data-embers]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PIXEL = 5, FRAME = 1000 / 30, COLORS = ['#ff7a35', '#ffb25b', '#ff5a1f', '#fff4ea'];

interface Ember { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
let embers: Ember[] = [], w = 0, h = 0, visible = true, last = 0, running = false;

if (hero && canvas) {
  const g = canvas.getContext('2d')!;
  const fit = () => { w = canvas.width = Math.ceil(hero.clientWidth / PIXEL); h = canvas.height = Math.ceil(hero.clientHeight / PIXEL); };
  const add = (x: number, y: number, burst = false) => {
    const max = burst ? 14 + Math.random() * 16 : 60 + Math.random() * 90;
    embers.push({
      x, y, max, life: max,
      vx: (Math.random() - 0.5) * (burst ? 3 : 0.35), vy: burst ? (Math.random() - 0.7) * 3 : -0.35 - Math.random() * 0.75,
      size: Math.random() < 0.25 ? 2 : 1, color: COLORS[(Math.random() * COLORS.length) | 0]!,
    });
  };
  const draw = (now: number) => {
    if (!visible || document.hidden || calm.matches) { running = false; g.clearRect(0, 0, w, h); return; }
    requestAnimationFrame(draw);
    if (now - last < FRAME) return;
    last = now;
    if (embers.length < w / 5) add(Math.random() * w, h + 1);
    g.clearRect(0, 0, w, h);
    embers = embers.filter((e) => --e.life > 0 && e.y > -2);
    for (const e of embers) {
      e.x += e.vx + Math.sin((e.life + e.max) / 14) * 0.12;
      e.y += e.vy;
      // Se apagan parpadeando, como un sprite, en vez de desvanecerse.
      if (e.life < 18 && e.life % 4 < 2) continue;
      g.fillStyle = e.color;
      g.fillRect(e.x | 0, e.y | 0, e.size, e.size);
    }
  };
  const wake = () => { if (running || calm.matches) return; running = true; requestAnimationFrame(draw); };

  new ResizeObserver(fit).observe(hero);
  new IntersectionObserver(([e]) => { visible = e!.isIntersecting; if (visible) wake(); }).observe(hero);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => { hero.style.removeProperty('--mx'); hero.style.removeProperty('--my'); wake(); });

  hero.addEventListener('pointermove', (e) => {
    if (calm.matches || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    hero.style.setProperty('--mx', (x / r.width - 0.5).toFixed(3));
    hero.style.setProperty('--my', (y / r.height - 0.5).toFixed(3));
    if (Math.random() < 0.35) add(x / PIXEL, y / PIXEL);
  });
  hero.addEventListener('pointerdown', (e) => {
    if (calm.matches) return;
    const r = hero.getBoundingClientRect();
    for (let i = 0; i < 26; i++) add((e.clientX - r.left) / PIXEL, (e.clientY - r.top) / PIXEL, true);
  });
}
