import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Rin VR Vision — Apunta la cámara y elige tu próximo rin.';

export default async function AppOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 100%)',
          color: 'white',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#141414',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 24,
            marginBottom: 28,
          }}
        >
          <svg width="72" height="72" viewBox="0 0 40 40" fill="none">
            <path
              d="M5.3 14.2A15.8 15.8 0 0 1 34.7 14.2"
              stroke="#FAFAFA"
              strokeWidth="1.9"
              strokeLinecap="butt"
            />
            <path
              d="M34.7 25.8A15.8 15.8 0 0 1 5.3 25.8"
              stroke="#FAFAFA"
              strokeWidth="1.9"
              strokeLinecap="butt"
            />
            <path
              d="M7.85 14.6A13.3 13.3 0 0 1 32.15 14.6"
              stroke="#FAFAFA"
              strokeWidth="0.7"
              strokeOpacity="0.3"
              strokeLinecap="butt"
            />
            <path
              d="M32.15 25.4A13.3 13.3 0 0 1 7.85 25.4"
              stroke="#FAFAFA"
              strokeWidth="0.7"
              strokeOpacity="0.3"
              strokeLinecap="butt"
            />
            <path
              d="M10.1 8.2L12.6 6.6L17.5 14.7L15.5 14.9ZM29.9 8.2L27.4 6.6L22.5 14.7L24.5 14.9ZM10.1 31.8L12.6 33.4L17.5 25.3L15.5 25.1ZM29.9 31.8L27.4 33.4L22.5 25.3L24.5 25.1Z"
              fill="#FAFAFA"
            />
            <path
              d="M7.2 14.9Q20 13.9 32.8 14.9Q37.6 15.3 37.6 19.6V20.4Q37.6 24.9 32.6 24.9H25.2Q23 24.9 21.8 23.6Q20 22 18.2 23.6Q17 24.9 14.8 24.9H7.4Q2.4 24.9 2.4 20.4V19.6Q2.4 15.3 7.2 14.9Z"
              fill="#FAFAFA"
              fillOpacity="0.06"
              stroke="#FAFAFA"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M7.4 19.3H14.4M25.6 19.3H32.6"
              stroke="#3B82F6"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="20" cy="19.3" r="2.2" fill="#3B82F6" />
          </svg>
        </div>
        <div style={{ fontSize: 56, fontWeight: 700, marginBottom: 16 }}>
          Probador AR
        </div>
        <div
          style={{
            fontSize: 28,
            color: '#9ca3af',
            maxWidth: 900,
            textAlign: 'center',
            padding: '0 40px',
          }}
        >
          Apunta la cámara y elige tu próximo rin.
        </div>
      </div>
    ),
    { ...size },
  );
}
