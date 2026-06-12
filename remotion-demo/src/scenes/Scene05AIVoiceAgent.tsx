import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS } from '../styles/theme';
import { AIDispatcherIcon } from '../components/AIDispatcherIcon';
import { CallBubble } from '../components/CallBubble';
import { fadeIn, springIn, pulse } from '../utils';

const TRANSCRIPT_LINES = [
  { speaker: 'AI', text: 'SpikeAlert Crisis Line. Are you safe right now?', t: 2 },
  { speaker: 'Caller', text: "I'm outside. There's smoke from the second floor.", t: 3.5 },
  { speaker: 'AI', text: 'Where exactly are you?', t: 5 },
  { speaker: 'Caller', text: 'The address is 14 King Street.', t: 6.5 },
  { speaker: 'AI', text: 'Do you see anyone injured or trapped?', t: 8 },
  { speaker: 'Caller', text: 'I saw three people coughing near the entrance.', t: 9.5 },
  { speaker: 'AI', text: 'Any blocked exits or hazards inside?', t: 11 },
  { speaker: 'Caller', text: 'The back exit is blocked. The fire is spreading.', t: 12.5 },
];

const QUESTIONS = [
  { text: 'Are you safe?', t: 1 },
  { text: 'Where are you exactly?', t: 3 },
  { text: 'What do you see?', t: 5 },
  { text: 'Any injuries?', t: 7 },
  { text: 'Any immediate hazards?', t: 9 },
];

