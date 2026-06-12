import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';
import { TranscriptPanel } from '../components/TranscriptPanel';
import { IncidentCard } from '../components/IncidentCard';
import { fadeIn, pulse, countUp } from '../utils';

// 1:12-1:32 — 20 seconds
// 0-4s: transcript appears
// 4-8s: fields highlight
// 8-13s: fields flow to incident card
// 13-17s: real map shown with pin
// 17-20s: count increases 1→3→7

const TRANSCRIPT_LINES = [
  { speaker: 'Caller' as const, text: "There's smoke coming from the second floor." },
  { speaker: 'AI' as const, text: 'Are you safe right now?' },
  { speaker: 'Caller' as const, text: "I'm outside. The address is 14 King Street.", highlights: ['14 King Street'] },
  { speaker: 'AI' as const, text: 'Do you see anyone injured or trapped?' },
  { speaker: 'Caller' as const, text: 'I saw three people coughing near the entrance.', highlights: ['three people'] },
  { speaker: 'AI' as const, text: 'Any hazards inside?' },
  { speaker: 'Caller' as const, text: 'Smoke everywhere and the back exit is blocked.', highlights: ['smoke', 'blocked'] },
];

const EXTRACTION_TAGS = [
  { label: 'Location', color: COLORS.aiCyan },
  { label: 'Incident Type', color: COLORS.high },
  { label: 'Severity', color: COLORS.critical },
  { label: 'Injuries', color: COLORS.high },
  { label: 'Hazards', color: COLORS.medium },
  { label: 'Confidence', color: COLORS.success },
];

export const Scene06ExtractionMap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const transcriptOpacity = fadeIn(frame, 0, 20);
  const transcriptLines = Math.min(7, Math.floor(frame / (fps * 0.55)));
  const extractionOpacity = fadeIn(frame, 4 * fps, 20);
  const cardOpacity = fadeIn(frame, 8 * fps, 25);
  const mapOpacity = fadeIn(frame, 11 * fps, 25);
  const pinOverlayOpacity = fadeIn(frame, 13 * fps, 20);
  const pulseVal = pulse(frame, 0.06, 0.7, 1.0);

  const reportCount = frame < 17 * fps ? 1 : frame < 18.5 * fps ? 3 : 7;
  const tagProgress = Math.max(0, Math.min(1, (frame - 8 * fps) / (3 * fps)));
  const visibleTags = Math.round(tagProgress * EXTRACTION_TAGS.length);

  const highlights = ['location', 'type', 'injuries', 'hazards'];
  const currentHighlight = highlights[Math.floor(((frame - 4 * fps) / fps) % highlights.length)] || '';

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      <div style={{ display: 'flex', height: '100%', padding: '50px 50px', gap: 28, alignItems: 'stretch' }}>

        {/* Left: Transcript */}
        <div style={{ width: 310, opacity: transcriptOpacity, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 }}>
            Call Transcript
          </div>
          <TranscriptPanel lines={TRANSCRIPT_LINES} visibleCount={transcriptLines} style={{ flex: 1 }} />
        </div>

        {/* Middle: Extraction processor */}
        <div style={{
          width: 200, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 14, opacity: extractionOpacity,
        }}>
          <div style={{
            background: `${COLORS.aiCyan}11`, border: `1px solid ${COLORS.aiCyan}`,
            borderRadius: 12, padding: '14px 18px', textAlign: 'center',
            boxShadow: `0 0 20px ${COLORS.aiCyan}22`,
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.aiCyan, marginBottom: 4 }}>AI Extraction</div>
            <div style={{ fontSize: 10, color: COLORS.textMuted }}>SpikeAlert Backend</div>
          </div>
          <svg width={20} height={36} viewBox="0 0 20 36">
            <line x1={10} y1={0} x2={10} y2={26} stroke={COLORS.aiCyan} strokeWidth={2} strokeDasharray="4 3"
              strokeDashoffset={-(frame * 2) % 7} />
            <path d="M4 22 L10 32 L16 22" stroke={COLORS.aiCyan} strokeWidth={2} fill="none" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: '100%' }}>
            {EXTRACTION_TAGS.slice(0, visibleTags).map((tag, i) => (
              <div key={i} style={{
                background: `${tag.color}22`, border: `1px solid ${tag.color}`,
                borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 600, color: tag.color,
                textAlign: 'center',
              }}>
                {tag.label}
              </div>
            ))}
          </div>
          {visibleTags >= 4 && (
            <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.success, textAlign: 'center' }}>
              Structured Incident Created
            </div>
          )}
        </div>

        {/* Right: Incident card + REAL MAP */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Incident card */}
          <div style={{ opacity: cardOpacity }}>
            <IncidentCard
              location="14 King St" type="Fire" severity="critical"
              injuries="3 reported" hazards="smoke, blocked exit" confidence="High"
              reports={reportCount} highlightField={currentHighlight}
            />
          </div>

          {/* Real map from the dashboard */}
          <div style={{ flex: 1, position: 'relative', borderRadius: 12, overflow: 'hidden', opacity: mapOpacity }}>
            <Img
              src={staticFile('assets/map-split-detail.png')}
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'left center' }}
            />
            {/* Dark overlay for readability */}
            <div style={{
              position: 'absolute', inset: 0,
              background: 'linear-gradient(to right, rgba(7,17,31,0.0) 0%, rgba(7,17,31,0.2) 100%)',
            }} />

            {/* Animated highlight ring on the map where the big cluster is */}
            <div style={{
              position: 'absolute',
              left: '42%', top: '52%',
              transform: 'translate(-50%, -50%)',
              opacity: pinOverlayOpacity,
            }}>
              {/* Pulsing ring to highlight the real cluster on the map */}
              <div style={{
                width: 60 * (1 + 0.15 * pulseVal), height: 60 * (1 + 0.15 * pulseVal),
                borderRadius: '50%', border: `3px solid ${COLORS.critical}`,
                boxShadow: `0 0 20px ${COLORS.critical}88`,
                transform: 'translate(-50%, -50%)',
              }} />
            </div>

            {/* Report count badge */}
            <div style={{
              position: 'absolute', bottom: 12, left: 12,
              display: 'flex', gap: 8, opacity: pinOverlayOpacity,
            }}>
              {[
                { label: '1 report', active: reportCount >= 1 },
                { label: '3 reports', active: reportCount >= 3 },
                { label: '7 reports', active: reportCount >= 7 },
              ].map((item, i) => (
                <div key={i} style={{
                  background: item.active ? `${COLORS.critical}EE` : 'rgba(16,28,45,0.85)',
                  border: `1px solid ${item.active ? COLORS.critical : COLORS.border}`,
                  borderRadius: 6, padding: '4px 10px',
                  fontSize: 11, fontWeight: 700,
                  color: item.active ? 'white' : COLORS.textMuted,
                }}>
                  {item.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
