import {
  FileText,
  FolderOpen,
  FolderPlus,
  Folders,
  GitBranch,
  Play,
  ShieldSlash,
  Stop,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import type { AuditProgressEvent, AuditResult } from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import {
  formatCount,
  formatDuration,
  formatTimestamp,
  inaccessibleReasonLabel,
} from "../lib/format";
import {
  AuditStatusBadge,
  CoverageBadge,
  VerificationBadge,
} from "../components/Badges";
import { StatTile } from "../components/Visuals";
import { CopyPathButton } from "../components/Interactive";
import {
  CountUp,
  DecryptedText,
  Magnet,
  ShinyText,
  StarBorder,
} from "../components/ReactBits";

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

function ToasterFolderIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      className="toaster-folder-svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      {/* Back folder flap */}
      <path
        d="M4 11.5C4 10.1 5.1 9 6.5 9H12.2L14.5 11.5H25.5C26.9 11.5 28 12.6 28 14V24.5C28 25.9 26.9 27 25.5 27H6.5C5.1 27 4 25.9 4 24.5V11.5Z"
        fill="rgba(255,255,255,0.22)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* 3 mini files that pop out like toast on hover */}
      <g className="toast-sheet toast-left">
        <rect x="8" y="13" width="7" height="10" rx="1.2" fill="#C8CDD6" stroke="#0B0C10" strokeWidth="1" />
        <line x1="9.7" y1="16" x2="13.2" y2="16" stroke="#0B0C10" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g className="toast-sheet toast-mid">
        <rect x="12.5" y="12" width="7.5" height="11" rx="1.2" fill="#FFFFFF" stroke="#0B0C10" strokeWidth="1" />
        <line x1="14.3" y1="15.2" x2="18.2" y2="15.2" stroke="#0B0C10" strokeWidth="1" strokeLinecap="round" />
        <line x1="14.3" y1="17.8" x2="17.1" y2="17.8" stroke="#0B0C10" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g className="toast-sheet toast-right">
        <rect x="17" y="13.5" width="7" height="9.5" rx="1.2" fill="#9BA3B2" stroke="#0B0C10" strokeWidth="1" />
        <line x1="18.7" y1="16.4" x2="22.1" y2="16.4" stroke="#0B0C10" strokeWidth="1" strokeLinecap="round" />
      </g>
      {/* Front folder pocket */}
      <path
        className="toaster-front-flap"
        d="M3.5 16C3.5 14.9 4.4 14 5.5 14H26.5C27.6 14 28.5 14.9 28.5 16L27.5 25C27.3 26.2 26.3 27 25.1 27H6.9C5.7 27 4.7 26.2 4.5 25L3.5 16Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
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
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-eyebrow">
            <FolderOpen size={13} weight="fill" />
            <ShinyText tone="yellow" speed={4}>
              02 / AUDIT
            </ShinyText>
          </div>
          <h1 className="page-title">
            <DecryptedText text="Folder Audit" animateOnHover />
          </h1>
          <p className="page-subtitle">
            Safely enumerate selected folders for file counts, permission barriers, reparse points, and inferred Windows Search scope coverage.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn"
            onClick={() => onAddFolders(false)}
            disabled={isAuditing}
          >
            <FolderPlus size={16} weight="duotone" />
            Add Folder
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onAddFolders(true)}
            disabled={isAuditing}
          >
            <FolderPlus size={16} weight="bold" />
            Add Multiple
          </button>
          {isAuditing ? (
            <button type="button" className="btn btn-danger" onClick={onCancelAudit}>
              <Stop size={15} weight="fill" />
              Cancel Audit
            </button>
          ) : (
            <Magnet strength={0.2}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onStartAudit}
                disabled={selectedFolders.length === 0}
              >
                <Play size={15} weight="fill" />
                Start Audit
              </button>
            </Magnet>
          )}
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <WarningCircle size={17} weight="fill" />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            Selected Locations{" "}
            <span className="badge badge-blue" style={{ marginLeft: 6 }}>
              {selectedFolders.length}
            </span>
          </h2>
          {selectedFolders.length > 0 && !isAuditing && (
            <button type="button" className="btn btn-ghost" onClick={onClearFolders}>
              Clear list
            </button>
          )}
        </div>
        {selectedFolders.length === 0 ? (
          <div className="drop-zone">
            <div className="empty-icon-orb">
              <FolderOpen size={24} weight="duotone" />
            </div>
            <div className="empty-state-title">No folders selected for auditing</div>
            <div className="empty-state-desc">
              Pick one or more folders directly from Windows. {BRAND.name} never scans your entire disk automatically.
            </div>
            <button
              type="button"
              className="btn btn-primary btn-toaster-folder toaster-trigger"
              onClick={() => onAddFolders(true)}
            >
              <ToasterFolderIcon size={26} />
              Select Folders
            </button>
          </div>
        ) : (
          <div className="folder-chip-list">
            {selectedFolders.map((folder) => (
              <div key={folder} className="folder-chip">
                <span className="mono" style={{ color: "var(--text-primary)" }}>
                  {folder}
                </span>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <CopyPathButton value={folder} />
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onRemoveFolder(folder)}
                    disabled={isAuditing}
                    title={`Remove ${folder}`}
                    aria-label={`Remove ${folder}`}
                  >
                    <Trash size={15} weight="duotone" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isAuditing && (
        <StarBorder color="rgba(255,255,255,0.28)" secondaryColor="rgba(184,191,201,0.16)" speed={4}>
          <div className="card morph-liquid" style={{ borderColor: "var(--border-bright)" }}>
          <div className="card-header">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span className="scan-beacon" aria-hidden="true" />
              <h2 className="card-title">Scanning selected directories…</h2>
            </div>
            {progress && (
              <span className="mono" style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                {formatDuration(progress.elapsed_ms)}
              </span>
            )}
          </div>
          <div className="progress-track" style={{ marginBottom: 14 }}>
            <div className="progress-bar-indeterminate" />
          </div>
          {progress ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 22, flexWrap: "wrap", fontSize: 13 }}>
                <span>
                  Folders:{" "}
                  <strong style={{ color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}>
                    {formatCount(progress.folders_inspected)}
                  </strong>
                </span>
                <span>
                  Files:{" "}
                  <strong style={{ color: "var(--chrome-silver)", fontFamily: "var(--font-mono)" }}>
                    {formatCount(progress.files_discovered)}
                  </strong>
                </span>
                <span>
                  Inaccessible:{" "}
                  <strong
                    style={{
                      color: progress.inaccessible_count > 0 ? "var(--red)" : "var(--mint)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {formatCount(progress.inaccessible_count)}
                  </strong>
                </span>
              </div>
              <div className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                {progress.current_path}
              </div>
            </div>
          ) : (
            <div style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>
              Initializing diagnostic scan…
            </div>
          )}
          </div>
        </StarBorder>
      )}

      {audit && (
        <>
          <div className="kpi-grid" style={{ marginBottom: 0 }}>
            <StatTile
              label="Folders Inspected"
              tone="yellow"
              icon={<Folders size={16} weight="duotone" />}
              value={<CountUp value={audit.total_folders_inspected} formatter={formatCount} />}
              note={`Duration: ${formatDuration(audit.duration_ms)}`}
            />
            <StatTile
              label="Files Discovered"
              tone="blue"
              icon={<FileText size={16} weight="duotone" />}
              value={<CountUp value={audit.total_files_discovered} formatter={formatCount} />}
              note={`${audit.inspected_roots.length} root folder(s)`}
            />
            <StatTile
              label="Inaccessible"
              tone={audit.total_inaccessible > 0 ? "red" : "mint"}
              icon={<ShieldSlash size={16} weight="duotone" />}
              value={<CountUp value={audit.total_inaccessible} formatter={formatCount} />}
              note={
                audit.total_inaccessible > 0
                  ? "Permission or I/O errors"
                  : "All inspected paths readable"
              }
            />
            <StatTile
              label="Reparse Skipped"
              tone="violet"
              icon={<GitBranch size={16} weight="duotone" />}
              value={<CountUp value={audit.total_skipped_reparse_points} formatter={formatCount} />}
              note="Symlinks / junctions avoided"
            />
          </div>

          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <h2 className="card-title">Audit Summary</h2>
                <AuditStatusBadge status={audit.status} />
              </div>
              <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                Audit completed: {formatTimestamp(audit.completed_at)} ·{" "}
                {formatDuration(audit.duration_ms)}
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
                    <th>Reparse</th>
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
                      <td className="mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {formatCount(row.folders_inspected)}
                      </td>
                      <td className="mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {formatCount(row.files_discovered)}
                      </td>
                      <td
                        className="mono"
                        style={{
                          fontVariantNumeric: "tabular-nums",
                          color: row.inaccessible_count > 0 ? "var(--red)" : undefined,
                        }}
                      >
                        {formatCount(row.inaccessible_count)}
                      </td>
                      <td className="mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {formatCount(row.skipped_reparse_points)}
                      </td>
                      <td>
                        <CoverageBadge state={row.coverage.state} />
                        <div
                          style={{
                            fontSize: 11.5,
                            color: "var(--text-muted)",
                            marginTop: 5,
                            maxWidth: 330,
                          }}
                        >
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
                  : ""}
                )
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
