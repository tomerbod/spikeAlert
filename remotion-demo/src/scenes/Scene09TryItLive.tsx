import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS } from '../styles/theme';
import { fadeIn, pulse } from '../utils';

const PHONE = '+972 76-567-5913';
const URL = 'spike-alert.vercel.app';

export const Scene09TryItLive: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bgOpacity    = fadeIn(frame, 0, 12);
  const tagOpacity   = fadeIn(frame, 5, 10);
  const headOpacity  = fadeIn(frame, 12, 12);
  const subOpacity   = fadeIn(frame, 22, 12);
  const phoneOpacity = fadeIn(frame, 34, 12);
  const urlOpacity   = fadeIn(frame, 46, 12);
  const hintOpacity  = fadeIn(frame, 58, 12);
  const pulseVal    = pulse(frame, 0.06, 0.75, 1.0);

  return (
    <AbsoluteFill style={{
      background: COLORS.bg,
      fontFamily: "'Inter', system-ui, sans-serif",
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}>

      {/* Radial glow behind content */}
      <div style={{
        position: 'absolute',
        width: 900, height: 900,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${COLORS.critical}18 0%, transparent 70%)`,
        opacity: bgOpacity,
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
      }} />

      {/* Pulsing outer ring */}
      <div style={{
        position: 'absolute',
        width: 560 * (1 + 0.04 * pulseVal),
        height: 560 * (1 + 0.04 * pulseVal),
        borderRadius: '50%',
        border: `2px solid ${COLORS.critical}`,
        opacity: 0.15 * bgOpacity,
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
      }} />

      {/* Card */}
      <div style={{
        position: 'relative',
        background: COLORS.surface,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 24,
        padding: '64px 80px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0,
        width: 860,
        boxShadow: `0 0 80px ${COLORS.critical}22`,
        opacity: bgOpacity,
      }}>

        {/* Tag */}
        <div style={{
          background: `${COLORS.critical}22`,
          border: `1px solid ${COLORS.critical}55`,
          borderRadius: 20,
          padding: '6px 18px',
          fontSize: 13,
          fontWeight: 700,
          color: COLORS.critical,
          letterSpacing: 1.5,
          textTransform: 'uppercase',
          marginBottom: 28,
          opacity: tagOpacity,
        }}>
          ● Live Demo — Try It Now
        </div>

        {/* Headline */}
        <div style={{
          fontSize: 52,
          fontWeight: 900,
          color: COLORS.text,
          letterSpacing: -1.5,
          textAlign: 'center',
          lineHeight: 1.1,
          marginBottom: 16,
          opacity: headOpacity,
        }}>
          Call in. See it happen.
        </div>

        {/* Sub */}
        <div style={{
          fontSize: 20,
          color: COLORS.textMuted,
          textAlign: 'center',
          lineHeight: 1.6,
          maxWidth: 580,
          marginBottom: 52,
          opacity: subOpacity,
          fontWeight: 400,
        }}>
          Report any emergency. SpikeAlert's AI answers,
          extracts the incident, and pins it live on the map.
        </div>

        {/* Divider */}
        <div style={{
          width: '100%',
          height: 1,
          background: COLORS.border,
          marginBottom: 44,
          opacity: phoneOpacity,
        }} />

        {/* Phone number */}
        <div style={{ opacity: phoneOpacity, textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            fontSize: 13, fontWeight: 700, color: COLORS.textMuted,
            letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10,
          }}>
            📞 Call the agent
          </div>
          <div style={{
            fontSize: 58,
            fontWeight: 900,
            color: COLORS.aiCyan,
            letterSpacing: 2,
            fontVariantNumeric: 'tabular-nums',
            textShadow: `0 0 40px ${COLORS.aiCyan}55`,
          }}>
            {PHONE}
          </div>
          <div style={{
            fontSize: 14, color: COLORS.textMuted, marginTop: 6, fontWeight: 500,
          }}>
            Hebrew &amp; English supported
          </div>
        </div>

        {/* URL */}
        <div style={{ opacity: urlOpacity, textAlign: 'center', marginBottom: 0 }}>
          <div style={{
            fontSize: 13, fontWeight: 700, color: COLORS.textMuted,
            letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10,
          }}>
            🗺 Watch it live
          </div>
          <div style={{
            fontSize: 32,
            fontWeight: 800,
            color: COLORS.text,
            letterSpacing: -0.5,
            background: `${COLORS.humanBlue}18`,
            border: `1px solid ${COLORS.humanBlue}44`,
            borderRadius: 10,
            padding: '10px 28px',
            display: 'inline-block',
          }}>
            {URL}
          </div>
        </div>

      </div>

      {/* Bottom hint */}
      <div style={{
        position: 'absolute',
        bottom: 40,
        fontSize: 14,
        color: COLORS.textMuted,
        opacity: hintOpacity * 0.6,
        letterSpacing: 0.5,
        fontWeight: 500,
      }}>
        Your call will appear on the dashboard within seconds
      </div>

    </AbsoluteFill>
  );
};
