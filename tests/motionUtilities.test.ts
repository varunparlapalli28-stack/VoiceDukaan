import { describe, expect, it } from 'vitest';
import { clamp, containsIndicScript, damp, lerp } from '../src/lib/motionUtilities.js';

describe('Kinetic Motion Utilities', () => {
  it('converges exponentially and snaps cleanly within epsilon', () => {
    let current = 0;
    const target = 100;
    for (let i = 0; i < 60; i += 1) {
      current = damp(current, target, 12, 1 / 60, 0.05);
    }
    expect(current).toBe(target);
  });

  it('produces frame-rate independent results across different step counts over same duration', () => {
    let at60fps = 0;
    for (let i = 0; i < 30; i += 1) {
      at60fps = damp(at60fps, 100, 10, 1 / 60, 0.0001);
    }

    let at120fps = 0;
    for (let i = 0; i < 60; i += 1) {
      at120fps = damp(at120fps, 100, 10, 1 / 120, 0.0001);
    }

    expect(Math.abs(at60fps - at120fps)).toBeLessThan(0.05);
  });

  it('detects Telugu and Hindi Indic scripts so ligatures are never split', () => {
    expect(containsIndicScript('ఈ రోజు అమ్మకాలు')).toBe(true);
    expect(containsIndicScript('आज की बिक्री')).toBe(true);
    expect(containsIndicScript('Today Sales')).toBe(false);
  });

  it('clamps and interpolates values accurately', () => {
    expect(clamp(150, 0, 100)).toBe(100);
    expect(clamp(-20, 0, 100)).toBe(0);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });
});
