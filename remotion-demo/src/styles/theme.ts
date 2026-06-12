export const COLORS = {
  bg: '#07111F',
  surface: '#101C2D',
  surface2: '#0D1726',
  border: 'rgba(255,255,255,0.12)',
  text: '#F4F7FB',
  textMuted: '#9BAEC8',
  aiCyan: '#33D6FF',
  humanBlue: '#4D8DFF',
  critical: '#FF4D4D',
  high: '#FF9F43',
  medium: '#FFD166',
  responseUnit: '#3A86FF',
  success: '#42D392',
  overlay: 'rgba(7,17,31,0.85)',
};

export const FONTS = {
  primary: "'Inter', 'system-ui', sans-serif",
};

export const FPS = 30;

export const SCENE_DURATIONS = {
  s1: 10 * 30,  // 300 frames
  s2: 18 * 30,  // 540 frames
  s3: 14 * 30,  // 420 frames
  s4: 10 * 30,  // 300 frames
  s5: 20 * 30,  // 600 frames
  s6: 20 * 30,  // 600 frames
  s7: 15 * 30,  // 450 frames
  s8: 13 * 30,  // 390 frames
  s9: 5 * 30,   // 150 frames — Try It Live CTA
};

export const TOTAL_FRAMES = Object.values(SCENE_DURATIONS).reduce((a, b) => a + b, 0); // 3600 = 120s
