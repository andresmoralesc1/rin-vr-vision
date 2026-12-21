import { describe, it, expect } from 'vitest';
import { DEFAULT_LIGHT_ESTIMATE, estimateLightFromSource } from './lightSampler';

describe('lightSampler', () => {
  it('returns default light estimate when source is null', () => {
    expect(estimateLightFromSource(null)).toEqual(DEFAULT_LIGHT_ESTIMATE);
  });

  it('returns default light estimate when image has zero dimensions', () => {
    const img = document.createElement('img');
    expect(estimateLightFromSource(img)).toEqual(DEFAULT_LIGHT_ESTIMATE);
  });
});
