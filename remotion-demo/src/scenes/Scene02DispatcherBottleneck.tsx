import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { COLORS } from '../styles/theme';
import { CallerIcon } from '../components/CallerIcon';
import { DispatcherIcon } from '../components/DispatcherIcon';
import { InfoBubble } from '../components/InfoBubble';
import { CallBubble } from '../components/CallBubble';
import { fadeIn, slideIn, pulse } from '../utils';

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

const CALLER_COUNT = 22;
const DISPATCHER_COUNT = 10;
const INFO_TYPES = ['location', 'injuries', 'fire', 'exit'] as const;

export const Scene02DispatcherBottleneck: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 0:10-0:14 = clean flow (frames 0-120)
  // Phase 0:14-0:20 = calls increase (frames 120-300)
  // Phase 0:20-0:28 = bottleneck (frames 300-540)

  const overloadStart = 4 * fps;
  const bottleneckStart = 10 * fps;

  const overloadProgress = Math.max(0, Math.min(1, (frame - overloadStart) / (6 * fps)));
  const bottleneckProgress = Math.max(0, Math.min(1, (frame - bottleneckStart) / (8 * fps)));

  // How many callers visible
  const callerCount = Math.min(CALLER_COUNT, Math.round(8 + overloadProgress * 14));

  // Bottleneck funnel glow
  const funnelGlow = bottleneckProgress;
  const pipeColor = interpolate(bottleneckProgress, [0, 1], [0, 1]);

  // Label opacities
  const label1 = fadeIn(frame, 4 * fps, 20);
  const label2 = fadeIn(frame, 9 * fps, 20);
  const label3 = fadeIn(frame, 14 * fps, 20);

  // Flow animation
  const flowOffset = (frame * 2) % 100;

  // Info bubbles lost at bottleneck
  const infoLost = bottleneckProgress > 0.3;

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Three column layout */}
      <AbsoluteFill style={{ display: 'flex', alignItems: 'stretch', padding: '60px 60px' }}>

        {/* Left column: Callers */}
        <div style={{ width: 260, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 20 }}>
            CALLERS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, width: '100%' }}>
            {Array.from({ length: callerCount }, (_, i) => (
              <CallerIcon key={i} size={38} opacity={Math.min(1, (callerCount - i) * 0.3 + 0.5)} />
            ))}
          </div>
          {/* Overflow indicator */}
          {overloadProgress > 0.7 && (
            <div style={{
              marginTop: 12, fontSize: 13, fontWeight: 700, color: COLORS.critical,
              opacity: overloadProgress,
            }}>
              +{Math.round(overloadProgress * 200)} more...
            </div>
          )}
        </div>

        {/* Center: Pipeline */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {/* Flow arrows */}
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 400 700">
            {/* Pipe left to dispatchers */}
            <path d={`M0 350 Q200 350 200 350`}
              stroke={`rgba(255,255,255,0.08)`} strokeWidth="40" fill="none" />
            {/* Pipe dispatchers to right */}
            <path d={`M200 350 Q400 350 400 350`}
              stroke={`rgba(255,255,255,0.08)`} strokeWidth="40" fill="none" />
            {/* Moving dashes - flow indicator */}
            <path d="M0 350 L400 350"
              stroke={`${COLORS.humanBlue}33`} strokeWidth="2" strokeDasharray="12 8"
              strokeDashoffset={-flowOffset} fill="none" />
            {/* Bottleneck constriction */}
            {bottleneckProgress > 0 && (
              <path d={`M150 ${350 - 15 * (1 - bottleneckProgress)} Q200 350 250 ${350 + 15 * (1 - bottleneckProgress)}`}
                stroke={interpolate(bottleneckProgress, [0, 1], [0, 1]) > 0.5 ? COLORS.critical : COLORS.high}
                strokeWidth={interpolate(bottleneckProgress, [0, 1], [1, 4])}
                fill="none" opacity={bottleneckProgress} />
            )}
          </svg>

          {/* Dispatchers in center */}
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8,
          }}>
            {Array.from({ length: DISPATCHER_COUNT }, (_, i) => (
              <DispatcherIcon key={i} size={46} />
            ))}
          </div>

          {/* Bottleneck label */}
          {bottleneckProgress > 0.2 && (
            <div style={{
              position: 'absolute', top: '35%', left: '50%', transform: 'translate(-50%, -50%)',
              background: `${COLORS.critical}22`, border: `1px solid ${COLORS.critical}`,
              borderRadius: 6, padding: '4px 12px', fontSize: 12, fontWeight: 700, color: COLORS.critical,
              opacity: bottleneckProgress,
              whiteSpace: 'nowrap',
            }}>
              Dispatcher bottleneck
            </div>
          )}

          {/* Moving call bubbles on the pipe */}
          {Array.from({ length: 5 }, (_, i) => {
            const progress = ((flowOffset / 100) + i * 0.2) % 1;
            const x = progress * 380 - 20;
            const dropped = infoLost && i > 2;
            return (
              <div key={i} style={{
                position: 'absolute', top: '49%', left: `${Math.max(0, Math.min(95, x / 4))}%`,
                opacity: dropped ? 0.3 : 0.8,
              }}>
                <CallBubble
                  state={dropped ? 'dropped' : 'active'}
                  size={22}
                  x={0} y={0}
                  opacity={1}
                />
              </div>
            );
          })}

          {/* Queued calls piling up */}
          {bottleneckProgress > 0.4 && Array.from({ length: Math.round(bottleneckProgress * 12) }, (_, i) => {
            const row = Math.floor(i / 4);
            const col = i % 4;
            return (
              <div key={i} style={{
                position: 'absolute',
                top: `${32 + row * 8}%`,
                left: `${5 + col * 10}%`,
                opacity: bottleneckProgress * 0.8,
              }}>
                <CallBubble state="waiting" size={18} x={0} y={0} opacity={1} />
              </div>
            );
          })}
        </div>

        {/* Right column: Response units */}
        <div style={{ width: 220, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 20 }}>
            FIELD UNITS
          </div>
          {/* Response unit waiting - question mark above */}
          {[0, 1, 2].map(i => (
            <div key={i} style={{ position: 'relative', marginBottom: 24, opacity: bottleneckProgress > 0.3 ? 1 : 0.7 }}>
              <div style={{
                width: 48, height: 32, borderRadius: 6,
                background: `${COLORS.responseUnit}22`, border: `2px solid ${COLORS.responseUnit}66`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 20,
              }}>
                🚔
              </div>
              {bottleneckProgress > 0.5 && (
                <div style={{
                  position: 'absolute', top: -20, left: '50%', transform: 'translateX(-50%)',
                  fontSize: 16, color: COLORS.medium,
                  opacity: bottleneckProgress - 0.5,
                }}>
                  ?
                </div>
              )}
            </div>
          ))}

          {/* Info bubbles - some get through early, blocked later */}
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {INFO_TYPES.map((type, i) => (
              <InfoBubble
                key={type}
                type={type}
                blocked={infoLost && i > 0}
                opacity={infoLost && i > 0 ? 0.4 : 1}
                x={0} y={0}
              />
            ))}
          </div>
        </div>
      </AbsoluteFill>

      {/* Text overlays */}
      <div style={{ position: 'absolute', bottom: 60, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 60 }}>
        <div style={{ opacity: label1, fontSize: 14, color: COLORS.textMuted, fontWeight: 600, transition: 'opacity 0.5s' }}>
          "Calls keep coming in"
        </div>
        <div style={{ opacity: label2, fontSize: 14, color: COLORS.high, fontWeight: 600 }}>
          "Human capacity is fixed"
        </div>
        <div style={{ opacity: label3, fontSize: 14, color: COLORS.critical, fontWeight: 700 }}>
          "Critical information gets lost"
        </div>
      </div>
    </AbsoluteFill>
  );
};
