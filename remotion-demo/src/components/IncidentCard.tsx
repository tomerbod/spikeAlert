import React from 'react';
import { COLORS } from '../styles/theme';

type Severity = 'critical' | 'high' | 'medium';

interface Props {
  location?: string;
  type?: string;
  severity?: Severity;
  injuries?: string;
  hazards?: string;
  confidence?: string;
  reports?: number;
  style?: React.CSSProperties;
  highlightField?: string;
}

const SEV_COLOR: Record<Severity, string> = {
  critical: COLORS.critical,
  high: COLORS.high,
  medium: COLORS.medium,
};

const TYPE_ICON: Record<string, string> = {
  Fire: '🔥', Medical: '🚑', Structural: '🏗️', Flood: '🌊', Other: '⚠️', Shooting: '🔫',
};

export const IncidentCard: React.FC<Props> = ({
  location = '14 King St', type = 'Fire', severity = 'critical',
  injuries = '3 reported', hazards = 'smoke, blocked exit', confidence = 'High',
  reports = 1, style, highlightField,
}) => {
  const color = SEV_COLOR[severity];
  const icon = TYPE_ICON[type] || '⚠️';

  const Row: React.FC<{ label: string; value: string; highlight?: boolean }> = ({ label, value, highlight }) => (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '4px 0', borderBottom: `1px solid ${COLORS.border}`,
      background: highlight ? `${color}22` : 'transparent',
      borderRadius: highlight ? 4 : 0, paddingLeft: highlight ? 4 : 0, paddingRight: highlight ? 4 : 0,
    }}>
      <span style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</span>
      <span style={{ color: highlight ? color : COLORS.text, fontSize: 12, fontWeight: highlight ? 700 : 500 }}>{value}</span>
    </div>
  );

  return (
    <div style={{
      background: COLORS.surface, border: `1px solid ${COLORS.border}`,
      borderLeft: `4px solid ${color}`, borderRadius: 10, padding: '14px 16px',
      fontFamily: "'Inter', system-ui, sans-serif",
      boxShadow: `0 0 20px ${color}22`,
      ...style,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 18 }}>{icon}</span>
        <span style={{
          background: color, color: severity === 'medium' ? '#111' : 'white',
          fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 4,
          letterSpacing: 0.5, textTransform: 'uppercase',
        }}>
          {severity}
        </span>
        <span style={{ marginLeft: 'auto', background: `${COLORS.surface2}`, color: COLORS.textMuted, fontSize: 11, padding: '2px 8px', borderRadius: 4 }}>
          {reports} {reports === 1 ? 'report' : 'reports'}
        </span>
      </div>
      <Row label="Location" value={location} highlight={highlightField === 'location'} />
      <Row label="Type" value={type} highlight={highlightField === 'type'} />
      <Row label="Injuries" value={injuries} highlight={highlightField === 'injuries'} />
      <Row label="Hazards" value={hazards} highlight={highlightField === 'hazards'} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
        <span style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Confidence</span>
        <span style={{ color: COLORS.success, fontSize: 12, fontWeight: 700 }}>{confidence}</span>
      </div>
    </div>
  );
};
