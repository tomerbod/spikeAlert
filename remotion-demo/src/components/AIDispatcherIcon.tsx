import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  size?: number;
  opacity?: number;
  glowIntensity?: number;
  style?: React.CSSProperties;
}

export const AIDispatcherIcon: React.FC<Props> = ({ size = 48, opacity = 1, glowIntensity = 1, style }) => {
  const glow = `0 0 ${12 * glowIntensity}px ${COLORS.aiCyan}88, 0 0 ${24 * glowIntensity}px ${COLORS.aiCyan}44`;
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: `linear-gradient(135deg, ${COLORS.aiCyan}22, ${COLORS.aiCyan}44)`,
      border: `2px solid ${COLORS.aiCyan}`,
      boxShadow: glow,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', opacity, position: 'relative',
      ...style,
    }}>
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 32 32" fill="none">
        {/* AI chip head */}
        <rect x="10" y="7" width="12" height="12" rx="3" fill="none" stroke={COLORS.aiCyan} strokeWidth="1.5" />
        <rect x="13" y="10" width="6" height="6" rx="1" fill={COLORS.aiCyan} opacity="0.6" />
        {/* Circuit dots */}
        <circle cx="10" cy="10" r="1" fill={COLORS.aiCyan} />
        <circle cx="22" cy="10" r="1" fill={COLORS.aiCyan} />
        <circle cx="10" cy="17" r="1" fill={COLORS.aiCyan} />
        <circle cx="22" cy="17" r="1" fill={COLORS.aiCyan} />
        {/* Body signal waves */}
        <path d="M8 26c0-4.418 3.582-8 8-8s8 3.582 8 8" stroke={COLORS.aiCyan} strokeWidth="1.5" fill="none" opacity="0.7" />
        {/* Headset */}
        <path d="M9 11 Q9 5 16 5 Q23 5 23 11" stroke={COLORS.aiCyan} strokeWidth="1.5" fill="none" opacity="0.5" />
        <rect x="7.5" y="11" width="2.5" height="4.5" rx="1.25" fill={COLORS.aiCyan} opacity="0.7" />
        <rect x="22" y="11" width="2.5" height="4.5" rx="1.25" fill={COLORS.aiCyan} opacity="0.7" />
      </svg>
    </div>
  );
};
