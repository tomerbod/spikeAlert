import { interpolate, spring } from 'remotion';

export function fadeIn(frame: number, start: number, duration: number): number {
  return interpolate(frame, [start, start + duration], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

export function fadeOut(frame: number, start: number, duration: number): number {
  return interpolate(frame, [start, start + duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

export function slideIn(frame: number, start: number, duration: number, fromY: number = 30): number {
  return interpolate(frame, [start, start + duration], [fromY, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

export function slideInX(frame: number, start: number, duration: number, fromX: number = 60): number {
  return interpolate(frame, [start, start + duration], [fromX, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
}

export function countUp(frame: number, start: number, duration: number, from: number, to: number): number {
  return Math.round(interpolate(frame, [start, start + duration], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
}

export function pulse(frame: number, frequency: number = 0.05, min: number = 0.85, max: number = 1.0): number {
  return min + (max - min) * (0.5 + 0.5 * Math.sin(frame * frequency * Math.PI * 2));
}

export function springIn(frame: number, start: number, fps: number): number {
  return spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 120 } });
}

export function scaleIn(frame: number, start: number, fps: number, from: number = 0.8, to: number = 1.0): number {
  const s = springIn(frame, start, fps);
  return from + (to - from) * s;
}
