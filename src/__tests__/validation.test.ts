import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  goalsProblems,
  inRange,
  profileProblems,
  sanitizeAppState,
  sanitizeProfile,
  sanitizeText,
} from '../utils/validation';
import type { AppState, UserProfile } from '../types';

const baseProfile: UserProfile = {
  name: 'Akın',
  gender: 'male',
  age: 30,
  heightCm: 180,
  currentWeightKg: 90,
  targetWeightKg: 80,
  goalType: 'lose',
  activityLevel: 'light',
  weeklyPaceKg: 0.5,
  notificationsEnabled: false,
  onboardingCompleted: true,
};

const baseState = {
  profile: baseProfile,
  goals: { calories: 2000, proteinG: 120, carbsG: 200, fatG: 60, waterLiters: 2.5, bmr: 1800, tdee: 2500 },
  settings: { language: 'tr', theme: 'light', unitSystem: 'metric', geminiModel: 'x' },
  entries: [],
  waterByDate: {},
  savedFoods: [],
  weightHistory: [],
  chatMessages: [],
} as unknown as AppState;

describe('inRange / problems', () => {
  it('rejects absurd ages', () => {
    for (const age of [0, -5, 150, NaN, Infinity]) {
      expect(inRange(age, LIMITS.age)).toBe(false);
      expect(profileProblems({ age }).length).toBe(1);
    }
    expect(profileProblems({ age: 30 })).toEqual([]);
  });

  it('rejects absurd weights and heights', () => {
    expect(profileProblems({ currentWeightKg: 10 }).length).toBe(1);
    expect(profileProblems({ currentWeightKg: 500 }).length).toBe(1);
    expect(profileProblems({ heightCm: 0 }).length).toBe(1);
    expect(profileProblems({ heightCm: 300 }).length).toBe(1);
    expect(profileProblems({ weeklyPaceKg: 5 }).length).toBe(1);
  });

  it('validates goals', () => {
    expect(goalsProblems({ calories: 100 }).length).toBe(1);
    expect(goalsProblems({ calories: 2000, proteinG: 120, carbsG: 200, fatG: 60, waterLiters: 2.5 })).toEqual([]);
    expect(goalsProblems({ waterLiters: 20 }).length).toBe(1);
  });
});

describe('sanitizeProfile', () => {
  it('keeps previous value for invalid numbers', () => {
    const next = sanitizeProfile({ ...baseProfile, age: 0, heightCm: NaN, currentWeightKg: 500 }, baseProfile);
    expect(next.age).toBe(30);
    expect(next.heightCm).toBe(180);
    expect(next.currentWeightKg).toBe(90);
  });

  it('cleans and caps name', () => {
    const next = sanitizeProfile({ ...baseProfile, name: `  <b>x</b>\n\t${'a'.repeat(100)}` }, baseProfile);
    expect(next.name.length).toBeLessThanOrEqual(40);
    expect(next.name).not.toMatch(/[\n\t]/);
  });
});

describe('sanitizeText', () => {
  it('strips control chars and caps length', () => {
    expect(sanitizeText('a\u0000b\nc', 10)).toBe('a b c');
    expect(sanitizeText('x'.repeat(1000), 500).length).toBe(500);
    expect(sanitizeText(null, 10)).toBe('');
  });
});

describe('sanitizeAppState (corrupted local/cloud data)', () => {
  it('survives garbage', () => {
    expect(sanitizeAppState(null, baseState)).toBe(baseState);
    expect(sanitizeAppState('x', baseState)).toBe(baseState);
  });

  it('repairs null age, string entries and bad weights', () => {
    const bad = {
      ...baseState,
      profile: { ...baseProfile, age: null },
      entries: 'x',
      weightHistory: [{ id: '1', date: '2026-01-01', weightKg: 9999 }, { id: '2', date: '2026-01-02', weightKg: 80 }],
      chatMessages: null,
      waterByDate: [],
    } as unknown;
    const out = sanitizeAppState(bad, baseState);
    expect(out.profile.age).toBe(30);
    expect(Array.isArray(out.entries)).toBe(true);
    expect(out.weightHistory.length).toBe(1);
    expect(Array.isArray(out.chatMessages)).toBe(true);
    expect(typeof out.waterByDate).toBe('object');
  });
});
