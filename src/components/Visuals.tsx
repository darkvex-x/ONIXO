import type { ReactNode } from "react";
import { SpotlightCard } from "./Interactive";
import { TiltedCard } from "./ReactBits";

export type AccentTone = "blue" | "cyan" | "green" | "mint" | "yellow" | "red" | "violet" | "neutral";

const TONE_GLOW: Record<AccentTone, string> = {
  blue: "rgba(165, 180, 252, 0.1)",
  cyan: "rgba(209, 213, 219, 0.1)",
  green: "rgba(52, 211, 153, 0.1)",
  mint: "rgba(52, 211, 153, 0.1)",
  yellow: "rgba(251, 191, 36, 0.09)",
  red: "rgba(248, 113, 113, 0.1)",
  violet: "rgba(165, 180, 252, 0.1)",
  neutral: "rgba(255, 255, 255, 0.07)",
};

interface StatTileProps {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: AccentTone;
  icon?: ReactNode;
  muted?: boolean;
}

export function StatTile({
  label,
  value,
  note,
  tone = "neutral",
  icon,
  muted = false,
}: StatTileProps) {
  return (
    <TiltedCard className="rb-tilt-shell">
      <SpotlightCard className={`stat-tile tone-${tone}`} glowColor={TONE_GLOW[tone]}>
        <div className="stat-tile-top">
          <span className="kpi-label">{label}</span>
          {icon && <span className="stat-icon-well">{icon}</span>}
        </div>
        <div className={`kpi-value ${muted ? "muted" : ""}`}>{value}</div>
        {note && <div className="kpi-note">{note}</div>}
      </SpotlightCard>
    </TiltedCard>
  );
}

interface RingSegment {
  value: number;
  color: string;
}

interface CoverageRingProps {
  segments: RingSegment[];
  size?: number;
  strokeWidth?: number;
  centerLabel: string;
  centerSub?: string;
}

export function CoverageRing({
  segments,
  size = 86,
  strokeWidth = 7,
  centerLabel,
  centerSub,
}: CoverageRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);

  let offset = 0;

  return (
    <div
      className="coverage-ring"
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="coverage-ring-svg"
        style={{ transform: "rotate(-90deg)" }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          segments.map((seg, i) => {
            const val = Math.max(0, seg.value);
            if (val === 0) return null;
            const dash = (val / total) * circumference;
            const node = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="round"
                className="coverage-ring-seg"
              />
            );
            offset += dash;
            return node;
          })}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: size >= 84 ? 22 : 16,
            fontWeight: 700,
            color: "var(--text-primary)",
            lineHeight: 1,
            letterSpacing: "-0.02em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {centerLabel}
        </span>
        {centerSub && (
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9,
              color: "var(--text-muted)",
              marginTop: 4,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {centerSub}
          </span>
        )}
      </div>
    </div>
  );
}

export interface SpectrumSegment {
  label: string;
  count: number;
  color: string;
}

export function ComparisonSpectrum({ segments }: { segments: SpectrumSegment[] }) {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.count), 0);

  return (
    <div>
      <div className="spectrum-bar" role="img" aria-label="Comparison result distribution">
        {total === 0 ? (
          <div className="spectrum-empty" />
        ) : (
          segments.map((seg) => {
            if (seg.count <= 0) return null;
            const pct = Math.max(4, (seg.count / total) * 100);
            return (
              <div
                key={seg.label}
                className="spectrum-seg"
                title={`${seg.label}: ${seg.count}`}
                style={{ width: `${pct}%`, background: seg.color }}
              />
            );
          })
        )}
      </div>
      <div className="spectrum-legend">
        {segments.map((seg) => (
          <span key={seg.label} className="legend-item">
            <span className="legend-swatch" style={{ background: seg.color }} />
            <span>{seg.label}</span>
            <strong
              className="tabular"
              style={{ color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}
            >
              {seg.count}
            </strong>
          </span>
        ))}
      </div>
    </div>
  );
}
