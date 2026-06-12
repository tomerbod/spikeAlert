import React from 'react';
import { COLORS } from '../styles/theme';

interface Line {
  speaker: 'AI' | 'Caller';
  text: string;
  highlights?: string[];
}

interface Props {
  lines: Line[];
  visibleCount?: number;
  style?: React.CSSProperties;
}

export const TranscriptPanel: React.FC<Props> = ({ lines, visibleCount = 999, style }) => {
  const visible = lines.slice(0, visibleCount);

  function highlightText(text: string, highlights: string[] = []) {
    if (!highlights.length) return <span>{text}</span>;
    let result = text;
    let parts: React.ReactNode[] = [text];

    for (const hl of highlights) {
      const idx = result.indexOf(hl);
      if (idx >= 0) {
        const before = result.slice(0, idx);
        const after = result.slice(idx + hl.length);
        parts = [
          before,
          <span key={hl} style={{
            background: `${COLORS.aiCyan}33`, color: COLORS.aiCyan,
            borderRadius: 3, padding: '0 2px', fontWeight: 700,
          }}>{hl}</span>,
          after,
        ];
        break;
      }
    }
    return <>{parts}</>;
  }

  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderRadius: 10, padding: '14px 16px', fontFamily: "'Inter', system-ui, sans-serif",
      maxHeight: 340, overflowY: 'hidden',
      ...style,
    }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 }}>
        Call Transcript
      </div>
      {visible.map((line, i) => (
        <div key={i} style={{ marginBottom: 10 }}>
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase',
            color: line.speaker === 'AI' ? COLORS.aiCyan : COLORS.textMuted,
            marginBottom: 2,
          }}>
            {line.speaker === 'AI' ? 'SpikeAlert AI' : 'Caller'}
          </div>
          <div style={{
            fontSize: 13, color: COLORS.text, lineHeight: 1.5,
            background: line.speaker === 'AI' ? `${COLORS.aiCyan}11` : 'transparent',
            padding: line.speaker === 'AI' ? '4px 8px' : 0,
            borderRadius: 6, borderLeft: line.speaker === 'AI' ? `2px solid ${COLORS.aiCyan}` : 'none',
          }}>
            {highlightText(line.text, line.highlights)}
          </div>
        </div>
      ))}
    </div>
  );
};
