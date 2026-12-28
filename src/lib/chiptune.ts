/**
 * Música de fondo: composición original para la web, sintetizada en el navegador con las voces de una
 * consola de 8 bits (dos ondas de pulso, un triángulo y ruido). No hay ningún archivo de audio.
 */
export const BPM = 132;
export const STEPS = 8; // corcheas por compás

/** Un compás por línea: nota nueva, «-» la alarga y «.» es silencio. */
export const lead = `
A4 - C5 E5 - D5 C5 B4
C5 - - A4 - F4 A4 C5
G4 - C5 E5 - G5 E5 C5
D5 - - B4 - G4 B4 D5
E5 - A5 G5 - E5 D5 C5
A4 - C5 F5 - E5 D5 C5
B4 - D5 G5 - F5 E5 D5
E5 - - G#4 B4 - E5 .
A5 - - G5 F5 - C5 .
B5 - - A5 G5 - D5 .
G5 - - E5 B4 - E5 G5
A5 - - E5 C5 - A4 .
F5 - E5 F5 - A5 G5 F5
G5 - F5 G5 - B5 A5 G5
A5 - E5 C5 - E5 A5 .
G#5 - E5 B4 - D5 C5 B4`.trim().split('\n').map((bar) => bar.split(' '));

/** Acorde de cada compás; la primera nota es el bajo. */
export const chords = `
A2 C4 E4 A4
F2 A3 C4 F4
C3 E4 G4 C5
G2 B3 D4 G4
A2 C4 E4 A4
F2 A3 C4 F4
G2 B3 D4 G4
E2 G#3 B3 E4
F2 A3 C4 F4
G2 B3 D4 G4
E2 G3 B3 E4
A2 C4 E4 A4
F2 A3 C4 F4
G2 B3 D4 G4
A2 C4 E4 A4
E2 G#3 B3 E4`.trim().split('\n').map((bar) => bar.split(' '));

export const LENGTH = lead.length * STEPS;
export const STEP_SECONDS = 60 / BPM / 2;

const SEMITONES: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function frequency(note: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(note);
  if (!m) throw new Error(`Nota desconocida: ${note}`);
  return 440 * 2 ** ((SEMITONES[m[1]!]! - 9) / 12 + Number(m[2]) - 4);
}

/** Cuántas corcheas suena la nota de ese paso, contando sus «-». */
export function held(bar: string[], step: number): number {
  let n = 1;
  while (bar[step + n] === '-') n++;
  return n;
}

export type Player = (step: number, at: number) => void;

/** Prepara las voces en `ctx` y devuelve la función que toca un paso en un instante. */
export function createPlayer(ctx: BaseAudioContext, out: AudioNode): Player {
  const pulse = (duty: number) => {
    const n = 32, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      re[k] = (2 / (k * Math.PI)) * Math.sin(2 * Math.PI * k * duty);
      im[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * Math.PI * k * duty));
    }
    return ctx.createPeriodicWave(re, im);
  };
  const waves = { square: pulse(0.5), quarter: pulse(0.25), thin: pulse(0.125) };
  const noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const data = noise.getChannelData(0);
  // Ruido de consola: el mismo valor durante varias muestras, con una serie fija.
  for (let i = 0, seed = 7, v = 0; i < data.length; i++) {
    if (i % 4 === 0) { seed = (seed * 16807) % 2147483647; v = (seed / 2147483647) * 2 - 1; }
    data[i] = v;
  }

  const envelope = (at: number, seconds: number, volume: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, at + seconds);
    g.connect(out);
    return g;
  };
  const voice = (wave: PeriodicWave | null, hz: number, at: number, seconds: number, volume: number, bend = 1) => {
    const o = ctx.createOscillator();
    if (wave) o.setPeriodicWave(wave); else o.type = 'triangle';
    o.frequency.setValueAtTime(hz, at);
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz * bend, at + seconds);
    o.connect(envelope(at, seconds, volume));
    o.start(at);
    o.stop(at + seconds + 0.02);
  };
  const hiss = (at: number, seconds: number, volume: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(envelope(at, seconds, volume));
    s.start(at, 0, seconds + 0.02);
  };

  return (step, at) => {
    const bar = Math.floor(step / STEPS) % lead.length, i = step % STEPS, S = STEP_SECONDS;
    const tune = lead[bar]!, chord = chords[bar]!, second = bar >= lead.length / 2;
    const note = tune[i]!;
    if (note !== '-' && note !== '.') {
      const hz = frequency(note), seconds = S * held(tune, i) * 1.1;
      voice(second ? waves.square : waves.quarter, hz, at, seconds, 0.2);
      voice(waves.thin, hz, at + S * 1.5, seconds, 0.05); // eco
    }
    const bass = frequency(chord[0]!);
    voice(null, i % 4 === 3 ? bass * 2 : bass, at, S * 0.95, 0.34);
    for (const half of [0, 1]) {
      const n = chord[1 + ((i * 2 + half) % 3)]!;
      voice(waves.thin, frequency(n) * (second ? 2 : 1), at + half * (S / 2), S * 0.45, 0.05);
    }
    if (i === 0 || i === 4 || (second && i === 5)) voice(null, 150, at, 0.14, 0.45, 0.3);
    if (i === 2 || i === 6) hiss(at, 0.13, 0.13);
    hiss(at, 0.035, i % 2 ? 0.05 : 0.03);
  };
}
