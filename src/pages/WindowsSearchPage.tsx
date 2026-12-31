import { useState } from "react";
import { AlertCircle, Database, Info, RefreshCw } from "lucide-react";
import type { WindowsSearchDiagnostics } from "../types/diagnostics";
import { formatTimestamp } from "../lib/format";
import { ServiceStateBadge, VerificationBadge } from "../components/Badges";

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

  const rules =
    diagnostics?.scope_rules.filter((r) =>
      filter === "all" ? true : r.rule_kind === filter
    ) ?? [];

  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 6 }}>
        <div>
          <h1 className="page-title">Windows Search Diagnostics</h1>
          <p className="page-subtitle">
            Inspect the live WSearch service and readable CrawlScopeManager indexing rules. Verified facts are separated from inferred coverage and unavailable APIs.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spin" : ""} />
            {loading ? "Inspecting..." : "Refresh Diagnostics"}
          </button>
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {!diagnostics && !loading ? (
        <div className="card">
          <div className="empty-state">
            <Database size={22} style={{ color: "var(--text-muted)" }} />
            <div className="empty-state-title">Windows Search not inspected yet</div>
            <div className="empty-state-desc">
              Run a live read-only check against the Windows Service Control Manager and registry scope rules.
            </div>
            <button className="btn btn-primary" onClick={onRefresh}>
              <RefreshCw size={14} />
              Check Windows Search
            </button>
          </div>
        </div>
      ) : diagnostics ? (
        <>
          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h2 className="card-title">Service: {diagnostics.service.service_name}</h2>
                <ServiceStateBadge state={diagnostics.service.state} />
                <VerificationBadge level={diagnostics.service.verification} />
              </div>
              <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                Checked {formatTimestamp(diagnostics.checked_at)}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <div>
                <div className="kpi-label">Start Type</div>
                <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                  {diagnostics.service.start_type ?? "Unavailable"}
                </div>
              </div>
              <div>
                <div className="kpi-label">OS Error Code</div>
                <div className="mono" style={{ color: "var(--text-primary)" }}>
                  {diagnostics.service.os_error_code ?? "None"}
                </div>
              </div>
              <div>
                <div className="kpi-label">Platform Support</div>
                <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                  {diagnostics.platform_supported ? "Windows native API" : "Unsupported OS"}
                </div>
              </div>
            </div>
            <div style={{ marginTop: 12, color: "var(--text-secondary)", fontSize: 12.5 }}>
              {diagnostics.service.detail}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h2 className="card-title">
                  Indexing Scope Rules ({diagnostics.scope_rules.length})
                </h2>
                <VerificationBadge level={diagnostics.scope_rules_verification} />
              </div>
              <div className="tabs">
                <button
                  className={`tab-btn ${filter === "all" ? "active" : ""}`}
                  onClick={() => setFilter("all")}
                >
                  All
                </button>
                <button
                  className={`tab-btn ${filter === "include" ? "active" : ""}`}
                  onClick={() => setFilter("include")}
                >
                  Include
                </button>
                <button
                  className={`tab-btn ${filter === "exclude" ? "active" : ""}`}
                  onClick={() => setFilter("exclude")}
                >
                  Exclude
                </button>
              </div>
            </div>

            <div className="banner" style={{ marginBottom: 12 }}>
              <Info size={15} style={{ flexShrink: 0, marginTop: 1, color: "var(--info)" }} />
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
                                  : ""
                            }`}
                          >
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
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 12.5 }}>
              {diagnostics.limitations.map((item, idx) => (
                <li key={idx} style={{ marginBottom: 4 }}>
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
