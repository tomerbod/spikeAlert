import React from 'react';
import { COLORS } from '../styles/theme';

interface Metric {
  label: string;
  value: number;
  color?: string;
}

interface Props {
  metrics: Metric[];
  style?: React.CSSProperties;
}

export const DashboardSummary: React.FC<Props> = ({ metrics, style }) => (
  <div style={{
    display: 'flex', gap: 16, flexWrap: 'wrap',
    ...style,
  }}>
    {metrics.map((m, i) => (
      <div key={i} style={{
        flex: '1 1 160px', background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 10, padding: '16px 20px', textAlign: 'center',
        fontFamily: "'Inter', system-ui, sans-serif",
        boxShadow: m.color ? `0 0 16px ${m.color}22` : 'none',
      }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: m.color || COLORS.aiCyan, lineHeight: 1 }}>
          {m.value}
        </div>
        <div style={{ fontSize: 11, color: COLORS.textMuted, fontWeight: 600, marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {m.label}
        </div>
      </div>
    ))}
  </div>
);
