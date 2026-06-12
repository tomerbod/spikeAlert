import React from 'react';
import { COLORS } from '../styles/theme';

type Severity = 'critical' | 'high' | 'medium';

interface Props {
  severity?: Severity;
  reportCount?: number;
  pulsing?: boolean;
  pulseIntensity?: number;
  label?: string;
  size?: number;
  x?: number;
  y?: number;
  style?: React.CSSProperties;
}

const SEV_COLORS: Record<Severity, string> = {
  critical: COLORS.critical,
  high: COLORS.high,
  medium: COLORS.medium,
};

export const MapPin: React.FC<Props> = ({
  severity = 'critical', reportCount, pulsing = false, pulseIntensity = 1,
  label, size = 36, x = 0, y = 0, style,
}) => {
  const color = SEV_COLORS[severity];
  const pulseScale = pulsing ? 1 + 0.15 * pulseIntensity : 1;

  return (
    <div style={{ position: 'absolute', left: x - size / 2, top: y - size, transform: `scale(${pulseScale})`, ...style }}>
      {pulsing && (
        <div style={{
          position: 'absolute', left: -size * 0.5, top: -size * 0.2,
          width: size * 2, height: size * 2, borderRadius: '50%',
          background: `${color}22`, border: `1px solid ${color}44`,
          transform: `scale(${1 + 0.3 * pulseIntensity})`,
        }} />
      )}
      <svg width={size} height={size * 1.3} viewBox="0 0 36 48" fill="none">
        <path d="M18 2C10.268 2 4 8.268 4 16c0 10 14 30 14 30s14-20 14-30C32 8.268 25.732 2 18 2z"
          fill={`${color}CC`} stroke={color} strokeWidth="1.5" />
        <circle cx="18" cy="16" r="5" fill="white" opacity="0.9" />
      </svg>
      {reportCount !== undefined && (
        <div style={{
          position: 'absolute', top: -6, right: -6,
          background: color, borderRadius: '50%', minWidth: 18, height: 18,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 10, fontWeight: 800, color: severity === 'medium' ? '#111' : 'white',
          border: '1.5px solid #07111F',
        }}>
          {reportCount}
        </div>
      )}
      {label && (
        <div style={{
          position: 'absolute', top: size * 1.4, left: '50%', transform: 'translateX(-50%)',
          background: `${color}EE`, color: severity === 'medium' ? '#111' : 'white',
          fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, whiteSpace: 'nowrap',
        }}>
          {label}
        </div>
      )}
    </div>
  );
};
