import { ShieldCheck } from "lucide-react";
import type { Recommendation } from "../types/diagnostics";
import { SeverityBadge, VerificationBadge } from "../components/Badges";

interface RecommendationsPageProps {
  recommendations: Recommendation[];
}

export function RecommendationsPage({ recommendations }: RecommendationsPageProps) {
  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 6 }}>
        <div>
          <h1 className="page-title">Diagnostic Recommendations</h1>
          <p className="page-subtitle">
            Clear, non-destructive guidance derived strictly from verified or inferred diagnostic evidence. FindProof never modifies Windows settings automatically.
          </p>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <ShieldCheck size={24} style={{ color: "var(--ok)" }} />
            <div className="empty-state-title">No recommendations generated</div>
            <div className="empty-state-desc">
              Run a Windows Search diagnostic check or a Folder Audit. Recommendations will appear only when actual issues or limitations are detected.
            </div>
          </div>
        </div>
      ) : (
        <div className="section-stack">
          {recommendations.map((rec) => (
            <div key={rec.id} className="card">
              <div className="card-header">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <SeverityBadge severity={rec.severity} />
                  <h2 className="card-title">{rec.title}</h2>
                </div>
                <VerificationBadge level={rec.verification} />
              </div>

              <p style={{ margin: "0 0 12px", color: "var(--text-secondary)" }}>
                {rec.summary}
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                <div style={{ padding: 11, borderRadius: 6, background: "var(--bg-inset)", border: "1px solid var(--border)" }}>
                  <div className="kpi-label">Evidence</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                    {rec.evidence}
                  </div>
                </div>
                <div style={{ padding: 11, borderRadius: 6, background: "var(--bg-inset)", border: "1px solid var(--border)" }}>
                  <div className="kpi-label">Suggested Next Step</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-primary)" }}>
                    {rec.suggested_action}
                  </div>
                </div>
              </div>

              {rec.affected_locations.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="kpi-label">Affected Locations ({rec.affected_locations.length})</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {rec.affected_locations.slice(0, 8).map((loc) => (
                      <div key={loc} className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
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
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
