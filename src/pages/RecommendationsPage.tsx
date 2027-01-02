import { Lightbulb, ShieldCheck } from "@phosphor-icons/react";
import type { Recommendation } from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import { SeverityBadge, VerificationBadge } from "../components/Badges";
import { SpotlightCard } from "../components/Interactive";
import { DecryptedText, GlareHover, ShinyText } from "../components/ReactBits";

interface RecommendationsPageProps {
  recommendations: Recommendation[];
}

export function RecommendationsPage({ recommendations }: RecommendationsPageProps) {
  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-eyebrow">
            <Lightbulb size={13} weight="fill" />
            <ShinyText tone="violet" speed={4}>
              05 / GUIDANCE
            </ShinyText>
          </div>
          <h1 className="page-title">
            <DecryptedText text="Diagnostic Recommendations" animateOnHover />
          </h1>
          <p className="page-subtitle">
            Clear, non-destructive guidance derived strictly from verified or inferred evidence. {BRAND.name} never modifies Windows settings automatically.
          </p>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon-orb" style={{ color: "var(--mint)" }}>
              <ShieldCheck size={26} weight="duotone" />
            </div>
            <div className="empty-state-title">No recommendations generated</div>
            <div className="empty-state-desc">
              Run a Windows Search diagnostic check or a Folder Audit. Recommendations appear only when actual issues or limitations are detected.
            </div>
          </div>
        </div>
      ) : (
        <div className="section-stack">
          {recommendations.map((rec) => (
            <GlareHover
              key={rec.id}
              glareColor="rgba(255, 255, 255, 0.08)"
            >
              <SpotlightCard
                className={`card rec-card sev-${rec.severity}`}
                glowColor={
                  rec.severity === "high"
                    ? "rgba(248, 113, 113, 0.1)"
                    : rec.severity === "medium"
                      ? "rgba(251, 191, 36, 0.09)"
                      : "rgba(165, 180, 252, 0.09)"
                }
              >
              <div className="card-header">
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <SeverityBadge severity={rec.severity} />
                  <h2 className="card-title">{rec.title}</h2>
                </div>
                <VerificationBadge level={rec.verification} />
              </div>

              <p style={{ margin: "0 0 14px", color: "var(--text-secondary)" }}>
                {rec.summary}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 13,
                    borderRadius: "var(--radius-ctrl)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="kpi-label" style={{ marginBottom: 5 }}>
                    Evidence
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                    {rec.evidence}
                  </div>
                </div>
                <div
                  style={{
                    padding: 13,
                    borderRadius: "var(--radius-ctrl)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="kpi-label" style={{ marginBottom: 5, color: "var(--chrome-silver)" }}>
                    Suggested Next Step
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-primary)" }}>
                    {rec.suggested_action}
                  </div>
                </div>
              </div>

              {rec.affected_locations.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="kpi-label" style={{ marginBottom: 7 }}>
                    Affected Locations ({rec.affected_locations.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {rec.affected_locations.slice(0, 8).map((loc) => (
                      <div
                        key={loc}
                        className="mono"
                        style={{
                          padding: "7px 11px",
                          borderRadius: "8px",
                          background: "var(--bg-inset)",
                          border: "1px solid var(--border)",
                          color: "var(--text-secondary)",
                          fontSize: 11.5,
                        }}
                      >
                        {loc}
                      </div>
                    ))}
                    {rec.affected_locations.length > 8 && (
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        +{rec.affected_locations.length - 8} more (included in JSON report export)
                      </div>
                    )}
                  </div>
                </div>
              )}
              </SpotlightCard>
            </GlareHover>
          ))}
        </div>
      )}
    </div>
  );
}
