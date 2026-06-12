import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';
import { DashboardSummary } from '../components/DashboardSummary';
import { LogoLockup } from '../components/LogoLockup';
import { fadeIn, countUp, pulse } from '../utils';

// 1:47-2:00 = 13 seconds
// 0-5s: full real dashboard map appears
// 5-9s: metrics count up
// 9-12s: slogan appears
// 12-13s: logo hold

const METRICS = [
  { label: 'Calls Answered', value: 126, color: COLORS.aiCyan },
  { label: 'Incidents Detected', value: 14, color: COLORS.high },
  { label: 'Duplicates Merged', value: 38, color: COLORS.medium },
  { label: 'Critical Alerts', value: 3, color: COLORS.critical },
];

export const Scene08FinalImpact: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const mapOpacity = fadeIn(frame, 0, 30);
  const metricsStart = 5 * fps;
  const metricsOpacity = fadeIn(frame, metricsStart, 20);
  const sloganOpacity = fadeIn(frame, 9 * fps, 25);
  const logoOpacity = fadeIn(frame, 11 * fps, 20);
  const pulseVal = pulse(frame, 0.05, 0.7, 1.0);

  const animatedMetrics = METRICS.map(m => ({
    ...m,
    value: countUp(frame, metricsStart, 3 * fps, 0, m.value),
  }));

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* Full-screen real map — the actual dashboard in map view with incidents */}
      <AbsoluteFill style={{ opacity: mapOpacity }}>
        <Img
          src={staticFile('assets/map-cluster-panel.png')}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        {/* Overlay gradient to let content breathe */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to bottom, rgba(7,17,31,0.6) 0%, rgba(7,17,31,0.2) 40%, rgba(7,17,31,0.2) 70%, rgba(7,17,31,0.7) 100%)',
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to right, rgba(7,17,31,0.0) 0%, rgba(7,17,31,0.0) 60%, rgba(7,17,31,0.9) 78%, rgba(7,17,31,0.95) 100%)',
        }} />
      </AbsoluteFill>

      {/* Top bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0,
        background: 'rgba(7,17,31,0.85)', borderBottom: `1px solid ${COLORS.border}`,
        padding: '12px 32px', display: 'flex', alignItems: 'center', gap: 16,
        opacity: mapOpacity,
      }}>
        <LogoLockup size="small" showSubtitle={false} />
        <div style={{
          marginLeft: 16, background: `${COLORS.critical}22`, border: `1px solid ${COLORS.critical}`,
          borderRadius: 20, padding: '4px 14px', fontSize: 11, fontWeight: 700, color: COLORS.critical,
        }}>
          ● ACTIVE — Mass Casualty Event
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 24 }}>
          <span style={{ fontSize: 13, color: COLORS.textMuted }}>
            <span style={{ color: COLORS.critical, fontWeight: 800, fontSize: 18 }}>17</span> Critical
          </span>
          <span style={{ fontSize: 13, color: COLORS.textMuted }}>
            <span style={{ color: COLORS.high, fontWeight: 800, fontSize: 18 }}>29</span> High
          </span>
          <span style={{ fontSize: 13, color: COLORS.textMuted }}>
            <span style={{ color: COLORS.aiCyan, fontWeight: 800, fontSize: 18 }}>77</span> Total
          </span>
        </div>
      </div>

      {/* Right panel: metrics */}
      <div style={{
        position: 'absolute', top: 80, right: 0, bottom: 0, width: 380,
        background: 'rgba(7,17,31,0.92)', borderLeft: `1px solid ${COLORS.border}`,
        padding: '24px 24px', display: 'flex', flexDirection: 'column', gap: 24,
        opacity: metricsOpacity,
      }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase' }}>
          Session Summary
        </div>
        <DashboardSummary metrics={animatedMetrics} />

        {/* Real incident detail thumbnail */}
        <div style={{
          flex: 1, borderRadius: 10, overflow: 'hidden',
          border: `1px solid ${COLORS.border}`, position: 'relative',
          minHeight: 0,
        }}>
          <Img
            src={staticFile('assets/map-incident-full-detail.png')}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right top' }}
          />
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(to bottom, transparent 40%, rgba(7,17,31,0.75) 100%)',
          }} />
          <div style={{
            position: 'absolute', bottom: 10, left: 10, right: 10,
            fontSize: 11, color: COLORS.textMuted, fontWeight: 600,
          }}>
            Incident detail panel — real-time extraction
          </div>
        </div>
      </div>

      {/* Pulsing highlight on a cluster in the map */}
      <div style={{
        position: 'absolute',
        left: '40%', top: '52%',
        opacity: (0.6 + 0.4 * pulseVal) * mapOpacity,
      }}>
        <div style={{
          width: 52 * (1 + 0.15 * pulseVal), height: 52 * (1 + 0.15 * pulseVal),
          borderRadius: '50%', border: `3px solid ${COLORS.critical}`,
          boxShadow: `0 0 24px ${COLORS.critical}77`,
          transform: 'translate(-50%, -50%)',
        }} />
      </div>

      {/* Bottom slogan */}
      <div style={{
        position: 'absolute', bottom: 40, left: 32, right: 400,
        opacity: sloganOpacity,
      }}>
        <div style={{
          fontSize: 16, color: COLORS.textMuted, fontWeight: 500, marginBottom: 12,
          lineHeight: 1.5,
        }}>
          SpikeAlert turns overloaded phone lines into real-time situational awareness.
        </div>
      </div>

      {/* Final logo lockup */}
      {logoOpacity > 0.1 && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 60,
          paddingRight: 380,
          opacity: logoOpacity,
          background: logoOpacity > 0.5 ? `rgba(7,17,31,${(logoOpacity - 0.5) * 0.6})` : 'transparent',
        }}>
          <LogoLockup size="large" showSubtitle />
          <div style={{
            marginTop: 24, fontSize: 20, color: COLORS.text, fontWeight: 600,
            fontStyle: 'italic', textAlign: 'center', maxWidth: 560,
            lineHeight: 1.5,
          }}>
            "When hundreds call and only ten can answer —<br />SpikeAlert picks up."
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
