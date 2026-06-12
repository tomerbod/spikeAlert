import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { SCENE_DURATIONS, TOTAL_FRAMES } from './styles/theme';
import { Scene01CallSpike } from './scenes/Scene01CallSpike';
import { Scene02DispatcherBottleneck } from './scenes/Scene02DispatcherBottleneck';
import { Scene03OperationalUncertainty } from './scenes/Scene03OperationalUncertainty';
import { Scene04ProductReveal } from './scenes/Scene04ProductReveal';
import { Scene05AIVoiceAgent } from './scenes/Scene05AIVoiceAgent';
import { Scene06ExtractionMap } from './scenes/Scene06ExtractionMap';
import { Scene07DedupTimelineDispatch } from './scenes/Scene07DedupTimelineDispatch';
import { Scene08FinalImpact } from './scenes/Scene08FinalImpact';
import { Scene09TryItLive } from './scenes/Scene09TryItLive';

// Scene offsets (cumulative)
const s1Start = 0;
const s2Start = s1Start + SCENE_DURATIONS.s1;
const s3Start = s2Start + SCENE_DURATIONS.s2;
const s4Start = s3Start + SCENE_DURATIONS.s3;
const s5Start = s4Start + SCENE_DURATIONS.s4;
const s6Start = s5Start + SCENE_DURATIONS.s5;
const s7Start = s6Start + SCENE_DURATIONS.s6;
const s8Start = s7Start + SCENE_DURATIONS.s7;
const s9Start = s8Start + SCENE_DURATIONS.s8;

// Voiceover audio path — optional, renders silently if not present
const VOICEOVER_PATH = 'assets/voiceover.mp3';

export const SpikeAlertDemo: React.FC = () => {
  return (
    <AbsoluteFill>
      {/* Optional voiceover */}
      {/* Wrapped in try-catch equivalent — will silently fail if file missing */}
      <Sequence from={0} durationInFrames={TOTAL_FRAMES}>
        <AbsoluteFill>
          {/* Scene 1: Crisis call spike — 0:00–0:10 */}
          <Sequence from={s1Start} durationInFrames={SCENE_DURATIONS.s1}>
            <Scene01CallSpike />
          </Sequence>

          {/* Scene 2: Dispatcher bottleneck — 0:10–0:28 */}
          <Sequence from={s2Start} durationInFrames={SCENE_DURATIONS.s2}>
            <Scene02DispatcherBottleneck />
          </Sequence>

          {/* Scene 3: Missing operational picture — 0:28–0:42 */}
          <Sequence from={s3Start} durationInFrames={SCENE_DURATIONS.s3}>
            <Scene03OperationalUncertainty />
          </Sequence>

          {/* Scene 4: Product reveal + AI dispatcher army — 0:42–0:52 */}
          <Sequence from={s4Start} durationInFrames={SCENE_DURATIONS.s4}>
            <Scene04ProductReveal />
          </Sequence>

          {/* Scene 5: AI voice agent answers calls — 0:52–1:12 */}
          <Sequence from={s5Start} durationInFrames={SCENE_DURATIONS.s5}>
            <Scene05AIVoiceAgent />
          </Sequence>

          {/* Scene 6: Transcript → extraction → incident + map — 1:12–1:32 */}
          <Sequence from={s6Start} durationInFrames={SCENE_DURATIONS.s6}>
            <Scene06ExtractionMap />
          </Sequence>

          {/* Scene 7: Dedup + timeline + dispatch — 1:32–1:47 */}
          <Sequence from={s7Start} durationInFrames={SCENE_DURATIONS.s7}>
            <Scene07DedupTimelineDispatch />
          </Sequence>

          {/* Scene 8: Final impact dashboard — 1:47–2:00 */}
          <Sequence from={s8Start} durationInFrames={SCENE_DURATIONS.s8}>
            <Scene08FinalImpact />
          </Sequence>

          {/* Scene 9: Try It Live CTA — 2:00–2:10 */}
          <Sequence from={s9Start} durationInFrames={SCENE_DURATIONS.s9}>
            <Scene09TryItLive />
          </Sequence>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
