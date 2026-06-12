import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';
import { fadeIn, pulse } from '../utils';

export const Scene03OperationalUncertainty: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const mapOpacity = fadeIn(frame, 0, 20);
  const overlayOpacity = fadeIn(frame, 1 * fps, 20);
  const cardsOpacity = fadeIn(frame, 3 * fps, 20);
  const labelOpacity = fadeIn(frame, 5 * fps, 20);

  const flickerPhase = Math.sin(frame * 0.15) * 0.5 + Math.sin(frame * 0.37) * 0.3;

  // Uncertain pin positions (relative to 1920x1080 - approximate real map positions)
  const uncertainPins = [
    { x: 0.30, y: 0.35, label: 'Unknown location' },
    { x: 0.55, y: 0.28, label: 'Unknown severity' },
    { x: 0.65, y: 0.52, label: 'Unknown priority' },
    { x: 0.22, y: 0.60, label: '' },
    { x: 0.72, y: 0.44, label: '' },
  ];

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Real map as base — full screen */}
      <AbsoluteFill style={{ opacity: mapOpacity }}>
        <Img
          src={staticFile('assets/map-clean.png')}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        {/* Dark overlay to push down brightness and remove sidebar legibility */}
        <div style={{
          position: 'absolute', inset: 0,
          background: `rgba(7,17,31,0.55)`,
        }} />
        {/* Fog-of-war vignette */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse at 50% 50%, transparent 25%, rgba(7,17,31,0.4) 60%, rgba(7,17,31,0.85) 100%)',
        }} />
      </AbsoluteFill>

      {/* Uncertain question-mark overlays on real map positions */}
      <AbsoluteFill style={{ opacity: overlayOpacity }}>
        {uncertainPins.map((pin, i) => {
          const flicker = 0.5 + 0.4 * Math.abs(Math.sin(frame * (0.08 + i * 0.05) + i * 1.7));
          return (
            <div key={i} style={{
              position: 'absolute',
              left: `${pin.x * 100}%`,
              top: `${pin.y * 100}%`,
              transform: 'translate(-50%, -100%)',
              opacity: flicker,
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                {/* Blurry uncertain pin */}
                <svg width={32} height={44} viewBox="0 0 32 44" style={{ filter: 'blur(1.5px)' }}>
                  <path d="M16 2C8.268 2 2 8.268 2 16c0 10 14 28 14 28S30 26 30 16C30 8.268 23.732 2 16 2z"
                    fill={`${COLORS.critical}77`} stroke={`${COLORS.critical}AA`} strokeWidth="1.5" />
                  <text x="16" y="20" textAnchor="middle" fill="white" fontSize="13" fontWeight="900">?</text>
                </svg>
                {pin.label && (
                  <div style={{
                    background: `rgba(16,28,45,0.9)`, border: `1px dashed ${COLORS.critical}66`,
                    borderRadius: 5, padding: '3px 10px', fontSize: 11, fontWeight: 600,
                    color: COLORS.textMuted, whiteSpace: 'nowrap',
                    filter: 'blur(0.5px)',
                  }}>
                    {pin.label}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </AbsoluteFill>

      {/* Top headline */}
      <div style={{
        position: 'absolute', top: 80, left: 0, right: 0, textAlign: 'center',
        opacity: overlayOpacity,
      }}>
        <div style={{
          display: 'inline-block',
          background: 'rgba(7,17,31,0.85)', border: `1px solid ${COLORS.border}`,
          borderRadius: 10, padding: '12px 32px',
        }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: COLORS.text }}>
            Real-time intelligence?
          </div>
          <div style={{ fontSize: 15, color: COLORS.textMuted, marginTop: 6 }}>
            Not enough calls answered → not enough intelligence
          </div>
        </div>
      </div>

      {/* Bottom: missing data cards */}
      <div style={{
        position: 'absolute', bottom: 60, left: 0, right: 0,
        display: 'flex', justifyContent: 'center', gap: 20,
        opacity: cardsOpacity,
      }}>
        {[
          { label: 'Unknown location', icon: '📍' },
          { label: 'Unknown severity', icon: '⚠️' },
          { label: 'Unknown priority', icon: '❓' },
        ].map((item, i) => (
          <div key={i} style={{
            background: 'rgba(16,28,45,0.9)', border: `1px solid ${COLORS.border}`,
            borderRadius: 10, padding: '12px 24px', fontSize: 14, fontWeight: 600,
            color: COLORS.textMuted, display: 'flex', alignItems: 'center', gap: 10,
            backdropFilter: 'blur(4px)',
          }}>
            <span style={{ fontSize: 18 }}>{item.icon}</span>
            {item.label}
          </div>
        ))}
      </div>

      {/* Stopped response unit */}
      <div style={{
        position: 'absolute', left: '50%', top: '58%', transform: 'translate(-50%, -50%)',
        opacity: overlayOpacity * (0.6 + 0.4 * Math.abs(Math.sin(frame * 0.09))),
      }}>
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{
            background: 'rgba(7,17,31,0.85)', border: `1px solid ${COLORS.medium}`,
            borderRadius: 6, padding: '3px 10px', fontSize: 13, fontWeight: 700,
            color: COLORS.medium, marginBottom: 6, whiteSpace: 'nowrap',
          }}>
            Where to go?
          </div>
          <div style={{ fontSize: 28 }}>🚔</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