export const Scene05AIVoiceAgent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const callCardOpacity = fadeIn(frame, 0, 20);
  const callCardScale = 0.9 + 0.1 * Math.min(1, frame / 15);

  const aiConnects = frame > 1.5 * fps;
  const aiOpacity = fadeIn(frame, 1.5 * fps, 20);

  const waveIntensity = pulse(frame, 0.05, 0.3, 1.0);

  const statOpacity = fadeIn(frame, 3 * fps, 20);

  // How many transcript lines visible
  const visibleTranscript = TRANSCRIPT_LINES.filter(l => l.t * fps < frame).length;
  const visibleQuestions = QUESTIONS.filter(q => q.t * fps < frame);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Left column: Incoming call + AI agent */}
      <div style={{
        position: 'absolute', left: 100, top: '50%', transform: 'translateY(-50%)',
        width: 380, display: 'flex', flexDirection: 'column', gap: 24,
      }}>
        {/* Incoming call card */}
        <div style={{
          background: COLORS.surface, border: `1px solid ${COLORS.border}`,
          borderRadius: 16, padding: '20px 24px',
          opacity: callCardOpacity, transform: `scale(${callCardScale})`,
          boxShadow: `0 0 20px ${COLORS.critical}22`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%',
              background: `${COLORS.critical}22`, border: `1.5px solid ${COLORS.critical}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
            }}>📞</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text }}>Incoming call</div>
              <div style={{ fontSize: 11, color: COLORS.textMuted }}>SpikeAlert Crisis Line</div>
            </div>
            <div style={{
              marginLeft: 'auto', background: `${COLORS.critical}22`,
              border: `1px solid ${COLORS.critical}`, borderRadius: 6, padding: '4px 10px',
              fontSize: 11, fontWeight: 700, color: COLORS.critical,
            }}>
              LIVE
            </div>
          </div>
        </div>

        {/* AI Agent connecting */}
        {aiConnects && (
          <div style={{
            background: `${COLORS.aiCyan}11`, border: `1px solid ${COLORS.aiCyan}`,
            borderRadius: 16, padding: '20px 24px', opacity: aiOpacity,
            boxShadow: `0 0 24px ${COLORS.aiCyan}33`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <AIDispatcherIcon size={44} glowIntensity={waveIntensity} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.aiCyan }}>SpikeAlert AI</div>
                <div style={{ fontSize: 11, color: COLORS.textMuted }}>Structured Triage</div>
              </div>
            </div>
            {/* Waveform */}
            <svg width={320} height={40} viewBox="0 0 320 40">
              {Array.from({ length: 32 }, (_, i) => {
                const h = 8 + 20 * Math.abs(Math.sin((i + frame * 0.3) * 0.5));
                return (
                  <rect key={i} x={i * 10} y={(40 - h) / 2} width={6} height={h}
                    fill={COLORS.aiCyan} opacity={0.6 + 0.4 * Math.sin(i * 0.8 + frame * 0.1)} rx={3} />
                );
              })}
            </svg>
          </div>
        )}

        {/* Stats */}
        <div style={{ display: 'flex', gap: 16, opacity: statOpacity }}>
          <div style={{
            flex: 1, background: COLORS.surface, border: `1px solid ${COLORS.border}`,
            borderRadius: 10, padding: '10px 14px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: COLORS.success }}>0s</div>
            <div style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Wait Time</div>
          </div>
          <div style={{
            flex: 1, background: COLORS.surface, border: `1px solid ${COLORS.border}`,
            borderRadius: 10, padding: '10px 14px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: COLORS.aiCyan }}>∞</div>
            <div style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Capacity</div>
          </div>
        </div>
      </div>

      {/* Center: Question flow */}
      <div style={{
        position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
        display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center',
      }}>
        {visibleQuestions.map((q, i) => (
          <div key={i} style={{
            background: `${COLORS.aiCyan}11`, border: `1px solid ${COLORS.aiCyan}44`,
            borderRadius: 8, padding: '8px 20px',
            fontSize: 14, color: COLORS.aiCyan, fontWeight: 600,
            opacity: 0.5 + 0.5 * (i === visibleQuestions.length - 1 ? 1 : 0.6),
            transform: `scale(${i === visibleQuestions.length - 1 ? 1 : 0.95})`,
          }}>
            {q.text}
          </div>
        ))}
        <div style={{
          marginTop: 20, fontSize: 11, color: COLORS.textMuted, fontWeight: 600,
          letterSpacing: 0.5, textTransform: 'uppercase',
          opacity: statOpacity,
        }}>
          Every caller answered immediately
        </div>
      </div>

      {/* Right column: Live transcript */}
      <div style={{
        position: 'absolute', right: 80, top: '50%', transform: 'translateY(-50%)',
        width: 360,
        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 12, padding: '16px',
      }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: COLORS.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 }}>
          Live Transcript
        </div>
        {TRANSCRIPT_LINES.slice(0, visibleTranscript).map((line, i) => (
          <div key={i} style={{ marginBottom: 10 }}>
            <div style={{
              fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5,
              color: line.speaker === 'AI' ? COLORS.aiCyan : COLORS.textMuted,
              marginBottom: 3,
            }}>
              {line.speaker === 'AI' ? 'SpikeAlert AI' : 'Caller'}
            </div>
            <div style={{
              fontSize: 12, color: COLORS.text, lineHeight: 1.5,
              background: line.speaker === 'AI' ? `${COLORS.aiCyan}11` : 'transparent',
              padding: line.speaker === 'AI' ? '4px 8px' : 0,
              borderRadius: 4, borderLeft: line.speaker === 'AI' ? `2px solid ${COLORS.aiCyan}` : 'none',
            }}>
              {line.text}
            </div>
          </div>
        ))}
        {/* Typing indicator */}
        {visibleTranscript < TRANSCRIPT_LINES.length && (
          <div style={{
            display: 'flex', gap: 4, alignItems: 'center', marginTop: 8, padding: '4px 8px',
            background: `${COLORS.aiCyan}11`, borderRadius: 4, borderLeft: `2px solid ${COLORS.aiCyan}`,
          }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{
                width: 5, height: 5, borderRadius: '50%', background: COLORS.aiCyan,
                opacity: 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.15 + i * 1.2)),
              }} />
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
