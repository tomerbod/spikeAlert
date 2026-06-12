import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, Video, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';
import { IncidentCard } from '../components/IncidentCard';
import { Timeline } from '../components/Timeline';
import { fadeIn, springIn, pulse } from '../utils';

// 1:32-1:47 = 15 seconds
// 0-4s: duplicate report cards fly in
// 4-7s: they merge into one card
// 7-11s: REAL MAP VIDEO plays showing cluster click + split panel
// 11-15s: timeline + dispatch unit label

const DUPLICATE_CARDS = [
  { delay: 0.0, tx: -340, ty: -55, label: 'Report A — 14 King St' },
  { delay: 0.7, tx: -340, ty: 55, label: 'Report B — King St area' },
  { delay: 1.4, tx: 340, ty: -55, label: 'Report C — King/Jaffa junction' },
];

const TIMELINE_ITEMS = [
  { time: '00:17', label: 'First report', color: COLORS.high },
  { time: '00:18', label: '5 matching calls', color: COLORS.high },
  { time: '00:19', label: '11 total reports', color: COLORS.critical },
  { time: '00:20', label: 'Severity raised to Critical', color: COLORS.critical },
];

export const Scene07DedupTimelineDispatch: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const mergePhase = Math.max(0, Math.min(1, (frame - 4 * fps) / (3 * fps)));
  const mapVideoOpacity = fadeIn(frame, 7 * fps, 20);
  const timelineOpacity = fadeIn(frame, 11 * fps, 20);
  const dispatchOpacity = fadeIn(frame, 13 * fps, 20);

  const pulseVal = pulse(frame, 0.06, 0.7, 1.0);
  const reports = mergePhase > 0.8 ? 7 : 1;
  const timelineVisibleCount = Math.min(4, Math.max(0, Math.round((frame - 11 * fps) / fps)));

  // When map video is playing (frame 7*fps to 15*fps)
  const mapVideoFrame = frame - 7 * fps;

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ── Phase 1 (0-7s): Dedup animation ── */}
      {frame < 7 * fps + 15 && (
        <AbsoluteFill style={{ opacity: frame < 7 * fps ? 1 : fadeIn(7 * fps + 15 - frame, 0, 15) }}>
          <div style={{ display: 'flex', height: '100%', padding: '50px 60px', gap: 28, alignItems: 'stretch' }}>

            {/* Duplicate cards converging */}
            <div style={{ flex: 1.2, position: 'relative', display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ position: 'relative', height: 300 }}>
                {DUPLICATE_CARDS.map((card, i) => {
                  const delay = card.delay * fps;
                  const appear = Math.max(0, Math.min(1, (frame - delay) * 3 / fps));
                  const merge = mergePhase;
                  const tx = card.tx * (1 - merge);
                  const ty = card.ty * (1 - merge);
                  const cardOpacity = Math.min(appear, mergePhase > 0.6 ? Math.max(0, 1 - (mergePhase - 0.6) / 0.4) : 1);
                  return (
                    <div key={i} style={{
                      position: 'absolute', top: '50%', left: '50%',
                      transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                      opacity: cardOpacity, width: 280,
                    }}>
                      <div style={{
                        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
                        borderLeft: `3px solid ${COLORS.high}`, borderRadius: 8, padding: '10px 14px',
                      }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.high }}>Report {String.fromCharCode(65 + i)}</div>
                        <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>
                          {card.label} — Fire — High
                        </div>
                      </div>
                    </div>
                  );
                })}
                {mergePhase > 0.5 && (
                  <div style={{
                    position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                    width: 310, opacity: (mergePhase - 0.5) * 2,
                  }}>
                    <IncidentCard
                      location="14 King St" type="Fire" severity="critical"
                      injuries="3 reported" hazards="smoke, blocked exit" confidence="High"
                      reports={reports}
                    />
                  </div>
                )}
              </div>

              {/* Dedup badge */}
              {mergePhase > 0.7 && (
                <div style={{
                  background: `${COLORS.success}22`, border: `1px solid ${COLORS.success}`,
                  borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 700, color: COLORS.success,
                  opacity: (mergePhase - 0.7) * 3, display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span>✓</span> Merged reports: 7 callers — Severity increased: High → Critical
                </div>
              )}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ── Phase 2 (7-15s): REAL MAP split view ── */}
      {frame >= 7 * fps && (
        <AbsoluteFill style={{ opacity: mapVideoOpacity }}>
          {/* Real map interaction video */}
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <Video
              src={staticFile('assets/map-interaction.webm')}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              startFrom={0}
              volume={0}
            />
            {/* Subtle overlay to keep brand colors */}
            <div style={{
              position: 'absolute', inset: 0,
              background: 'rgba(7,17,31,0.15)',
            }} />

            {/* Callout label: explain what we see */}
            <div style={{
              position: 'absolute', top: 24, left: 24,
              background: 'rgba(7,17,31,0.88)', border: `1px solid ${COLORS.border}`,
              borderRadius: 10, padding: '10px 20px',
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text }}>
                Cluster click → incident split view
              </div>
              <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>
                SpikeAlert deduplicates overlapping reports in real time
              </div>
            </div>

            {/* Highlight ring where cluster was clicked */}
            <div style={{
              position: 'absolute',
              left: '40%', top: '53%',
              opacity: 0.7 + 0.3 * pulseVal,
            }}>
              <div style={{
                width: 56 * (1 + 0.12 * pulseVal),
                height: 56 * (1 + 0.12 * pulseVal),
                borderRadius: '50%',
                border: `2.5px solid ${COLORS.critical}`,
                boxShadow: `0 0 16px ${COLORS.critical}66`,
                transform: 'translate(-50%, -50%)',
              }} />
            </div>

            {/* Timeline overlay (right side, on top of video) */}
            <div style={{
              position: 'absolute', right: 24, bottom: 80, width: 280,
              opacity: timelineOpacity,
            }}>
              <Timeline items={TIMELINE_ITEMS} visibleCount={timelineVisibleCount} />
            </div>

            {/* Dispatch label bottom */}
            {dispatchOpacity > 0 && (
              <div style={{
                position: 'absolute', bottom: 24, left: 24,
                background: `${COLORS.responseUnit}22`, border: `1px solid ${COLORS.responseUnit}`,
                borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 700, color: COLORS.responseUnit,
                opacity: dispatchOpacity,
              }}>
                🚔 Dispatch nearest unit → 14 King St
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
