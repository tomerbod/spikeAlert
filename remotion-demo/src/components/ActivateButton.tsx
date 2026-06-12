import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  active?: boolean;
  pulseIntensity?: number;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export const ActivateButton: React.FC<Props> = ({ active = false, pulseIntensity = 0, style }) => {
  const scale = 1 + 0.04 * pulseIntensity;
  const glowSize = 12 + 8 * pulseIntensity;

  if (active) {
    return (
      <div style={{
        padding: '12px 28px', borderRadius: 8,
        background: COLORS.surface2, color: COLORS.text,
        border: `1px solid ${COLORS.border}`,
        fontSize: 14, fontWeight: 700, letterSpacing: 0.3,
        fontFamily: "'Inter', system-ui, sans-serif",
        display: 'inline-flex', alignItems: 'center', gap: 8,
        ...style,
      }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS.critical, animation: 'none' }} />
        SpikeAlert Active
      </div>
    );
  }

  return (
    <div style={{
      padding: '12px 28px', borderRadius: 8,
      background: COLORS.critical, color: 'white',
      fontSize: 14, fontWeight: 700, letterSpacing: 0.3,
      fontFamily: "'Inter', system-ui, sans-serif",
      transform: `scale(${scale})`,
      boxShadow: `0 0 ${glowSize}px ${COLORS.critical}88`,
      display: 'inline-flex', alignItems: 'center', gap: 8,
      cursor: 'pointer',
      ...style,
    }}>
      Activate Crisis Mode
    </div>
  );
};
