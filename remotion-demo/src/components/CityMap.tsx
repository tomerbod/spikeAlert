import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  width?: number;
  height?: number;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  dimmed?: boolean;
}

export const CityMap: React.FC<Props> = ({ width = 800, height = 500, children, style, dimmed = false }) => {
  // Stylized abstract grid - Tel Aviv style
  const streets: React.ReactNode[] = [];

  // Horizontal streets
  for (let i = 0; i < 10; i++) {
    const y = (i + 1) * (height / 11);
    streets.push(
      <line key={`h${i}`} x1={0} y1={y} x2={width} y2={y}
        stroke="rgba(255,255,255,0.08)" strokeWidth={i % 3 === 0 ? 1.5 : 0.8} />
    );
  }

  // Vertical streets
  for (let i = 0; i < 14; i++) {
    const x = (i + 1) * (width / 15);
    streets.push(
      <line key={`v${i}`} x1={x} y1={0} x2={x} y2={height}
        stroke="rgba(255,255,255,0.08)" strokeWidth={i % 4 === 0 ? 1.5 : 0.8} />
    );
  }

  // City blocks (slightly filled rectangles)
  const blocks = [
    [1, 1, 3, 2], [4, 1, 2, 2], [7, 1, 3, 1],
    [1, 4, 2, 2], [4, 3, 3, 3], [8, 3, 2, 2],
    [1, 7, 4, 2], [6, 6, 3, 2], [10, 5, 3, 2],
  ];

  const cellW = width / 15;
  const cellH = height / 11;

  return (
    <div style={{
      position: 'relative', width, height, overflow: 'hidden', borderRadius: 12,
      background: `linear-gradient(135deg, #060E1A, #08131F, #060E1A)`,
      border: `1px solid ${COLORS.border}`,
      opacity: dimmed ? 0.6 : 1,
      ...style,
    }}>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
        {/* Faint blocks */}
        {blocks.map(([col, row, w, h], i) => (
          <rect key={i}
            x={col * cellW} y={row * cellH} width={w * cellW} height={h * cellH}
            fill="rgba(255,255,255,0.025)" rx={2}
          />
        ))}
        {streets}
        {/* Major roads */}
        <line x1={0} y1={height / 2} x2={width} y2={height / 2}
          stroke="rgba(255,255,255,0.15)" strokeWidth={2} />
        <line x1={width / 2} y1={0} x2={width / 2} y2={height}
          stroke="rgba(255,255,255,0.15)" strokeWidth={2} />
      </svg>
      {children}
    </div>
  );
};
