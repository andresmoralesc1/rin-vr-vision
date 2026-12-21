import type { RimStyle } from '@/lib/rims/catalog';

type Props = { style: RimStyle; size?: number; className?: string };

/** Crisp vector spoke preview matching each 3D rim geometry style. */
export function RimIcon({ style, size = 24, className = '' }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="13.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="3" fill="currentColor" />

      {style === 'sport' &&
        [0, 72, 144, 216, 288].map((deg) => (
          <path
            key={deg}
            d="M16 13L16 3.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${deg} 16 16)`}
          />
        ))}

      {style === 'mesh' &&
        [0, 72, 144, 216, 288].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 16 16)`}>
            <path d="M14.5 13L11.5 4M17.5 13L20.5 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ))}

      {style === 'concave' &&
        [0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M16 13L16 3.8"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            transform={`rotate(${deg} 16 16)`}
          />
        ))}

      {style === 'turbine' &&
        Array.from({ length: 10 }).map((_, i) => (
          <path
            key={i}
            d="M16 13L19.8 4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            transform={`rotate(${i * 36} 16 16)`}
          />
        ))}

      {style === 'classic' && (
        <>
          <circle cx="16" cy="16" r="10.2" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 1.5" />
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 45} 16 16)`}>
              <path d="M14.5 13.2L12.5 5.5M17.5 13.2L19.5 5.5" stroke="currentColor" strokeWidth="1.15" />
            </g>
          ))}
        </>
      )}

      {style === 'split' &&
        [0, 72, 144, 216, 288].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 16 16)`}>
            <path d="M14.4 13L14.2 3.8M17.6 13L17.8 3.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ))}

      {style === 'star' &&
        [0, 72, 144, 216, 288].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 16 16)`}>
            <path
              d="M14.6 13.2L16.8 3.6L18.2 4L17 13.2Z"
              fill="currentColor"
              opacity="0.92"
            />
          </g>
        ))}

      {style === 'rally' && (
        <>
          <circle cx="16" cy="16" r="5.6" stroke="currentColor" strokeWidth="1.1" />
          {Array.from({ length: 15 }).map((_, i) => (
            <path
              key={i}
              d="M16 13L16 3.5"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeLinecap="round"
              transform={`rotate(${i * 24} 16 16)`}
            />
          ))}
        </>
      )}

      {style === 'beadlock' && (
        <>
          <circle cx="16" cy="16" r="11.2" stroke="currentColor" strokeWidth="1.6" strokeDasharray="1.8 1.6" />
          {Array.from({ length: 8 }).map((_, i) => (
            <path
              key={i}
              d="M16 13L16 5.2"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={`rotate(${i * 45} 16 16)`}
            />
          ))}
        </>
      )}

      {style === 'monodisc' && (
        <>
          <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="6.5" opacity="0.28" />
          <circle cx="16" cy="16" r="7.2" stroke="currentColor" strokeWidth="1.2" />
          {Array.from({ length: 12 }).map((_, i) => (
            <path
              key={i}
              d="M16 7.8L17.6 5.2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              transform={`rotate(${i * 30} 16 16)`}
            />
          ))}
        </>
      )}
    </svg>
  );
}
