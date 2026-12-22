import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildWhatsAppQuoteUrl,
  deleteSavedLook,
  loadSavedLooks,
  saveLook,
} from './favorites';

describe('favorites', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns an empty list when nothing is saved', () => {
    expect(loadSavedLooks()).toEqual([]);
  });

  it('saves, loads, and deletes a configuration in localStorage', () => {
    const saved = saveLook({
      modelId: 'mesh-y10',
      finish: 'bronze',
      caliper: 'red',
      rimSize: 20,
      dualMode: true,
      wheelSpacing: 0.54,
      x: 0.1,
      y: 0.15,
      scale: 0.4,
      pitch: 0,
      yaw: 0,
      roll: 0,
    });
    expect(saved).toHaveLength(1);
    expect(loadSavedLooks()[0]?.finish).toBe('bronze');

    const afterDelete = deleteSavedLook(saved[0]!.id);
    expect(afterDelete).toEqual([]);
    expect(loadSavedLooks()).toEqual([]);
  });

  it('builds a properly encoded WhatsApp quote URL', () => {
    const url = buildWhatsAppQuoteUrl({
      modelLabel: 'Malla Y-10',
      finishLabel: 'Bronce',
      caliperLabel: 'Rojo',
      rimSize: 19,
      dualMode: true,
    });
    expect(url).toContain('https://wa.me/573000000000?text=');
    expect(decodeURIComponent(url)).toContain('Malla Y-10');
    expect(decodeURIComponent(url)).toContain('Bronce');
    expect(decodeURIComponent(url)).toContain('19"');
  });

  it('filters out malformed entries from localStorage without throwing', () => {
    const valid = {
      id: 'ok-1',
      createdAt: 1700000000000,
      modelId: 'mesh-y10',
      finish: 'machined-black',
      caliper: 'red',
      rimSize: 20,
      dualMode: true,
      wheelSpacing: 0.54,
      x: 0.1,
      y: 0.15,
      scale: 0.4,
      pitch: 0,
      yaw: 0,
      roll: 0,
    };
    window.localStorage.setItem(
      'rin-vr-vision:saved-looks:v1',
      JSON.stringify([
        null,
        'corrupt',
        { id: 'bad-model', createdAt: 1, modelId: 'unknown' },
        { ...valid, id: 'bad-nan', scale: 'oops' },
        { ...valid, id: 'bad-size', rimSize: 24 },
        valid,
      ]),
    );
    expect(loadSavedLooks()).toEqual([valid]);
  });
});
