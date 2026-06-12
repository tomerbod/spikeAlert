import React from 'react';
import { Img, Video, staticFile } from 'remotion';
import { COLORS } from '../styles/theme';

interface Props {
  src: string;
  type?: 'image' | 'video';
  crop?: { x: number; y: number; width: number; height: number };
  scale?: number;
  translateX?: number;
  translateY?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  startFrom?: number;
}

export const RealDashboardFrame: React.FC<Props> = ({
  src, type = 'image',
  crop, scale = 1, translateX = 0, translateY = 0,
  style, children, startFrom = 0,
}) => {
  const containerStyle: React.CSSProperties = {
    position: 'relative', overflow: 'hidden', width: '100%', height: '100%',
    borderRadius: 0, ...style,
  };

  const mediaStyle: React.CSSProperties = {
    position: 'absolute',
    transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
    transformOrigin: 'top left',
    ...(crop ? {
      left: -crop.x * scale,
      top: -crop.y * scale,
      width: crop.width * scale,
      height: crop.height * scale,
    } : {
      left: 0, top: 0, width: '100%', height: '100%',
      objectFit: 'cover',
    }),
  };

  return (
    <div style={containerStyle}>
      {type === 'image' ? (
        <Img src={staticFile(src)} style={mediaStyle} />
      ) : (
        <Video src={staticFile(src)} style={mediaStyle} startFrom={startFrom} />
      )}
      {children}
    </div>
  );
};
