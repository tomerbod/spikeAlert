import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  size?: number;
  x?: number;
  y?: number;
  opacity?: number;
  label?: string;
}

export const ResponseUnit: React.FC<Props> = ({ size = 32, x = 0, y = 0, opacity = 1, label }) => (
  <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, opacity }}>
    <div style={{
      width: size, height: size, borderRadius: 6,
      background: `${COLORS.responseUnit}33`, border: `2px solid ${COLORS.responseUnit}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: `0 0 10px ${COLORS.responseUnit}55`,
    }}>
      <svg width={size * 0.65} height={size * 0.65} viewBox="0 0 24 24" fill="none">
        {/* Simple emergency vehicle */}
        <rect x="2" y="10" width="20" height="10" rx="2" fill={COLORS.responseUnit} opacity="0.7" />
        <rect x="6" y="6" width="10" height="6" rx="1" fill={COLORS.responseUnit} opacity="0.5" />
        <circle cx="7" cy="20" r="2" fill={COLORS.responseUnit} />
        <circle cx="17" cy="20" r="2" fill={COLORS.responseUnit} />
        <rect x="10" y="12" width="4" height="3" rx="0.5" fill="white" opacity="0.8" />
        {/* Light bar */}
        <rect x="8" y="4" width="3" height="2" rx="1" fill={COLORS.critical} />
        <rect x="13" y="4" width="3" height="2" rx="1" fill={COLORS.aiCyan} />
      </svg>
    </div>
    {label && (
      <div style={{
        position: 'absolute', top: size + 4, left: '50%', transform: 'translateX(-50%)',
        background: `${COLORS.responseUnit}EE`, color: 'white',
        fontSize: 9, fontWeight: 700, padding: '1px 4px', borderRadius: 3, whiteSpace: 'nowrap',
      }}>
        {label}
      </div>
    )}
  </div>
);
