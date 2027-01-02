import { useEffect, useState } from "react";
import {
  CheckCircle,
  Database,
  FolderPlus,
  HardDrives,
  Info,
  MagnifyingGlass,
  Scan,
  SplitHorizontal,
  Trash,
  Warning,
  WarningCircle,
} from "@phosphor-icons/react";
import type { SearchComparisonResult } from "../types/diagnostics";
import { formatCount, formatDuration, formatTimestamp } from "../lib/format";
import { VerificationBadge } from "../components/Badges";
import { ComparisonSpectrum, StatTile } from "../components/Visuals";
import { CopyPathButton } from "../components/Interactive";
import { CountUp, DecryptedText, Magnet, ShinyText } from "../components/ReactBits";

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
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="page-eyebrow">
            <Scan size={13} weight="fill" />
            <ShinyText tone="blue" speed={4}>
              04 / DIFF
            </ShinyText>
          </div>
          <h1 className="page-title">
            <DecryptedText text="Search Investigation" animateOnHover />
          </h1>
          <p className="page-subtitle">
            Compare direct filesystem discovery against Windows Search (SystemIndex) for your selected folders. Differences are explained with verified disk state without assuming index corruption.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn"
            onClick={onAddFolders}
            disabled={loading}
          >
            <FolderPlus size={16} weight="duotone" />
            Add Folders ({selectedFolders.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="banner banner-err">
          <WarningCircle size={17} weight="fill" />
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
              placeholder="Enter a file or folder name fragment (e.g. report, invoice, .pdf)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              aria-label="Search query"
            />
          </div>
          <Magnet strength={0.18}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !query.trim() || selectedFolders.length === 0}
            >
              <MagnifyingGlass
                size={16}
                weight="bold"
                className={loading ? "spin" : ""}
              />
              {loading ? "Comparing…" : "Compare Results"}
            </button>
          </Magnet>
        </form>

        {selectedFolders.length === 0 ? (
          <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--yellow)" }}>
            Select at least one folder before running a comparison.
          </div>
        ) : (
          <div style={{ marginTop: 14 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
              }}
            >
              <span className="kpi-label">Scoped Folders ({selectedFolders.length})</span>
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
                  <span className="mono" style={{ color: "var(--text-primary)" }}>
                    {folder}
                  </span>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <CopyPathButton value={folder} />
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => onRemoveFolder(folder)}
                      disabled={loading}
                      title={`Remove ${folder}`}
                      aria-label={`Remove ${folder}`}
                    >
                      <Trash size={15} weight="duotone" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {comparison && (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
              padding: "11px 15px",
              borderRadius: "var(--radius-panel)",
              background: "var(--bg-inset)",
              border: "1px solid var(--border)",
            }}
          >
            <span className="mono" style={{ color: "var(--chrome-silver)", fontSize: 11.5, fontWeight: 500 }}>
              Investigation ran: {formatTimestamp(comparison.investigated_at)}
            </span>
            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
              Separate operation from Folder Audit — may reflect a newer or different state.
            </span>
          </div>

          <div className="card">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <SplitHorizontal size={18} weight="duotone" color="var(--violet)" />
                <h2 className="card-title">
                  Discrepancy Spectrum for &ldquo;{comparison.query}&rdquo;
                </h2>
              </div>
              <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                {formatDuration(comparison.duration_ms)}
              </span>
            </div>
            <ComparisonSpectrum
              segments={[
                {
                  label: "Only in Filesystem",
                  count: comparison.only_in_filesystem.length,
                  color: "#FBBF24",
                },
                {
                  label: "In Both Sets",
                  count: comparison.in_both.length,
                  color: "#34D399",
                },
                {
                  label: "Only in Windows Search",
                  count: comparison.only_in_windows_search.length,
                  color: "#A5B4FC",
                },
              ]}
            />
          </div>

          <div className="kpi-grid" style={{ marginBottom: 0 }}>
            <StatTile
              label="Direct Filesystem"
              tone="blue"
              icon={<HardDrives size={16} weight="duotone" />}
              value={
                <>
                  {formatCount(comparison.filesystem_matches.length)}
                  {comparison.filesystem_truncated ? "+" : ""}
                </>
              }
              note={`Duration: ${formatDuration(comparison.duration_ms)}`}
            />
            <StatTile
              label="Windows Search"
              tone="yellow"
              icon={<Database size={16} weight="duotone" />}
              value={
                comparison.windows_search_available
                  ? formatCount(comparison.windows_search_matches.length)
                  : "Unavailable"
              }
              muted={!comparison.windows_search_available}
              note={comparison.windows_search_status_note}
            />
            <StatTile
              label="Only in Filesystem"
              tone={comparison.only_in_filesystem.length > 0 ? "yellow" : "mint"}
              icon={<Warning size={16} weight="duotone" />}
              value={<CountUp value={comparison.only_in_filesystem.length} formatter={formatCount} />}
              note="Candidates for further review"
            />
            <StatTile
              label="In Both Sets"
              tone="mint"
              icon={<CheckCircle size={16} weight="duotone" />}
              value={<CountUp value={comparison.in_both.length} formatter={formatCount} />}
              note="Confirmed overlap"
            />
            <StatTile
              label="Only in Windows Search"
              tone={comparison.only_in_windows_search.length > 0 ? "violet" : "mint"}
              icon={<Scan size={16} weight="duotone" />}
              value={<CountUp value={comparison.only_in_windows_search.length} formatter={formatCount} />}
              note="Disk state checked automatically"
            />
          </div>

          <div className="card">
            <div className="card-header">
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${tab === "only_fs" ? "active" : ""}`}
                  onClick={() => setTab("only_fs")}
                >
                  Only in Filesystem ({comparison.only_in_filesystem.length})
                </button>
                <button
                  type="button"
                  className={`tab-btn ${tab === "both" ? "active" : ""}`}
                  onClick={() => setTab("both")}
                >
                  In Both ({comparison.in_both.length})
                </button>
                <button
                  type="button"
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
                  Switch tabs to inspect other comparison results for &ldquo;{comparison.query}&rdquo;.
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Path</th>
                      <th>Explanation</th>
                      <th>Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeItems.map((item) => (
                      <tr key={item.path}>
                        <td
                          style={{
                            color: "var(--text-primary)",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.file_name}
                        </td>
                        <td className="mono">
                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              justifyContent: "space-between",
                              gap: 8,
                            }}
                          >
                            <span>{item.path}</span>
                            <CopyPathButton value={item.path} />
                          </div>
                        </td>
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

          <div className="banner banner-cyan">
            <Info size={17} weight="duotone" />
            <div>
              <strong style={{ color: "var(--text-primary)" }}>Comparison limitations</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {comparison.limitations.map((lim, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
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
