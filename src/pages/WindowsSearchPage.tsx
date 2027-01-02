import { useState } from "react";
import { ArrowsClockwise, Database, Info, WarningCircle } from "@phosphor-icons/react";
import type { WindowsSearchDiagnostics } from "../types/diagnostics";
import { formatTimestamp } from "../lib/format";
import { ServiceStateBadge, VerificationBadge } from "../components/Badges";
import { CoverageRing } from "../components/Visuals";
import { DecryptedText, Magnet, ShinyText } from "../components/ReactBits";

interface WindowsSearchPageProps {
  diagnostics: WindowsSearchDiagnostics | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function WindowsSearchPage({
  diagnostics,
  loading,
  error,
  onRefresh,
}: WindowsSearchPageProps) {
  const [filter, setFilter] = useState<"all" | "include" | "exclude">("all");

  const includeCount =
    diagnostics?.scope_rules.filter((r) => r.rule_kind === "include").length ?? 0;
  const excludeCount =
    diagnostics?.scope_rules.filter((r) => r.rule_kind === "exclude").length ?? 0;
  const unknownCount =
    diagnostics?.scope_rules.filter((r) => r.rule_kind === "unknown").length ?? 0;

  const rules =
    diagnostics?.scope_rules.filter((r) =>
      filter === "all" ? true : r.rule_kind === filter
    ) ?? [];

  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-eyebrow">
            <Database size={13} weight="fill" />
            <ShinyText tone="yellow" speed={4}>
              03 / WSEARCH
            </ShinyText>
          </div>
          <h1 className="page-title">
            <DecryptedText text="Windows Search Diagnostics" animateOnHover />
          </h1>
          <p className="page-subtitle">
            Inspect the live WSearch service and readable CrawlScopeManager rules. Verified facts are separated from inferred coverage and unavailable APIs.
          </p>
        </div>
        <div className="header-actions">
          <Magnet strength={0.18}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRefresh}
              disabled={loading}
            >
              <ArrowsClockwise
                size={16}
                weight="bold"
                className={loading ? "spin" : ""}
              />
              {loading ? "Inspecting..." : "Refresh Diagnostics"}
            </button>
          </Magnet>
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <WarningCircle size={17} weight="fill" />
          <span>{error}</span>
        </div>
      )}

      {!diagnostics && !loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon-orb">
              <Database size={24} weight="duotone" />
            </div>
            <div className="empty-state-title">Windows Search not inspected yet</div>
            <div className="empty-state-desc">
              Run a live read-only check against the Windows Service Control Manager and registry scope rules.
            </div>
            <button type="button" className="btn btn-primary" onClick={onRefresh}>
              <ArrowsClockwise size={16} weight="bold" />
              Check Windows Search
            </button>
          </div>
        </div>
      ) : diagnostics ? (
        <>
          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h2 className="card-title">Service: {diagnostics.service.service_name}</h2>
                  <ServiceStateBadge state={diagnostics.service.state} />
                  <VerificationBadge level={diagnostics.service.verification} />
                </div>
                <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  Checked {formatTimestamp(diagnostics.checked_at)}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    padding: 12,
                    borderRadius: "var(--radius-ctrl)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="kpi-label" style={{ marginBottom: 4 }}>Start Type</div>
                  <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                    {diagnostics.service.start_type ?? "Unavailable"}
                  </div>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: "var(--radius-ctrl)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="kpi-label" style={{ marginBottom: 4 }}>OS Error Code</div>
                  <div className="mono" style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                    {diagnostics.service.os_error_code ?? "None"}
                  </div>
                </div>
                <div
                  style={{
                    padding: 12,
                    borderRadius: "var(--radius-ctrl)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div className="kpi-label" style={{ marginBottom: 4 }}>Platform</div>
                  <div style={{ color: "var(--chrome-silver)", fontWeight: 600 }}>
                    {diagnostics.platform_supported ? "Win32 Native" : "Unsupported"}
                  </div>
                </div>
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>
                {diagnostics.service.detail}
              </div>
            </div>

            <div className="card" style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <CoverageRing
                size={104}
                strokeWidth={10}
                segments={[
                  { value: includeCount, color: "#34D399" },
                  { value: excludeCount, color: "#FBBF24" },
                  { value: unknownCount, color: "#A5B4FC" },
                ]}
                centerLabel={`${diagnostics.scope_rules.length}`}
                centerSub="scope rules"
              />
              <div style={{ flex: 1 }}>
                <div className="kpi-label" style={{ marginBottom: 8 }}>
                  Rule Distribution
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 12.5 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className="legend-item">
                      <span className="legend-swatch" style={{ background: "var(--mint)" }} />
                      Include rules
                    </span>
                    <strong className="mono" style={{ color: "var(--text-primary)" }}>
                      {includeCount}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className="legend-item">
                      <span className="legend-swatch" style={{ background: "var(--yellow)" }} />
                      Exclude rules
                    </span>
                    <strong className="mono" style={{ color: "var(--text-primary)" }}>
                      {excludeCount}
                    </strong>
                  </div>
                  {unknownCount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span className="legend-item">
                        <span className="legend-swatch" style={{ background: "var(--violet)" }} />
                        Unknown
                      </span>
                      <strong className="mono" style={{ color: "var(--text-primary)" }}>
                        {unknownCount}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <h2 className="card-title">
                  Indexing Scope Rules ({diagnostics.scope_rules.length})
                </h2>
                <VerificationBadge level={diagnostics.scope_rules_verification} />
              </div>
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${filter === "all" ? "active" : ""}`}
                  onClick={() => setFilter("all")}
                >
                  All ({diagnostics.scope_rules.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${filter === "include" ? "active" : ""}`}
                  onClick={() => setFilter("include")}
                >
                  Include ({includeCount})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${filter === "exclude" ? "active" : ""}`}
                  onClick={() => setFilter("exclude")}
                >
                  Exclude ({excludeCount})
                </button>
              </div>
            </div>

            <div className="banner banner-warn" style={{ marginBottom: 14 }}>
              <Info size={17} weight="duotone" />
              <span>{diagnostics.scope_rules_note}</span>
            </div>

            {rules.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No matching scope rules to display</div>
                <div className="empty-state-desc">
                  {diagnostics.scope_rules.length === 0
                    ? "Rules could not be read or none were returned under current permissions."
                    : "Try switching the filter tab above."}
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Rule</th>
                      <th>Decoded Path</th>
                      <th>Default</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((r, i) => (
                      <tr key={`${r.raw_url}-${i}`}>
                        <td>
                          <span
                            className={`badge ${
                              r.rule_kind === "include"
                                ? "badge-ok"
                                : r.rule_kind === "exclude"
                                  ? "badge-warn"
                                  : "badge-info"
                            }`}
                          >
                            <span className="badge-dot" aria-hidden="true" />
                            {r.rule_kind === "include"
                              ? "Include"
                              : r.rule_kind === "exclude"
                                ? "Exclude"
                                : "Unknown"}
                          </span>
                        </td>
                        <td className="mono" style={{ color: "var(--text-primary)" }}>
                          {r.path}
                        </td>
                        <td>{r.is_default === null ? "—" : r.is_default ? "Yes" : "No"}</td>
                        <td style={{ fontSize: 12 }}>{r.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 10 }}>
              Known Diagnostic Limitations
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                color: "var(--text-secondary)",
                fontSize: 12.5,
              }}
            >
              {diagnostics.limitations.map((item, idx) => (
                <li key={idx} style={{ marginBottom: 5 }}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}
