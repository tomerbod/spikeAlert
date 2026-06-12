import React from 'react';
import { COLORS } from '../styles/theme';

interface Props {
  size?: 'small' | 'medium' | 'large';
  showSubtitle?: boolean;
  style?: React.CSSProperties;
}

export const LogoLockup: React.FC<Props> = ({ size = 'medium', showSubtitle = true, style }) => {
  const sizes = { small: 24, medium: 40, large: 64 };
  const fontSize = sizes[size];

  return (
    <div style={{ textAlign: 'center', fontFamily: "'Inter', system-ui, sans-serif", ...style }}>
      <div style={{ fontSize, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}>
        <span style={{ color: COLORS.critical }}>Spike</span>
        <span style={{ color: COLORS.text }}>Alert</span>
      </div>
      {showSubtitle && (
        <div style={{
          fontSize: fontSize * 0.35, color: COLORS.textMuted, fontWeight: 500,
          letterSpacing: 0.5, marginTop: 6,
        }}>
          AI Crisis Triage for Emergency Dispatch
        </div>
      )}
    </div>
  );
};
