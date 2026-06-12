import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  size?: number;
  opacity?: number;
  style?: React.CSSProperties;
}

export const DispatcherIcon: React.FC<Props> = ({ size = 48, opacity = 1, style }) => {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: `linear-gradient(135deg, ${COLORS.humanBlue}33, ${COLORS.humanBlue}55)`,
      border: `2px solid ${COLORS.humanBlue}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', opacity, position: 'relative',
      ...style,
    }}>
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 32 32" fill="none">
        {/* Head */}
        <circle cx="16" cy="10" r="5" fill={COLORS.humanBlue} />
        {/* Body */}
        <path d="M8 26c0-4.418 3.582-8 8-8s8 3.582 8 8" stroke={COLORS.humanBlue} strokeWidth="2" fill="none" />
        {/* Headset arc */}
        <path d="M9 11 Q9 5 16 5 Q23 5 23 11" stroke={COLORS.aiCyan} strokeWidth="1.5" fill="none" />
        <rect x="8" y="11" width="3" height="5" rx="1.5" fill={COLORS.aiCyan} />
        <rect x="21" y="11" width="3" height="5" rx="1.5" fill={COLORS.aiCyan} />
        <line x1="11" y1="15" x2="11" y2="17" stroke={COLORS.aiCyan} strokeWidth="1.5" />
      </svg>
    </div>
  );
};
