import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient } from '@/lib/server/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AllowedMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
const ALLOWED_MIME_TYPES = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 4_200_000; // ~3 MB binary JPEG/PNG/WebP

function isAllowedMimeType(v: string): v is AllowedMimeType {
  return ALLOWED_MIME_TYPES.has(v);
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detected: {
      type: 'boolean',
      description: 'True if at least one car/SUV/truck wheel is clearly visible in the image.',
    },
    vehicleLabel: {
      type: 'string',
      description: 'Short 2-3 word Spanish label of the main vehicle (e.g. "Sedán negro", "SUV blanca"). Empty if none.',
    },
    vehicleType: {
      type: 'string',
      enum: ['sedan', 'hatchback', 'suv', 'pickup', 'coupe', 'other'],
      description: 'Body style classification of the main foreground vehicle.',
    },
    carBox: {
      type: 'object',
      properties: {
        x: { type: 'number', description: 'Normalized left edge (0..1).' },
        y: { type: 'number', description: 'Normalized top edge (0..1).' },
        width: { type: 'number', description: 'Normalized box width (0..1).' },
        height: { type: 'number', description: 'Normalized box height (0..1).' },
      },
      required: ['x', 'y', 'width', 'height'],
    },
    wheels: {
      type: 'array',
      description: 'Up to 2 main visible side wheels of the primary foreground vehicle, ordered left to right.',
      items: {
        type: 'object',
        properties: {
          cx: { type: 'number', description: 'Normalized center X of the outer tire (0..1 of image width).' },
          cy: { type: 'number', description: 'Normalized center Y of the outer tire (0..1 of image height).' },
          radiusX: {
            type: 'number',
            description: 'Horizontal outer tire semi-axis normalized to image width (0..1). Include full black rubber tire, not only the inner alloy rim.',
          },
          radiusY: {
            type: 'number',
            description: 'Vertical outer tire semi-axis normalized to image height (0..1). Include full black rubber tire, not only the inner alloy rim.',
          },
        },
        required: ['cx', 'cy', 'radiusX', 'radiusY'],
      },
    },
    yawDeg: {
      type: 'number',
      description: 'Estimated 3/4 yaw angle in degrees (-65 to +65). Negative if front of car faces left, positive if front faces right, 0 for pure side profile.',
    },
    rollDeg: {
      type: 'number',
      description: 'Road/axle tilt angle in degrees (-25 to +25). 0 when level.',
    },
    rearScale: {
      type: 'number',
      description: 'Ratio of the right wheel apparent diameter divided by the left wheel apparent diameter (0.65 to 1.30). 1.0 for pure side profile.',
    },
    confidence: {
      type: 'number',
      description: 'Confidence score from 0 to 1.',
    },
  },
  required: ['detected', 'vehicleLabel', 'vehicleType', 'carBox', 'wheels', 'yawDeg', 'rollDeg', 'rearScale', 'confidence'],
};

