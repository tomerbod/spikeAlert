import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';
import { DispatcherIcon } from '../components/DispatcherIcon';
import { AIDispatcherIcon } from '../components/AIDispatcherIcon';
import { ActivateButton } from '../components/ActivateButton';
import { LogoLockup } from '../components/LogoLockup';
import { fadeIn, springIn, pulse } from '../utils';

const AI_DISPATCHER_COUNT = 36;
const HUMAN_DISPATCHER_COUNT = 10;

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

export const Scene04ProductReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 0:42-0:44: dashboard reveal
  // 0:44-0:46: button click animation
  // 0:46-0:50: AI dispatchers appear
  // 0:50-0:52: final composition

  const dashOpacity = fadeIn(frame, 0, 20);
  const btnAppear = fadeIn(frame, 0.5 * fps, 15);
  const activated = frame > 2 * fps; // button clicked at 2s
  const armyAppear = frame > 2.5 * fps;

  const pulseIntensity = activated ? 0 : pulse(frame, 0.08, 0, 1);
  const buttonScale = activated ? springIn(frame, 2 * fps, fps) : 1;

  const aiSpring = springIn(frame, 3 * fps, fps);

  // Banner
  const bannerOpacity = activated ? fadeIn(frame, 2 * fps, 15) : 0;

  // How many AI dispatchers visible
  const aiCount = armyAppear ? Math.round(Math.min(AI_DISPATCHER_COUNT, (frame - 3 * fps) / fps * 18)) : 0;

  const armyOpacity = fadeIn(frame, 3 * fps, 20);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Real dashboard background when in initial state */}
      {!armyAppear && (
        <AbsoluteFill style={{ opacity: dashOpacity * 0.7 }}>
          <Img src={staticFile('assets/dashboard-normal.png')}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(to right, rgba(7,17,31,0.5) 0%, rgba(7,17,31,0.3) 100%)',
          }} />
        </AbsoluteFill>
      )}

      {/* Active dashboard background */}
      {activated && armyAppear && (
        <AbsoluteFill style={{ opacity: 0.3 }}>
          <Img src={staticFile('assets/dashboard-active.png')}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 0, background: `${COLORS.bg}88` }} />
        </AbsoluteFill>
      )}

      {/* Logo top */}
      <div style={{
        position: 'absolute', top: 60, left: 0, right: 0, display: 'flex', justifyContent: 'center',
        opacity: dashOpacity,
      }}>
        <LogoLockup size="medium" showSubtitle={false} />
      </div>

      {/* Activate button or active state */}
      {!activated && (
        <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: btnAppear }}>
          <div style={{ transform: `scale(${1 + pulseIntensity * 0.06})` }}>
            <ActivateButton active={false} pulseIntensity={pulseIntensity} style={{ fontSize: 18, padding: '16px 40px' }} />
          </div>
        </AbsoluteFill>
      )}

      {/* Activation flash */}
      {activated && !armyAppear && (
        <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ActivateButton active={true} style={{ fontSize: 18, padding: '16px 40px', transform: `scale(${buttonScale})` }} />
        </AbsoluteFill>
      )}

      {/* AI Dispatcher Army */}
      {armyAppear && (
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 32, opacity: armyOpacity }}>
          {/* Banner */}
          <div style={{
            background: `linear-gradient(135deg, ${COLORS.aiCyan}22, ${COLORS.aiCyan}11)`,
            border: `1px solid ${COLORS.aiCyan}`,
            borderRadius: 10, padding: '12px 32px', textAlign: 'center',
            boxShadow: `0 0 30px ${COLORS.aiCyan}33`,
          }}>
            <div style={{ fontSize: 28, fontWeight: 900, color: COLORS.aiCyan, letterSpacing: -0.5 }}>
              AI Dispatcher Army Activated
            </div>
            <div style={{ fontSize: 14, color: COLORS.textMuted, marginTop: 4 }}>
              Elastic AI triage layer working alongside human dispatchers
            </div>
          </div>

          {/* Composition: Humans + AI */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            {/* Human row - stays visible */}
            <div style={{ display: 'flex', gap: 8 }}>
              {Array.from({ length: HUMAN_DISPATCHER_COUNT }, (_, i) => (
                <DispatcherIcon key={i} size={52} />
              ))}
            </div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, fontWeight: 600, letterSpacing: 1 }}>
              HUMAN DISPATCHERS — STILL IN COMMAND
            </div>

            {/* AI grid - appears dynamically */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 8,
              width: '100%', maxWidth: 700,
            }}>
              {Array.from({ length: Math.min(aiCount, AI_DISPATCHER_COUNT) }, (_, i) => {
                const delay = i * 0.08;
                const appear = Math.max(0, Math.min(1, (frame - 3 * fps - delay * fps) * 3 / fps));
                const glowI = pulse(frame, 0.06, 0.4, 1.0);
                return (
                  <AIDispatcherIcon key={i} size={40} opacity={appear} glowIntensity={glowI} />
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: COLORS.aiCyan, fontWeight: 700, letterSpacing: 1, opacity: armyOpacity }}>
              AI TRIAGE LAYER — ELASTIC CAPACITY
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
