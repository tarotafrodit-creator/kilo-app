import { describe, expect, it } from 'vitest';
import { normalizeMeal } from '../services/gemini';

describe('normalizeMeal (broken / partial model output)', () => {
  it('throws on empty or garbage output instead of returning NaN', () => {
    expect(() => normalizeMeal(null)).toThrow();
    expect(() => normalizeMeal({})).toThrow();
    expect(() => normalizeMeal({ items: 'nope' })).toThrow();
  });

  it('coerces strings / NaN / negatives to safe numbers', () => {
    const r = normalizeMeal({
      mealTitle: 'Test',
      items: [{ name: 'Elma', calories: '95', proteinG: 'abc', carbsG: -5, fatG: 1e9 }],
      totalCalories: 'x',
    });
    expect(r.items[0].calories).toBe(95);
    expect(r.items[0].proteinG).toBe(0);
    expect(r.items[0].carbsG).toBe(0);
    expect(r.items[0].fatG).toBe(500);
    expect(r.totalCalories).toBe(95); // falls back to item sum
    expect(Number.isFinite(r.totalProteinG)).toBe(true);
  });

  it('limits item count and string lengths', () => {
    const items = Array.from({ length: 50 }, (_, i) => ({ name: 'x'.repeat(500) + i, calories: 10 }));
    const r = normalizeMeal({ items, mealTitle: 'y'.repeat(500), healthNote: 'z'.repeat(1000) });
    expect(r.items.length).toBe(20);
    expect(r.items[0].name.length).toBeLessThanOrEqual(80);
    expect(r.mealTitle.length).toBeLessThanOrEqual(80);
    expect(r.healthNote.length).toBeLessThanOrEqual(300);
  });
});
