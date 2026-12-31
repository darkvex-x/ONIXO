import { useEffect, useState } from "react";
import { AlertCircle, FolderPlus, Info, Loader2, Search, Trash2 } from "lucide-react";
import type { SearchComparisonResult } from "../types/diagnostics";
import { formatCount, formatDuration, formatTimestamp } from "../lib/format";
import { VerificationBadge } from "../components/Badges";

interface InvestigationPageProps {
  selectedFolders: string[];
  onAddFolders: () => void;
  onRemoveFolder: (path: string) => void;
  onClearFolders: () => void;
  comparison: SearchComparisonResult | null;
  loading: boolean;
  error: string | null;
  onRunInvestigation: (query: string) => void;
}

export function InvestigationPage({
  selectedFolders,
  onAddFolders,
  onRemoveFolder,
  onClearFolders,
  comparison,
  loading,
  error,
  onRunInvestigation,
}: InvestigationPageProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"only_fs" | "both" | "only_ws">("only_fs");

  // Auto-select the first non-empty category when a new comparison completes
  // so users never land on an empty tab while another category has results.
  useEffect(() => {
    if (!comparison) return;
    if (comparison.only_in_filesystem.length > 0) {
      setTab("only_fs");
    } else if (comparison.only_in_windows_search.length > 0) {
      setTab("only_ws");
    } else if (comparison.in_both.length > 0) {
      setTab("both");
    } else {
      setTab("only_fs");
    }
  }, [comparison]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || selectedFolders.length === 0 || loading) return;
    onRunInvestigation(query.trim());
  };

  const activeItems =
    comparison === null
      ? []
      : tab === "only_fs"
        ? comparison.only_in_filesystem
        : tab === "both"
          ? comparison.in_both
          : comparison.only_in_windows_search;

  return (
    <div className="section-stack">
      <div className="page-header" style={{ marginBottom: 6 }}>
        <div>
          <h1 className="page-title">Search Investigation</h1>
          <p className="page-subtitle">
            Compare direct filesystem discovery against Windows Search (SystemIndex) for your selected folders. Differences are explained carefully without assuming index corruption.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={onAddFolders} disabled={loading}>
            <FolderPlus size={14} />
            Manage Folders ({selectedFolders.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}
        >
          <div style={{ flex: 1, minWidth: 260 }}>
            <input
              className="input"
              placeholder="Enter a file name fragment (e.g. report, invoice, .pdf)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !query.trim() || selectedFolders.length === 0}
          >
            {loading ? <Loader2 size={14} className="spin" /> : <Search size={14} />}
            {loading ? "Comparing..." : "Compare Results"}
          </button>
        </form>
        {selectedFolders.length === 0 ? (
          <div style={{ marginTop: 10, fontSize: 12, color: "var(--warn)" }}>
            Select at least one folder before running a comparison.
          </div>
        ) : (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <span className="kpi-label" style={{ marginBottom: 0 }}>
                Scoped Folders ({selectedFolders.length})
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onClearFolders}
                disabled={loading}
              >
                Clear list
              </button>
            </div>
            <div className="folder-chip-list">
              {selectedFolders.map((folder) => (
                <div key={folder} className="folder-chip">
                  <span className="mono">{folder}</span>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onRemoveFolder(folder)}
                    disabled={loading}
                    title={`Remove ${folder}`}
                    aria-label={`Remove ${folder}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {comparison && (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
              Investigation ran: {formatTimestamp(comparison.investigated_at)}
            </span>
            <span style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
              Separate operation from Folder Audit — may reflect a newer or different state.
            </span>
          </div>

          <div className="kpi-grid">
            <div className="card card-tight">
              <div className="kpi-label">Direct Filesystem Matches</div>
              <div className="kpi-value">
                {formatCount(comparison.filesystem_matches.length)}
                {comparison.filesystem_truncated ? "+" : ""}
              </div>
              <div className="kpi-note">Duration: {formatDuration(comparison.duration_ms)}</div>
            </div>
            <div className="card card-tight">
              <div className="kpi-label">Windows Search Matches</div>
              <div className="kpi-value">
                {comparison.windows_search_available
                  ? formatCount(comparison.windows_search_matches.length)
                  : "Unavailable"}
              </div>
              <div className="kpi-note">{comparison.windows_search_status_note}</div>
            </div>
            <div className="card card-tight">
              <div className="kpi-label">Only in Filesystem</div>
              <div className="kpi-value" style={{ color: comparison.only_in_filesystem.length > 0 ? "var(--warn)" : "var(--ok)" }}>
                {formatCount(comparison.only_in_filesystem.length)}
              </div>
              <div className="kpi-note">Candidates for further review</div>
            </div>
            <div className="card card-tight">
              <div className="kpi-label">In Both Sets</div>
              <div className="kpi-value" style={{ color: "var(--ok)" }}>
                {formatCount(comparison.in_both.length)}
              </div>
              <div className="kpi-note">Confirmed overlap</div>
            </div>
            <div className="card card-tight">
              <div className="kpi-label">Only in Windows Search</div>
              <div className="kpi-value" style={{ color: comparison.only_in_windows_search.length > 0 ? "var(--info)" : "var(--ok)" }}>
                {formatCount(comparison.only_in_windows_search.length)}
              </div>
              <div className="kpi-note">Verify disk state before concluding</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="tabs">
                <button
                  className={`tab-btn ${tab === "only_fs" ? "active" : ""}`}
                  onClick={() => setTab("only_fs")}
                >
                  Only in Filesystem ({comparison.only_in_filesystem.length})
                </button>
                <button
                  className={`tab-btn ${tab === "both" ? "active" : ""}`}
                  onClick={() => setTab("both")}
                >
                  In Both ({comparison.in_both.length})
                </button>
                <button
                  className={`tab-btn ${tab === "only_ws" ? "active" : ""}`}
                  onClick={() => setTab("only_ws")}
                >
                  Only in Windows Search ({comparison.only_in_windows_search.length})
                </button>
              </div>
            </div>

            {activeItems.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">
                  No items in{" "}
                  {tab === "only_fs"
                    ? "Only in Filesystem"
                    : tab === "both"
                      ? "In Both"
                      : "Only in Windows Search"}
                </div>
                <div className="empty-state-desc">
                  Switch tabs to inspect other comparison results for "{comparison.query}".
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Path</th>
                      <th>Explanation</th>
                      <th>Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeItems.map((item) => (
                      <tr key={item.path}>
                        <td style={{ color: "var(--text-primary)", fontWeight: 500, whiteSpace: "nowrap" }}>
                          {item.file_name}
                        </td>
                        <td className="mono">{item.path}</td>
                        <td>{item.likely_explanation}</td>
                        <td>
                          <VerificationBadge level={item.confidence} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="banner">
            <Info size={16} style={{ flexShrink: 0, marginTop: 1, color: "var(--info)" }} />
            <div>
              <strong style={{ color: "var(--text-primary)" }}>Comparison limitations</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {comparison.limitations.map((lim, i) => (
                  <li key={i} style={{ marginBottom: 3 }}>
                    {lim}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
