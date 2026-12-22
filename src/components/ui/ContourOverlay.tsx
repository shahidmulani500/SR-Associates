import React from 'react';

interface ContourOverlayProps {
  stroke?: string;
  opacity?: number;
  className?: string;
}

/** Lightweight decorative topographic contour lines (pure SVG, zero network cost). */
export const ContourOverlay: React.FC<ContourOverlayProps> = ({
  stroke = '#2E6F4E',
  opacity = 0.14,
  className = '',
}) => (
  <svg
    viewBox="0 0 1200 400"
    fill="none"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
    style={{ opacity }}
  >
    <path
      d="M-40 310 C 120 260, 210 140, 390 175 S 640 290, 820 190 S 1060 95, 1250 155"
      stroke={stroke}
      strokeWidth="1.5"
    />
    <path
      d="M-40 265 C 140 215, 230 95, 420 135 S 650 245, 835 145 S 1080 55, 1250 110"
      stroke={stroke}
      strokeWidth="1"
      strokeDasharray="6 6"
    />
    <path
      d="M-40 355 C 130 305, 235 190, 410 220 S 630 330, 830 235 S 1040 135, 1250 205"
      stroke={stroke}
      strokeWidth="1.2"
    />
    <path
      d="M150 40 C 260 110, 480 45, 650 95 S 940 185, 1140 70"
      stroke={stroke}
      strokeWidth="1"
    />
    <ellipse cx="930" cy="145" rx="135" ry="52" stroke={stroke} strokeWidth="1" />
    <ellipse cx="930" cy="145" rx="82" ry="30" stroke={stroke} strokeWidth="1.2" />
    <ellipse cx="930" cy="145" rx="34" ry="12" stroke={stroke} strokeWidth="1" />
  </svg>
);
