import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS } from '../styles/theme';
import { CallBubble } from '../components/CallBubble';
import { DispatcherIcon } from '../components/DispatcherIcon';
import { fadeIn, slideIn, pulse } from '../utils';

const DISPATCHER_COUNT = 10;
const MAX_BUBBLES = 36;

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

export const Scene01CallSpike: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = fadeIn(frame, 1 * fps, 20);
  const line1Opacity = fadeIn(frame, 2 * fps, 18);
  const line2Opacity = fadeIn(frame, 4 * fps, 18);
  const line3Opacity = fadeIn(frame, 6 * fps, 18);
  const dashOpacity = fadeIn(frame, 1 * fps, 30);

  const line1Y = slideIn(frame, 2 * fps, 18);
  const line2Y = slideIn(frame, 4 * fps, 18);
  const line3Y = slideIn(frame, 6 * fps, 18);

  // How many bubbles are visible
  const bubbleProgress = Math.max(0, (frame - 7 * fps) / (2 * fps));
  const bubbleCount = Math.round(bubbleProgress * MAX_BUBBLES);

  // Background pulse rings
  const pulseVal = pulse(frame, 0.03);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Subtle pulse ring */}
      <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: 600 * pulseVal, height: 600 * pulseVal, borderRadius: '50%',
          border: `1px solid ${COLORS.critical}11`, opacity: 0.3,
          position: 'absolute',
        }} />
        <div style={{
          width: 400 * pulseVal, height: 400 * pulseVal, borderRadius: '50%',
          border: `1px solid ${COLORS.critical}22`, opacity: 0.4,
          position: 'absolute',
        }} />
      </AbsoluteFill>

      {/* Main content - left side text, right side visual */}
      <AbsoluteFill style={{ display: 'flex', alignItems: 'center', padding: '0 100px', gap: 80 }}>
        {/* Left: headline */}
        <div style={{ flex: 1, opacity: dashOpacity }}>
          <div style={{ marginBottom: 40 }}>
            <div style={{
              fontSize: 88, fontWeight: 900, color: COLORS.critical, lineHeight: 1,
              opacity: line1Opacity, transform: `translateY(${line1Y}px)`,
              letterSpacing: -2,
            }}>
              500 calls.
            </div>
            <div style={{
              fontSize: 72, fontWeight: 800, color: COLORS.text, lineHeight: 1.1,
              opacity: line2Opacity, transform: `translateY(${line2Y}px)`,
              marginTop: 16, letterSpacing: -1,
            }}>
              10 dispatchers.
            </div>
            <div style={{
              fontSize: 56, fontWeight: 700, color: COLORS.textMuted, lineHeight: 1.2,
              opacity: line3Opacity, transform: `translateY(${line3Y}px)`,
              marginTop: 16,
            }}>
              First 2 minutes.
            </div>
          </div>
        </div>

        {/* Right: visual - dispatchers + call bubbles */}
        <div style={{ flex: 1, position: 'relative', height: 600, opacity: dashOpacity }}>
          {/* Dispatcher grid - bottom right */}
          <div style={{
            position: 'absolute', bottom: 80, right: 0,
            display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8,
          }}>
            {Array.from({ length: DISPATCHER_COUNT }, (_, i) => (
              <DispatcherIcon key={i} size={52} />
            ))}
          </div>

          {/* Label */}
          <div style={{
            position: 'absolute', bottom: 40, right: 0,
            fontSize: 12, color: COLORS.textMuted, fontWeight: 600, textAlign: 'center', width: '100%',
            opacity: line2Opacity,
          }}>
            HUMAN DISPATCHERS
          </div>

          {/* Call bubbles flooding in */}
          {Array.from({ length: Math.min(bubbleCount, MAX_BUBBLES) }, (_, i) => {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const x = col * 75 + seededRandom(i * 7) * 30;
            const y = row * 68 + seededRandom(i * 11) * 20;
            const isWaiting = i > 8;
            const isCritical = i > 20;
            return (
              <CallBubble
                key={i}
                state={isCritical ? 'waiting' : isWaiting ? 'active' : 'active'}
                size={30 + seededRandom(i * 3) * 10}
                x={x}
                y={y}
                opacity={Math.min(1, (bubbleProgress * MAX_BUBBLES - i) * 2)}
              />
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
