import React from 'react';
import { Composition } from 'remotion';
import { SpikeAlertDemo } from './SpikeAlertDemo';
import { TOTAL_FRAMES, FPS } from './styles/theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SpikeAlertDemo"
        component={SpikeAlertDemo}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
