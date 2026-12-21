import { describe, it, expect } from 'vitest';
import manifest from './manifest';

describe('manifest.webmanifest export', () => {
  it('declares name + short_name', () => {
    const m = manifest();
    expect(m.name).toBe('Rin VR Vision');
    expect(m.short_name).toBe('Rin VR');
  });

  it('uses Spanish description', () => {
    const m = manifest();
    expect(m.description).toMatch(/AR/);
  });

  it('renders standalone with id, start_url, scope, and compliant PNG icons', () => {
    const m = manifest();
    expect(m.display).toBe('standalone');
    expect(m.id).toBe('/');
    expect(m.start_url).toBe('/');
    expect(m.scope).toBe('/');
    expect(m.icons).toBeDefined();
    expect(m.icons!.some((i) => i.sizes === '192x192' && i.purpose === 'any')).toBe(true);
    expect(m.icons!.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(m.icons!.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  });

  it('theme_color and background_color are 6-digit hex', () => {
    const m = manifest();
    expect(m.theme_color).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(m.background_color).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});