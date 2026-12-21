import { describe, it, expect } from 'vitest';
import { CATALOG } from '@/lib/rims/catalog';
import {
  makeCaliperMaterial,
  makeChrome,
  makeRotorMaterial,
  makeTireMaterial,
} from './materials';
import { buildWheelAssembly, disposeWheelAssembly } from './rimGeometry';

describe('rimGeometry', () => {
  it('builds and disposes a complete multi-part 3D wheel for all 6 styles', () => {
    const mats = {
      rim: makeChrome(),
      lip: makeChrome(),
      tire: makeTireMaterial(),
      rotor: makeRotorMaterial(),
      caliper: makeCaliperMaterial('red'),
      darkHub: makeTireMaterial(),
    };

    for (const model of CATALOG) {
      const group = buildWheelAssembly(model.style, mats);
      expect(group.getObjectByName('spin-group')).toBeTruthy();
      expect(group.getObjectByName('caliper-group')).toBeTruthy();

      const parts = new Set<string>();
      group.traverse((obj) => {
        const part = (obj as { userData?: { part?: string } }).userData?.part;
        if (part) parts.add(part);
      });
      expect(parts.has('rim')).toBe(true);
      expect(parts.has('tire')).toBe(true);
      expect(parts.has('caliper')).toBe(true);
      expect(parts.has('rotor')).toBe(true);

      expect(() => disposeWheelAssembly(group)).not.toThrow();
    }

    Object.values(mats).forEach((m) => m.dispose());
  });
});
