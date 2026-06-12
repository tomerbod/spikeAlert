import React from 'react';
import { COLORS } from '../styles/theme';

interface TimelineItem {
  time: string;
  label: string;
  color?: string;
}

interface Props {
  items: TimelineItem[];
  visibleCount?: number;
  style?: React.CSSProperties;
}

const DEFAULT_ITEMS: TimelineItem[] = [
  { time: '00:17', label: 'First report', color: COLORS.high },
  { time: '00:18', label: '5 matching calls', color: COLORS.high },
  { time: '00:19', label: '11 total reports', color: COLORS.critical },
  { time: '00:20', label: 'Severity raised to Critical', color: COLORS.critical },
];

export const Timeline: React.FC<Props> = ({ items = DEFAULT_ITEMS, visibleCount = 4, style }) => {
  const visible = items.slice(0, visibleCount);
  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderRadius: 10, padding: '12px 16px', fontFamily: "'Inter', system-ui, sans-serif",
      ...style,
    }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 }}>
        Incident Timeline
      </div>
      <div style={{ position: 'relative', paddingLeft: 20 }}>
        <div style={{ position: 'absolute', left: 6, top: 4, bottom: 4, width: 1.5, background: `${COLORS.border}` }} />
        {visible.map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10, position: 'relative' }}>
            <div style={{
              position: 'absolute', left: -17, top: 4, width: 8, height: 8, borderRadius: '50%',
              background: item.color || COLORS.aiCyan, border: `1.5px solid ${COLORS.bg}`,
            }} />
            <span style={{ fontSize: 11, fontFamily: 'monospace', color: COLORS.textMuted, minWidth: 40 }}>{item.time}</span>
            <span style={{ fontSize: 12, color: item.color || COLORS.text, fontWeight: 600 }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
