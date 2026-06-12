import React from 'react';
import { COLORS } from '../styles/theme';

type InfoType = 'location' | 'injuries' | 'fire' | 'exit';

interface Props {
  type: InfoType;
  opacity?: number;
  x?: number;
  y?: number;
  blocked?: boolean;
}

const INFO: Record<InfoType, { label: string; color: string }> = {
  location: { label: '📍 Location', color: COLORS.aiCyan },
  injuries: { label: '🚑 Injuries', color: COLORS.high },
  fire: { label: '🔥 Fire spreading', color: COLORS.critical },
  exit: { label: '🚧 Blocked exit', color: COLORS.medium },
};

export const InfoBubble: React.FC<Props> = ({ type, opacity = 1, x = 0, y = 0, blocked = false }) => {
  const info = INFO[type];
  return (
    <div style={{
      position: 'absolute', left: x, top: y,
      background: blocked ? '#333' : `${info.color}22`,
      border: `1px solid ${blocked ? '#555' : info.color}`,
      borderRadius: 6, padding: '4px 10px',
      fontSize: 11, fontWeight: 600, color: blocked ? '#666' : info.color,
      opacity, whiteSpace: 'nowrap',
      textDecoration: blocked ? 'line-through' : 'none',
    }}>
      {info.label}
    </div>
  );
};
