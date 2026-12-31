import {
  Activity,
  AlertTriangle,
  ArrowRight,
  FolderSearch,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type {
  ActivityItem,
  AuditResult,
  NavSection,
  Recommendation,
  WindowsSearchDiagnostics,
} from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import { formatCount, formatDuration, formatTimestamp } from "../lib/format";
import { AuditStatusBadge, ServiceStateBadge, VerificationBadge } from "../components/Badges";

interface DashboardPageProps {
  audit: AuditResult | null;
  windowsSearch: WindowsSearchDiagnostics | null;
  recommendations: Recommendation[];
  activity: ActivityItem[];
  checkingService: boolean;
  onRefreshService: () => void;
  onNavigate: (section: NavSection) => void;
}

export function DashboardPage({
  audit,
  windowsSearch,
  recommendations,
  activity,
  checkingService,
  onRefreshService,
  onNavigate,
}: DashboardPageProps) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Diagnostic Overview</h1>
          <p className="page-subtitle">{BRAND.promise}</p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={onRefreshService} disabled={checkingService}>
            <RefreshCw size={14} className={checkingService ? "spin" : ""} />
            {checkingService ? "Checking..." : "Check WSearch"}
          </button>
          <button className="btn btn-primary" onClick={() => onNavigate("audit")}>
            <FolderSearch size={14} />
            Run Folder Audit
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card card-tight">
          <div className="kpi-label">Last Audit Status</div>
          {audit ? (
            <>
              <div style={{ marginBottom: 6 }}>
                <AuditStatusBadge status={audit.status} />
              </div>
              <div className="kpi-note">{formatDuration(audit.duration_ms)} across {audit.inspected_roots.length} root(s)</div>
            </>
          ) : (
            <>
              <div className="kpi-value muted">No audit run yet</div>
              <div className="kpi-note">Select folders to begin a safe scan.</div>
            </>
          )}
        </div>

        <div className="card card-tight">
          <div className="kpi-label">Folders Inspected</div>
          {audit ? (
            <>
              <div className="kpi-value">{formatCount(audit.total_folders_inspected)}</div>
              <div className="kpi-note">Reparse points skipped: {formatCount(audit.total_skipped_reparse_points)}</div>
            </>
          ) : (
            <>
              <div className="kpi-value muted">—</div>
              <div className="kpi-note">Verified only after an audit runs.</div>
            </>
          )}
        </div>

        <div className="card card-tight">
          <div className="kpi-label">Files Discovered</div>
          {audit ? (
            <>
              <div className="kpi-value">{formatCount(audit.total_files_discovered)}</div>
              <div className="kpi-note">Direct non-destructive enumeration</div>
            </>
          ) : (
            <>
              <div className="kpi-value muted">—</div>
              <div className="kpi-note">No files scanned yet.</div>
            </>
          )}
        </div>

        <div className="card card-tight">
          <div className="kpi-label">Inaccessible Locations</div>
          {audit ? (
            <>
              <div className="kpi-value" style={{ color: audit.total_inaccessible > 0 ? "var(--warn)" : "var(--ok)" }}>
                {formatCount(audit.total_inaccessible)}
              </div>
              <div className="kpi-note">Confirmed permission or I/O errors</div>
            </>
          ) : (
            <>
              <div className="kpi-value muted">—</div>
              <div className="kpi-note">No errors recorded yet.</div>
            </>
          )}
        </div>

        <div className="card card-tight">
          <div className="kpi-label">Windows Search Service</div>
          {windowsSearch ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                <ServiceStateBadge state={windowsSearch.service.state} />
                <VerificationBadge level={windowsSearch.service.verification} />
              </div>
              <div className="kpi-note">
                {windowsSearch.service.start_type
                  ? `Start type: ${windowsSearch.service.start_type}`
                  : "WSearch service checked"}
              </div>
            </>
          ) : (
            <>
              <div className="kpi-value muted">Not checked</div>
              <div className="kpi-note">Click "Check WSearch" to query live status.</div>
            </>
          )}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Diagnostic Activity</h2>
            <Activity size={15} style={{ color: "var(--text-muted)" }} />
          </div>
          {activity.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No diagnostic activity yet</div>
              <div className="empty-state-desc">
                {BRAND.name} does not fabricate metrics or scan your disk automatically.
                Run a Windows Search check or audit selected folders to see live findings here.
              </div>
              <button className="btn" onClick={() => onNavigate("audit")}>
                Choose folders to audit
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div className="activity-list">
              {activity.slice(0, 8).map((item) => (
                <div key={item.id} className="activity-item">
                  <div>
                    <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                      {item.category}
                    </div>
                    <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>
                      {item.message}
                    </div>
                  </div>
                  <div className="mono" style={{ color: "var(--text-muted)", fontSize: 11, flexShrink: 0 }}>
                    {formatTimestamp(item.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Actionable Findings</h2>
            {recommendations.length > 0 ? (
              <AlertTriangle size={15} style={{ color: "var(--warn)" }} />
            ) : (
              <ShieldCheck size={15} style={{ color: "var(--ok)" }} />
            )}
          </div>
          {recommendations.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No confirmed issues to report</div>
              <div className="empty-state-desc">
                Recommendations appear only when verified diagnostics or inferred rule checks identify a potential problem.
              </div>
              <button className="btn" onClick={() => onNavigate("search-service")}>
                Inspect Windows Search
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div className="activity-list">
              {recommendations.slice(0, 4).map((rec) => (
                <div key={rec.id} className="activity-item">
                  <div>
                    <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                      {rec.title}
                    </div>
                    <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>
                      {rec.summary}
                    </div>
                  </div>
                  <VerificationBadge level={rec.verification} />
                </div>
              ))}
              <div style={{ marginTop: 4 }}>
                <button className="btn btn-ghost" onClick={() => onNavigate("recommendations")}>
                  View all {recommendations.length} recommendation(s)
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