const SYSTEM_INSTRUCTION = [
  'You are an automotive computer-vision specialist returning exact wheel geometry for 3D AR rim overlay.',
  'Locate ONLY the single primary foreground vehicle (car, coupe, sedan, hatchback, SUV, pickup truck, or van). Ignore small background cars.',
  'Return coordinates normalized to [0, 1] where (0, 0) is top-left and (1, 1) is bottom-right.',
  'CRITICAL: For each visible side wheel (maximum 2, sorted left-to-right), measure the FULL OUTER TIRE (rubber edge to rubber edge), NOT just the inner metal rim.',
  'Be exact with the wheel center (hub cap center) cx/cy so a 3D replacement rim snaps right onto the hub.',
  'For yawDeg: 0 for pure flat side profile; negative (-15..-55) if the vehicle nose points left; positive (+15..+55) if the nose points right.',
  'For rearScale: right wheel apparent diameter divided by left wheel apparent diameter (1.0 when both appear equal size).',
  'If no vehicle wheel is clearly visible, set detected=false and wheels=[].',
  'Write vehicleLabel in short natural Spanish (2-3 words max) and set vehicleType to the closest body style.',
].join(' ');

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function asFinite(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function isBase64Image(str: string): boolean {
  return /^[A-Za-z0-9+/=\s]+$/.test(str);
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const rawBase64 = typeof record.imageBase64 === 'string' ? record.imageBase64.trim() : '';
  const mimeType = typeof record.mimeType === 'string' ? record.mimeType.trim().toLowerCase() : '';
  const width = asFinite(record.width, 0);
  const height = asFinite(record.height, 0);

  if (!rawBase64 || rawBase64.length > MAX_BASE64_LENGTH || !isBase64Image(rawBase64)) {
    return NextResponse.json({ error: 'INVALID_IMAGE' }, { status: 400 });
  }
  if (!isAllowedMimeType(mimeType)) {
    return NextResponse.json({ error: 'UNSUPPORTED_MIME_TYPE' }, { status: 400 });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return NextResponse.json({ error: 'AI_NOT_CONFIGURED' }, { status: 503 });
  }

  const aspectNote =
    width > 0 && height > 0
      ? `Image dimensions: ${Math.round(width)}x${Math.round(height)} (aspect ratio ${(width / height).toFixed(2)}).`
      : 'Return normalized 0..1 coordinates.';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: rawBase64.replace(/\s+/g, ''),
        },
        {
          type: 'text',
          text: `${aspectNote} Identify the main foreground vehicle, its bounding box, exact outer tire centers/semi-axes (up to 2 side wheels), and perspective pose.`,
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
      store: false,
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      return NextResponse.json({ error: 'EMPTY_AI_RESPONSE' }, { status: 502 });
    }

    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const rawWheels = Array.isArray(parsed.wheels) ? parsed.wheels : [];
    const wheels = rawWheels
      .slice(0, 2)
      .map((w) => {
        if (!w || typeof w !== 'object') return null;
        const wr = w as Record<string, unknown>;
        const cx = asFinite(wr.cx, -1);
        const cy = asFinite(wr.cy, -1);
        const radiusX = asFinite(wr.radiusX, 0);
        const radiusY = asFinite(wr.radiusY, 0);
        if (cx < 0 || cx > 1 || cy < 0 || cy > 1 || radiusX <= 0.015 || radiusY <= 0.02) {
          return null;
        }
        return {
          cx: clamp(cx, 0, 1),
          cy: clamp(cy, 0, 1),
          radiusX: clamp(radiusX, 0.02, 0.35),
          radiusY: clamp(radiusY, 0.025, 0.48),
        };
      })
      .filter((w): w is { cx: number; cy: number; radiusX: number; radiusY: number } => w !== null)
      .sort((a, b) => a.cx - b.cx);

    const detected = Boolean(parsed.detected) && wheels.length > 0;
    const rawBox =
      parsed.carBox && typeof parsed.carBox === 'object'
        ? (parsed.carBox as Record<string, unknown>)
        : {};
    const carBox = {
      x: clamp(asFinite(rawBox.x, 0), 0, 1),
      y: clamp(asFinite(rawBox.y, 0), 0, 1),
      width: clamp(asFinite(rawBox.width, 0), 0, 1),
      height: clamp(asFinite(rawBox.height, 0), 0, 1),
    };

    const vehicleLabel =
      typeof parsed.vehicleLabel === 'string'
        ? parsed.vehicleLabel.trim().slice(0, 40)
        : '';

    const rawVehicleType =
      typeof parsed.vehicleType === 'string' ? parsed.vehicleType.trim().toLowerCase() : '';
    const allowedVehicleTypes = new Set(['sedan', 'hatchback', 'suv', 'pickup', 'coupe', 'other']);
    const vehicleType = allowedVehicleTypes.has(rawVehicleType) ? rawVehicleType : 'other';

    return NextResponse.json({
      detected,
      vehicleLabel,
      vehicleType,
      carBox,
      wheels,
      yawDeg: clamp(asFinite(parsed.yawDeg, 0), -65, 65),
      rollDeg: clamp(asFinite(parsed.rollDeg, 0), -25, 25),
      rearScale: clamp(asFinite(parsed.rearScale, 1), 0.65, 1.3),
      confidence: clamp(asFinite(parsed.confidence, detected ? 0.85 : 0), 0, 1),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status =
      /429|RESOURCE_EXHAUSTED/i.test(message)
        ? 429
        : /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(message)
          ? 503
          : 502;
    return NextResponse.json(
      { error: status === 429 ? 'RATE_LIMITED' : 'AI_UPSTREAM_ERROR' },
      { status },
    );
  }
}
