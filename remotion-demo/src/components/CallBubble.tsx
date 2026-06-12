import React from 'react';
import { COLORS } from '../styles/theme';

type State = 'active' | 'waiting' | 'dropped' | 'answered-by-ai';

interface Props {
  state?: State;
  size?: number;
  opacity?: number;
  x?: number;
  y?: number;
}

const STATE_COLORS: Record<State, string> = {
  active: COLORS.high,
  waiting: COLORS.critical,
  dropped: '#555',
  'answered-by-ai': COLORS.aiCyan,
};

export const CallBubble: React.FC<Props> = ({ state = 'active', size = 28, opacity = 1, x = 0, y = 0 }) => {
  const color = STATE_COLORS[state];
  return (
    <div style={{
      position: 'absolute', left: x, top: y,
      width: size, height: size, borderRadius: '50%',
      background: `${color}33`, border: `1.5px solid ${color}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      opacity, transition: 'all 0.3s',
      boxShadow: state === 'answered-by-ai' ? `0 0 8px ${color}88` : 'none',
    }}>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 16 16" fill="none">
        <path d="M4.4 7.2c.9 1.9 2.5 3.4 4.4 4.4l1.5-1.5c.2-.2.5-.3.7-.1.7.3 1.5.4 2.4.4.4 0 .7.3.7.7V13c0 .4-.3.7-.7.7C7.2 13.7 2 8.5 2 2.3c0-.4.3-.7.7-.7H5c.4 0 .7.3.7.7 0 .9.1 1.7.4 2.4.1.2 0 .5-.1.7L4.4 7.2z"
          fill={color} />
      </svg>
    </div>
  );
};
