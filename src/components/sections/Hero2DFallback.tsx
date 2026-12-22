import React from 'react';

interface Hero2DFallbackProps {
  mode: 'field' | 'cad';
}

/**
 * High-craft 2D SVG plot visualization.
 * Serves both as the fast initial frame before 3D mounts and as the fallback
 * when WebGL is unavailable.
 */
export const Hero2DFallback: React.FC<Hero2DFallbackProps> = ({ mode }) => {
  const isCad = mode === 'cad';

  return (
    <div
      className={`relative w-full h-full min-h-[340px] sm:min-h-[420px] flex items-center justify-center overflow-hidden rounded-lg border transition-colors duration-500 ${
        isCad ? 'bg-navy border-gridline-dark' : 'bg-[#EAEFE7] border-gridline'
      }`}
    >
      <svg
        viewBox="0 0 640 460"
        className="w-full h-full object-cover"
        role="img"
        aria-label="Illustrated survey plot with contour lines, boundary pegs and total station position"
      >
        <defs>
          <pattern id="plotGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke={isCad ? 'rgba(247,246,241,0.12)' : 'rgba(11,31,58,0.08)'}
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="640" height="460" fill="url(#plotGrid)" />

        {/* Contour rings */}
        <g
          fill="none"
          stroke={isCad ? '#4B8E6C' : '#2E6F4E'}
          strokeOpacity={isCad ? 0.65 : 0.4}
        >
          <path d="M55 340 C140 245, 250 185, 360 205 S520 260, 595 155" strokeWidth="1.4" />
          <path d="M40 295 C135 205, 240 140, 365 160 S515 205, 600 105" strokeWidth="2" />
          <path d="M75 390 C180 305, 275 245, 395 260 S535 305, 605 225" strokeWidth="1.2" strokeDasharray="5 5" />
          <ellipse cx="235" cy="185" rx="95" ry="44" strokeWidth="1.3" />
          <ellipse cx="235" cy="185" rx="55" ry="25" strokeWidth="1.6" />
          <ellipse cx="455" cy="275" rx="70" ry="32" strokeWidth="1.2" />
        </g>

        {/* Parcel boundary polygon */}
        <polygon
          points="130,335 190,115 470,95 520,295 320,380"
          fill={isCad ? 'rgba(232,93,4,0.08)' : 'rgba(46,111,78,0.16)'}
          stroke="#E85D04"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Sightlines from Total Station center to pegs */}
        <g stroke={isCad ? '#F7F6F1' : '#0B1F3A'} strokeOpacity="0.45" strokeDasharray="6 5" strokeWidth="1.4">
          <line x1="308" y1="235" x2="130" y2="335" />
          <line x1="308" y1="235" x2="190" y2="115" />
          <line x1="308" y1="235" x2="470" y2="95" />
          <line x1="308" y1="235" x2="520" y2="295" />
          <line x1="308" y1="235" x2="320" y2="380" />
        </g>

        {/* Survey pegs */}
        {[
          { x: 130, y: 335, label: 'P1 · 99.4m' },
          { x: 190, y: 115, label: 'P2 · 101.8m' },
          { x: 470, y: 95, label: 'P3 · 100.6m' },
          { x: 520, y: 295, label: 'P4 · 98.9m' },
          { x: 320, y: 380, label: 'P5 · 99.1m' },
        ].map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="7" fill="#E85D04" stroke="#F7F6F1" strokeWidth="2.5" />
            <text
              x={p.x + 11}
              y={p.y + 4}
              fontSize="11"
              fontFamily="Space Grotesk, sans-serif"
              fontWeight="600"
              fill={isCad ? '#F7F6F1' : '#0B1F3A'}
            >
              {p.label}
            </text>
          </g>
        ))}

        {/* Total Station marker */}
        <g transform="translate(308,235)">
          <circle r="22" fill="none" stroke={isCad ? '#4B8E6C' : '#0B1F3A'} strokeWidth="1.5" strokeDasharray="4 3" />
          <polygon points="0,-13 12,10 -12,10" fill={isCad ? '#F7F6F1' : '#0B1F3A'} />
          <circle r="4" fill="#E85D04" />
          <text
            x="16"
            y="-12"
            fontSize="11"
            fontFamily="Space Grotesk, sans-serif"
            fontWeight="700"
            fill={isCad ? '#E85D04' : '#0B1F3A'}
          >
            STN-01
          </text>
        </g>

        {/* North arrow */}
        <g transform="translate(578,62)">
          <circle r="22" fill={isCad ? '#071426' : '#FFFFFF'} stroke={isCad ? '#F7F6F1' : '#0B1F3A'} strokeOpacity="0.35" />
          <polygon points="0,-14 6,6 0,2 -6,6" fill="#E85D04" />
          <text
            x="0"
            y="16"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fontFamily="Space Grotesk, sans-serif"
            fill={isCad ? '#F7F6F1' : '#0B1F3A'}
          >
            N
          </text>
        </g>

        {/* Scale bar */}
        <g transform="translate(32,422)">
          <rect x="0" y="0" width="40" height="6" fill={isCad ? '#F7F6F1' : '#0B1F3A'} />
          <rect x="40" y="0" width="40" height="6" fill="none" stroke={isCad ? '#F7F6F1' : '#0B1F3A'} strokeWidth="1.2" />
          <rect x="80" y="0" width="40" height="6" fill={isCad ? '#F7F6F1' : '#0B1F3A'} />
          <text
            x="0"
            y="-6"
            fontSize="10"
            fontFamily="Inter, sans-serif"
            fontWeight="600"
            fill={isCad ? '#F7F6F1' : '#0B1F3A'}
          >
            0 — 15m — 30m (Illustrative schematic)
          </text>
        </g>
      </svg>
    </div>
  );
};
