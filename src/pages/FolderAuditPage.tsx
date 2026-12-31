import {
  AlertCircle,
  FolderPlus,
  FolderSearch,
  Loader2,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import type { AuditProgressEvent, AuditResult } from "../types/diagnostics";
import {
  formatCount,
  formatDuration,
  formatTimestamp,
  inaccessibleReasonLabel,
} from "../lib/format";
import { AuditStatusBadge, CoverageBadge, VerificationBadge } from "../components/Badges";

interface FolderAuditPageProps {
  selectedFolders: string[];
  onAddFolders: (multiple: boolean) => void;
  onRemoveFolder: (path: string) => void;
  onClearFolders: () => void;
  isAuditing: boolean;
  progress: AuditProgressEvent | null;
  audit: AuditResult | null;
  error: string | null;
  onStartAudit: () => void;
  onCancelAudit: () => void;
}

export function FolderAuditPage({
  selectedFolders,
  onAddFolders,
  onRemoveFolder,
  onClearFolders,
  isAuditing,
  progress,
  audit,
  error,
  onStartAudit,
  onCancelAudit,
}: FolderAuditPageProps) {
  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 6 }}>
        <div>
          <h1 className="page-title">Folder Audit</h1>
          <p className="page-subtitle">
            Safely enumerate selected folders without modifying files or scanning the entire disk automatically.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => onAddFolders(false)} disabled={isAuditing}>
            <FolderPlus size={14} />
            Add Folder
          </button>
          <button className="btn" onClick={() => onAddFolders(true)} disabled={isAuditing}>
            <FolderPlus size={14} />
            Add Multiple
          </button>
          {isAuditing ? (
            <button className="btn btn-danger" onClick={onCancelAudit}>
              <Square size={13} />
              Cancel Audit
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={onStartAudit}
              disabled={selectedFolders.length === 0}
            >
              <Play size={13} />
              Start Audit
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Selected Locations ({selectedFolders.length})</h2>
          {selectedFolders.length > 0 && !isAuditing && (
            <button className="btn btn-ghost" onClick={onClearFolders}>
              Clear list
            </button>
          )}
        </div>
        {selectedFolders.length === 0 ? (
          <div className="empty-state">
            <FolderSearch size={22} style={{ color: "var(--text-muted)" }} />
            <div className="empty-state-title">No folders selected</div>
            <div className="empty-state-desc">
              Choose one or more folders to inspect file counts, permission errors, and inferred Windows Search scope coverage.
            </div>
            <button className="btn btn-primary" onClick={() => onAddFolders(true)}>
              <FolderPlus size={14} />
              Select Folders
            </button>
          </div>
        ) : (
          <div className="folder-chip-list">
            {selectedFolders.map((folder) => (
              <div key={folder} className="folder-chip">
                <span className="mono">{folder}</span>
                <button
                  className="btn btn-ghost"
                  onClick={() => onRemoveFolder(folder)}
                  disabled={isAuditing}
                  title="Remove folder"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {isAuditing && (
        <div className="card">
          <div className="card-header">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Loader2 size={15} className="spin" style={{ color: "var(--accent)" }} />
              <h2 className="card-title">Audit in progress</h2>
            </div>
            {progress && (
              <span className="mono" style={{ color: "var(--text-muted)" }}>
                {formatDuration(progress.elapsed_ms)}
              </span>
            )}
          </div>
          <div className="progress-track" style={{ marginBottom: 12 }}>
            <div className="progress-bar-indeterminate" />
          </div>
          {progress ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 12.5 }}>
                <span>Folders: <strong>{formatCount(progress.folders_inspected)}</strong></span>
                <span>Files: <strong>{formatCount(progress.files_discovered)}</strong></span>
                <span>Inaccessible: <strong>{formatCount(progress.inaccessible_count)}</strong></span>
              </div>
              <div className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                {progress.current_path}
              </div>
            </div>
          ) : (
            <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>
              Initializing diagnostic scan...
            </div>
          )}
        </div>
      )}

      {audit && (
        <>
          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h2 className="card-title">Audit Summary</h2>
                <AuditStatusBadge status={audit.status} />
              </div>
              <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                Audit completed: {formatTimestamp(audit.completed_at)} · {formatDuration(audit.duration_ms)}
              </span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Root Folder</th>
                    <th>Folders</th>
                    <th>Files</th>
                    <th>Inaccessible</th>
                    <th>Reparse Skipped</th>
                    <th>Index Scope Coverage</th>
                    <th>Basis</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.root_summaries.map((row) => (
                    <tr key={row.root_path}>
                      <td className="mono" style={{ color: "var(--text-primary)" }}>
                        {row.root_path}
                      </td>
                      <td>{formatCount(row.folders_inspected)}</td>
                      <td>{formatCount(row.files_discovered)}</td>
                      <td style={{ color: row.inaccessible_count > 0 ? "var(--warn)" : undefined }}>
                        {formatCount(row.inaccessible_count)}
                      </td>
                      <td>{formatCount(row.skipped_reparse_points)}</td>
                      <td>
                        <CoverageBadge state={row.coverage.state} />
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4, maxWidth: 320 }}>
                          {row.coverage.explanation}
                        </div>
                      </td>
                      <td>
                        <VerificationBadge level={row.coverage.verification} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                Inaccessible Locations ({audit.inaccessible_entries.length}
                {audit.total_inaccessible > audit.inaccessible_entries.length
                  ? ` of ${audit.total_inaccessible}`
                  : ""})
              </h2>
            </div>
            {audit.inaccessible_entries.length === 0 ? (
              <div className="banner banner-ok">
                No permission errors or inaccessible directories were encountered in the audited folders.
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Path</th>
                      <th>Reason</th>
                      <th>OS Code</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.inaccessible_entries.map((entry, idx) => (
                      <tr key={`${entry.path}-${idx}`}>
                        <td className="mono" style={{ color: "var(--text-primary)" }}>
                          {entry.path}
                        </td>
                        <td>
                          <span className="badge badge-warn">
                            {inaccessibleReasonLabel(entry.reason)}
                          </span>
                        </td>
                        <td className="mono">{entry.os_error_code ?? "—"}</td>
                        <td>{entry.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
