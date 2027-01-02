import {
  CheckCircle,
  Clock,
  DownloadSimple,
  FileCode,
  Shield,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import type {
  AuditResult,
  Recommendation,
  SearchComparisonResult,
  WindowsSearchDiagnostics,
} from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import { formatTimestamp } from "../lib/format";
import { DecryptedText, GlareHover, Magnet, ShinyText } from "../components/ReactBits";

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
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-eyebrow">
            <FileCode size={13} weight="fill" />
            <ShinyText tone="mint" speed={4}>
              06 / EXPORT
            </ShinyText>
          </div>
          <h1 className="page-title">
            <DecryptedText text="Diagnostic Reports" animateOnHover />
          </h1>
          <p className="page-subtitle">
            Export a structured local JSON snapshot of verified findings, errors, limitations, and recommendations.
          </p>
        </div>
        <div className="header-actions">
          <Magnet strength={0.2}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onExport}
              disabled={exporting || !hasAnyData}
            >
              <DownloadSimple size={16} weight="bold" />
              {exporting ? "Exporting…" : "Export JSON Report"}
            </button>
          </Magnet>
        </div>
      </div>

      {lastExportPath && (
        <div className="banner banner-ok">
          <CheckCircle size={17} weight="fill" />
          <div>
            Report exported locally to <span className="mono">{lastExportPath}</span>
          </div>
        </div>
      )}

      {exportError && (
        <div className="banner banner-err">
          <WarningCircle size={17} weight="fill" />
          <span>{exportError}</span>
        </div>
      )}

      <GlareHover glareColor="rgba(255, 255, 255, 0.06)">
        <div className="card">
        <div className="card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <FileCode size={18} weight="duotone" color="var(--chrome-silver)" />
            <h2 className="card-title">Report Contents Preview</h2>
          </div>
          <label className={`redaction-toggle ${redactPaths ? "active" : ""}`}>
            <input
              type="checkbox"
              checked={redactPaths}
              onChange={(e) => onToggleRedactPaths(e.target.checked)}
              style={{ accentColor: "var(--mint)" }}
            />
            {redactPaths ? (
              <ShieldCheck size={15} weight="fill" />
            ) : (
              <Shield size={15} weight="duotone" />
            )}
            <span>Redact user profile paths (%USERPROFILE%) for sample/shared reports</span>
          </label>
        </div>

        <div className="banner banner-warn" style={{ marginBottom: 14 }}>
          <Clock size={17} weight="duotone" />
          <span>
            <strong style={{ color: "var(--text-primary)" }}>Separate operations:</strong>{" "}
            Folder Audit, Windows Search check, and Search Investigation each run independently and record their own timestamps. Comparing counts across them should account for when each operation ran.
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
                <td style={{ color: "var(--text-primary)", fontWeight: 600 }}>Folder Audit</td>
                <td>
                  <span className={`badge ${audit ? "badge-ok" : ""}`}>
                    {audit && <span className="badge-dot" aria-hidden="true" />}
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
                <td style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                  Windows Search Diagnostics
                </td>
                <td>
                  <span className={`badge ${windowsSearch ? "badge-ok" : ""}`}>
                    {windowsSearch && <span className="badge-dot" aria-hidden="true" />}
                    {windowsSearch ? "Included" : "Not run"}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {windowsSearch
                    ? `Service checked: ${formatTimestamp(windowsSearch.checked_at)}`
                    : "—"}
                </td>
                <td>
                  {windowsSearch
                    ? `Service ${windowsSearch.service.state}; ${windowsSearch.scope_rules.length} scope rule(s) read`
                    : "Run a Windows Search check to include service status and rules."}
                </td>
              </tr>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                  Search Investigation
                </td>
                <td>
                  <span className={`badge ${comparison ? "badge-ok" : ""}`}>
                    {comparison && <span className="badge-dot" aria-hidden="true" />}
                    {comparison ? "Included" : "Not run"}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>
                  {comparison
                    ? `Investigation ran: ${formatTimestamp(comparison.investigated_at)}`
                    : "—"}
                </td>
                <td>
                  {comparison
                    ? `Query "${comparison.query}": ${comparison.filesystem_matches.length} filesystem vs ${comparison.windows_search_matches.length} Windows Search`
                    : "Optional comparison between direct scan and Windows Search."}
                </td>
              </tr>
              <tr>
                <td style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                  Recommendations
                </td>
                <td>
                  <span className="badge badge-info">{recommendations.length}</span>
                </td>
                <td className="mono" style={{ fontSize: 11.5 }}>
                  Generated at export
                </td>
                <td>Generated strictly from verified and inferred diagnostic findings.</td>
              </tr>
            </tbody>
          </table>
        </div>
        </div>
      </GlareHover>

      <div className="banner banner-ok">
        <ShieldCheck size={17} weight="fill" />
        <div>
          <strong style={{ color: "var(--text-primary)" }}>Local-first privacy</strong>
          <div style={{ marginTop: 2 }}>
            {BRAND.name} never uploads file names, paths, or report contents anywhere. Redaction replaces only the current account&apos;s <span className="mono">USERPROFILE</span> prefix; always review a report before sharing publicly.
          </div>
        </div>
      </div>
    </div>
  );
}
