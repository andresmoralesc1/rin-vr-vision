import { describe, expect, it } from 'vitest';
import { EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import { DEFAULT_LIGHT_ESTIMATE } from './lightSampler';
import { buildEquirectEnvCanvas, createEquirectEnvTexture } from './envFromSource';

describe('envFromSource', () => {
  it('builds a 512x256 equirectangular reflection canvas from scene light colors', () => {
    const canvas = buildEquirectEnvCanvas({
      ...DEFAULT_LIGHT_ESTIMATE,
      skyHex: '#8ab4f8',
      horizonHex: '#4b5563',
      groundHex: '#111827',
      keyLightPos: [-3.5, 5.2, 4.8],
    });
    expect(canvas.width).toBe(512);
    expect(canvas.height).toBe(256);
  });

  it('configures equirectangular mapping and sRGB colorSpace cleanly', () => {
    const tex = createEquirectEnvTexture(DEFAULT_LIGHT_ESTIMATE);
    expect(tex.mapping).toBe(EquirectangularReflectionMapping);
    expect(tex.colorSpace).toBe(SRGBColorSpace);
    tex.dispose();
  });
});
