import { ImageResponse } from 'next/og';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0A0A0A',
          borderRadius: 8,
        }}
      >
        <svg width="26" height="26" viewBox="0 0 40 40" fill="none">
          <path
            d="M5.3 14.2A15.8 15.8 0 0 1 34.7 14.2"
            stroke="#FAFAFA"
            strokeWidth="2.3"
            strokeLinecap="butt"
          />
          <path
            d="M34.7 25.8A15.8 15.8 0 0 1 5.3 25.8"
            stroke="#FAFAFA"
            strokeWidth="2.3"
            strokeLinecap="butt"
          />
          <path
            d="M10.1 8.2L12.6 6.6L17.5 14.7L15.5 14.9ZM29.9 8.2L27.4 6.6L22.5 14.7L24.5 14.9ZM10.1 31.8L12.6 33.4L17.5 25.3L15.5 25.1ZM29.9 31.8L27.4 33.4L22.5 25.3L24.5 25.1Z"
            fill="#FAFAFA"
          />
          <path
            d="M7.2 14.9Q20 13.9 32.8 14.9Q37.6 15.3 37.6 19.6V20.4Q37.6 24.9 32.6 24.9H25.2Q23 24.9 21.8 23.6Q20 22 18.2 23.6Q17 24.9 14.8 24.9H7.4Q2.4 24.9 2.4 20.4V19.6Q2.4 15.3 7.2 14.9Z"
            fill="#FAFAFA"
            fillOpacity="0.08"
            stroke="#FAFAFA"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M7.4 19.3H14.4M25.6 19.3H32.6"
            stroke="#3B82F6"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="20" cy="19.3" r="2.5" fill="#3B82F6" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
