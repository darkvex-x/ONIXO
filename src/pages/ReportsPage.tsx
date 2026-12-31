import { CheckCircle2, Download, FileJson, Shield } from "lucide-react";
import type {
  AuditResult,
  Recommendation,
  SearchComparisonResult,
  WindowsSearchDiagnostics,
} from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import { formatTimestamp } from "../lib/format";

interface ReportsPageProps {
  audit: AuditResult | null;
  windowsSearch: WindowsSearchDiagnostics | null;
  comparison: SearchComparisonResult | null;
  recommendations: Recommendation[];
  exporting: boolean;
  redactPaths: boolean;
  onToggleRedactPaths: (value: boolean) => void;
  lastExportPath: string | null;
  exportError: string | null;
  onExport: () => void;
}

export function ReportsPage({
  audit,
  windowsSearch,
  comparison,
  recommendations,
  exporting,
  redactPaths,
  onToggleRedactPaths,
  lastExportPath,
  exportError,
  onExport,
}: ReportsPageProps) {
  const hasAnyData = Boolean(audit || windowsSearch || comparison);

  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 6 }}>
        <div>
          <h1 className="page-title">Diagnostic Reports</h1>
          <p className="page-subtitle">
            Export a structured JSON snapshot of verified findings, errors, limitations, and recommendations.
          </p>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-primary"
            onClick={onExport}
            disabled={exporting || !hasAnyData}
          >
            <Download size={14} />
            {exporting ? "Exporting..." : "Export JSON Report"}
          </button>
        </div>
      </div>

      {lastExportPath && (
        <div className="banner banner-ok">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            Report exported locally to <span className="mono">{lastExportPath}</span>
          </div>
        </div>
      )}

      {exportError && (
        <div className="banner banner-err">
          <span>{exportError}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <FileJson size={16} style={{ color: "var(--accent)" }} />
            <h2 className="card-title">Report Contents Preview</h2>
          </div>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              fontSize: 12,
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={redactPaths}
              onChange={(e) => onToggleRedactPaths(e.target.checked)}
            />
            Redact user profile paths (%USERPROFILE%) for sample/shared reports
          </label>
        </div>

        <div className="banner" style={{ marginBottom: 12 }}>
          <span>
            <strong style={{ color: "var(--text-primary)" }}>Separate operations:</strong> Folder Audit, Windows Search check, and Search Investigation each run independently and record their own timestamps. Comparing counts across them should account for when each operation ran.
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Section</th>
                <th>Status</th>
                <th>Timestamp</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>Folder Audit</td>
                <td>
                  <span className={`badge ${audit ? "badge-ok" : ""}`}>
                    {audit ? "Included" : "Not run"}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {audit ? `Audit completed: ${formatTimestamp(audit.completed_at)}` : "—"}
                </td>
                <td>
                  {audit
                    ? `${audit.inspected_roots.length} root(s), ${audit.total_files_discovered} file(s), ${audit.total_inaccessible} inaccessible`
                    : "Run a Folder Audit to include folder coverage and access errors."}
                </td>
              </tr>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>Windows Search Diagnostics</td>
                <td>
                  <span className={`badge ${windowsSearch ? "badge-ok" : ""}`}>
                    {windowsSearch ? "Included" : "Not run"}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {windowsSearch ? `Service checked: ${formatTimestamp(windowsSearch.checked_at)}` : "—"}
                </td>
                <td>
                  {windowsSearch
                    ? `Service ${windowsSearch.service.state}; ${windowsSearch.scope_rules.length} scope rule(s) read`
                    : "Run a Windows Search check to include service status and rules."}
                </td>
              </tr>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>Search Investigation</td>
                <td>
                  <span className={`badge ${comparison ? "badge-ok" : ""}`}>
                    {comparison ? "Included" : "Not run"}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {comparison ? `Investigation ran: ${formatTimestamp(comparison.investigated_at)}` : "—"}
                </td>
                <td>
                  {comparison
                    ? `Query "${comparison.query}": ${comparison.filesystem_matches.length} filesystem vs ${comparison.windows_search_matches.length} Windows Search`
                    : "Optional comparison between direct scan and Windows Search."}
                </td>
              </tr>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>Recommendations</td>
                <td>
                  <span className="badge badge-info">{recommendations.length}</span>
                </td>
                <td className="mono" style={{ fontSize: 11.5 }}>Generated at export</td>
                <td>Generated strictly from verified and inferred diagnostic findings.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="banner">
        <Shield size={16} style={{ flexShrink: 0, marginTop: 1, color: "var(--ok)" }} />
        <div>
          <strong style={{ color: "var(--text-primary)" }}>Local-first privacy</strong>
          <div style={{ marginTop: 2 }}>
            {BRAND.name} never uploads file names, paths, or report contents anywhere. Exported JSON files contain only the diagnostic metadata generated during your session.
          </div>
        </div>
      </div>
    </div>
  );
}
