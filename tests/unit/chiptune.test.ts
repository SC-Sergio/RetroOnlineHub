import { describe, expect, it } from 'vitest';
import { chords, frequency, held, lead, LENGTH, STEP_SECONDS, STEPS } from '../../src/lib/chiptune.ts';

describe('música de 8 bits', () => {
  it('melodía y acordes duran lo mismo y todas las notas existen', () => {
    expect(chords).toHaveLength(lead.length);
    expect(LENGTH).toBe(128);
    for (const bar of lead) {
      expect(bar).toHaveLength(STEPS);
      expect(bar[0], 'un compás no empieza alargando el anterior').not.toBe('-');
      for (const n of bar) if (n !== '-' && n !== '.') expect(frequency(n)).toBeGreaterThan(300);
    }
    for (const chord of chords) { expect(chord).toHaveLength(4); chord.forEach(frequency); }
  });
  it('afina con La 440 y cuenta las notas largas', () => {
    expect(frequency('A4')).toBe(440);
    expect(frequency('C5')).toBeCloseTo(523.25, 1);
    expect(held(['A4', '-', '-', 'C5'], 0)).toBe(3);
    expect(() => frequency('H4')).toThrow('Nota desconocida');
    expect(LENGTH * STEP_SECONDS).toBeCloseTo(29.1, 1);
  });
});
