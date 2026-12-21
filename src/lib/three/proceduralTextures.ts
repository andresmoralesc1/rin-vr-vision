import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';

export type WheelTextureSet = {
  tireColor: CanvasTexture;
  tireBump: CanvasTexture;
  rotorColor: CanvasTexture;
  rotorBump: CanvasTexture;
  metalBrush: CanvasTexture;
  carbonColor: CanvasTexture;
  carbonBump: CanvasTexture;
  dispose: () => void;
};

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy = 4,
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = isColor ? SRGBColorSpace : '';
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural high-resolution PBR textures for tire sidewalls/tread,
 * drilled & slotted steel brake rotors, and brushed forged alloy surfaces.
 * Zero external files, zero 404s.
 */
export function createWheelTextureSet(maxAnisotropy = 4): WheelTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Performance tire rubber color + bump (radial sidewall ribs & shoulder tread blocks)
  const [tireColorCanvas, tc] = makeCanvas(512, 256);
  if (tc) {
    tc.fillStyle = '#18191c';
    tc.fillRect(0, 0, 512, 256);

    // Subtle dark satin sheen variation
    const grad = tc.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#121316');
    grad.addColorStop(0.28, '#1e2024');
    grad.addColorStop(0.5, '#191a1d');
    grad.addColorStop(0.72, '#1e2024');
    grad.addColorStop(1, '#111215');
    tc.fillStyle = grad;
    tc.fillRect(0, 0, 512, 256);

    // Longitudinal tread channels
    tc.fillStyle = '#0c0d0f';
    [52, 92, 164, 204].forEach((y) => {
      tc.fillRect(0, y, 512, 5);
    });

    // Diagonal shoulder sipes
    tc.strokeStyle = '#0d0e10';
    tc.lineWidth = 4;
    for (let x = -32; x < 544; x += 24) {
      tc.beginPath();
      tc.moveTo(x, 0);
      tc.lineTo(x + 14, 52);
      tc.stroke();

      tc.beginPath();
      tc.moveTo(x + 14, 204);
      tc.lineTo(x, 256);
      tc.stroke();

      tc.beginPath();
      tc.moveTo(x, 96);
      tc.lineTo(x + 10, 160);
      tc.stroke();
    }
  }

  const [tireBumpCanvas, tb] = makeCanvas(512, 256);
  if (tb) {
    tb.fillStyle = '#909090';
    tb.fillRect(0, 0, 512, 256);

    tb.fillStyle = '#252525';
    [52, 92, 164, 204].forEach((y) => {
      tb.fillRect(0, y, 512, 5);
    });

    tb.strokeStyle = '#303030';
    tb.lineWidth = 4;
    for (let x = -32; x < 544; x += 24) {
      tb.beginPath();
      tb.moveTo(x, 0);
      tb.lineTo(x + 14, 52);
      tb.stroke();

      tb.beginPath();
      tb.moveTo(x + 14, 204);
      tb.lineTo(x, 256);
      tb.stroke();

      tb.beginPath();
      tb.moveTo(x, 96);
      tb.lineTo(x + 10, 160);
      tb.stroke();
    }

    // Subtle radial sidewall rib bands for the Lathe sport tire profile
    tb.strokeStyle = 'rgba(255,255,255,0.14)';
    tb.lineWidth = 2;
    [22, 34, 222, 234].forEach((y) => {
      tb.beginPath();
      tb.moveTo(0, y);
      tb.lineTo(512, y);
      tb.stroke();
    });

    // Fine rubber grain
    for (let i = 0; i < 1800; i++) {
      const gx = (i * 73) % 512;
      const gy = (i * 137) % 256;
      tb.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      tb.fillRect(gx, gy, 2, 2);
    }
  }

  // 2. Drilled & slotted steel brake rotor color + bump (circular lathe finish)
  const [rotorColorCanvas, rc] = makeCanvas(512, 512);
  const [rotorBumpCanvas, rb] = makeCanvas(512, 512);
  if (rc && rb) {
    const cx = 256;
    const cy = 256;

    // Base brushed steel
    const rad = rc.createRadialGradient(cx, cy, 40, cx, cy, 256);
    rad.addColorStop(0, '#1f2329');
    rad.addColorStop(0.45, '#2b3038');
    rad.addColorStop(0.49, '#8b939e');
    rad.addColorStop(0.68, '#9aa2ad');
    rad.addColorStop(0.92, '#7d8590');
    rad.addColorStop(1, '#4b525c');
    rc.fillStyle = rad;
    rc.fillRect(0, 0, 512, 512);

    rb.fillStyle = '#888888';
    rb.fillRect(0, 0, 512, 512);

    // Concentric lathe-machining streaks
    for (let r = 128; r < 248; r += 3) {
      const bright = 120 + ((r * 17) % 45);
      rc.strokeStyle = `rgba(${bright},${bright + 4},${bright + 8},0.22)`;
      rc.lineWidth = 1.4;
      rc.beginPath();
      rc.arc(cx, cy, r, 0, Math.PI * 2);
      rc.stroke();

      rb.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)';
      rb.lineWidth = 1.2;
      rb.beginPath();
      rb.arc(cx, cy, r, 0, Math.PI * 2);
      rb.stroke();
    }

    // 10 curved gas ventilation slots + cross-drilled cooling holes
    const spokes = 10;
    for (let i = 0; i < spokes; i++) {
      const baseA = (i / spokes) * Math.PI * 2;

      // Slot
      rc.save();
      rc.translate(cx, cy);
      rc.rotate(baseA);
      rc.strokeStyle = '#14171c';
      rc.lineWidth = 5;
      rc.lineCap = 'round';
      rc.beginPath();
      rc.moveTo(142, 0);
      rc.quadraticCurveTo(188, 22, 232, 48);
      rc.stroke();
      rc.restore();

      rb.save();
      rb.translate(cx, cy);
      rb.rotate(baseA);
      rb.strokeStyle = '#080808';
      rb.lineWidth = 6;
      rb.lineCap = 'round';
      rb.beginPath();
      rb.moveTo(142, 0);
      rb.quadraticCurveTo(188, 22, 232, 48);
      rb.stroke();
      rb.restore();

      // Cluster of 3 cross-drilled holes offset from each slot
      const holeAngle = baseA + Math.PI / spokes;
      for (let h = 0; h < 3; h++) {
        const hr = 148 + h * 34;
        const ha = holeAngle + h * 0.08;
        const hx = cx + Math.cos(ha) * hr;
        const hy = cy + Math.sin(ha) * hr;

        rc.fillStyle = '#0e1014';
        rc.beginPath();
        rc.arc(hx, hy, 5.2, 0, Math.PI * 2);
        rc.fill();

        rb.fillStyle = '#050505';
        rb.beginPath();
        rb.arc(hx, hy, 6, 0, Math.PI * 2);
        rb.fill();
      }
    }
  }

  // 3. Directional brushed forged aluminum roughness/micro-grain texture
  const [brushCanvas, bc] = makeCanvas(256, 256);
  if (bc) {
    bc.fillStyle = '#808080';
    bc.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const lum = 108 + ((y * 37) % 36);
      bc.fillStyle = `rgb(${lum},${lum},${lum})`;
      bc.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 160; i++) {
      const y = (i * 19) % 256;
      bc.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      bc.fillRect((i * 41) % 256, y, 72, 1);
    }
  }

  // 4. Seamless 2x2 twill 3K carbon-fiber weave (color + dome bump map)
  const [carbonColorCanvas, cc] = makeCanvas(256, 256);
  const [carbonBumpCanvas, cb] = makeCanvas(256, 256);
  if (cc && cb) {
    const cell = 16; // 16x16 grid across 256px (clean 2x2 twill modulo 4)
    const cells = 256 / cell;
    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        const px = gx * cell;
        const py = gy * cell;
        const warpOnTop = (gx + gy) % 4 < 2;

        if (warpOnTop) {
          // Horizontal bundle catching bright overhead specular
          const cg = cc.createLinearGradient(px, py, px, py + cell);
          cg.addColorStop(0, '#14171d');
          cg.addColorStop(0.28, '#4a515d');
          cg.addColorStop(0.5, '#687182');
          cg.addColorStop(0.72, '#424854');
          cg.addColorStop(1, '#101217');
          cc.fillStyle = cg;
          cc.fillRect(px, py, cell, cell);

          // Micro longitudinal filaments
          cc.fillStyle = 'rgba(255,255,255,0.06)';
          cc.fillRect(px, py + 4, cell, 1);
          cc.fillRect(px, py + 11, cell, 1);

          const bg = cb.createLinearGradient(px, py, px, py + cell);
          bg.addColorStop(0, '#2a2a2a');
          bg.addColorStop(0.5, '#e8e8e8');
          bg.addColorStop(1, '#2a2a2a');
          cb.fillStyle = bg;
          cb.fillRect(px, py, cell, cell);
        } else {
          // Vertical bundle subtly recessed & cooler tone
          const cg = cc.createLinearGradient(px, py, px + cell, py);
          cg.addColorStop(0, '#0d0f14');
          cg.addColorStop(0.28, '#282d36');
          cg.addColorStop(0.5, '#3b424f');
          cg.addColorStop(0.72, '#252a32');
          cg.addColorStop(1, '#0b0d11');
          cc.fillStyle = cg;
          cc.fillRect(px, py, cell, cell);

          cc.fillStyle = 'rgba(255,255,255,0.04)';
          cc.fillRect(px + 4, py, 1, cell);
          cc.fillRect(px + 11, py, 1, cell);

          const bg = cb.createLinearGradient(px, py, px + cell, py);
          bg.addColorStop(0, '#1e1e1e');
          bg.addColorStop(0.5, '#c4c4c4');
          bg.addColorStop(1, '#1e1e1e');
          cb.fillStyle = bg;
          cb.fillRect(px, py, cell, cell);
        }

        // Crisp dark micro-seam between intersecting tows
        cc.strokeStyle = 'rgba(4,5,7,0.45)';
        cc.lineWidth = 1;
        cc.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      }
    }
  }

  const tireColor = finalizeTexture(tireColorCanvas, true, aniso);
  const tireBump = finalizeTexture(tireBumpCanvas, false, aniso);
  const rotorColor = finalizeTexture(rotorColorCanvas, true, aniso);
  const rotorBump = finalizeTexture(rotorBumpCanvas, false, aniso);
  const metalBrush = finalizeTexture(brushCanvas, false, aniso);
  const carbonColor = finalizeTexture(carbonColorCanvas, true, aniso);
  const carbonBump = finalizeTexture(carbonBumpCanvas, false, aniso);

  // Repeat tire tread evenly around wheel circumference
  tireColor.repeat.set(4, 1);
  tireBump.repeat.set(4, 1);
  // Tight 3K weave repeat across forged spokes and barrel
  carbonColor.repeat.set(5, 5);
  carbonBump.repeat.set(5, 5);

  return {
    tireColor,
    tireBump,
    rotorColor,
    rotorBump,
    metalBrush,
    carbonColor,
    carbonBump,
    dispose() {
      tireColor.dispose();
      tireBump.dispose();
      rotorColor.dispose();
      rotorBump.dispose();
      metalBrush.dispose();
      carbonColor.dispose();
      carbonBump.dispose();
    },
  };
}
