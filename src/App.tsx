import { useCallback, useEffect, useState } from "react";
import {
  Database,
  FileJson,
  FolderSearch,
  LayoutDashboard,
  Lightbulb,
  SearchCode,
  ScanSearch,
} from "lucide-react";
import type {
  ActivityItem,
  AuditProgressEvent,
  AuditResult,
  NavSection,
  Recommendation,
  SearchComparisonResult,
  WindowsSearchDiagnostics,
} from "./types/diagnostics";
import { BRAND } from "./lib/brand";
import {
  cancelFolderAudit,
  checkWindowsSearch,
  exportAuditReport,
  getActivityLog,
  getRecommendations,
  onAuditProgress,
  pickFolders,
  pickReportSavePath,
  runSearchInvestigation,
  startFolderAudit,
} from "./lib/api";
import { DashboardPage } from "./pages/DashboardPage";
import { FolderAuditPage } from "./pages/FolderAuditPage";
import { WindowsSearchPage } from "./pages/WindowsSearchPage";
import { InvestigationPage } from "./pages/InvestigationPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { ReportsPage } from "./pages/ReportsPage";

function extractError(err: unknown): string {
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  return "An unexpected diagnostic error occurred.";
}

export function App() {
  const [section, setSection] = useState<NavSection>("dashboard");
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);

  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditProgress, setAuditProgress] = useState<AuditProgressEvent | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [windowsSearch, setWindowsSearch] = useState<WindowsSearchDiagnostics | null>(null);
  const [checkingService, setCheckingService] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [comparison, setComparison] = useState<SearchComparisonResult | null>(null);
  const [investigating, setInvestigating] = useState(false);
  const [investigationError, setInvestigationError] = useState<string | null>(null);

  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);

  const [exporting, setExporting] = useState(false);
  const [redactReportPaths, setRedactReportPaths] = useState(false);
  const [lastExportPath, setLastExportPath] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const refreshDerivedState = useCallback(async () => {
    try {
      const [recs, act] = await Promise.all([getRecommendations(), getActivityLog()]);
      setRecommendations(recs);
      setActivity(act);
    } catch {
      // Ignore if running outside Tauri runtime (e.g. unit preview)
    }
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    onAuditProgress((evt) => setAuditProgress(evt))
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Ignore if event bridge unavailable
      });

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleCheckService = useCallback(async () => {
    setCheckingService(true);
    setServiceError(null);
    try {
      const diag = await checkWindowsSearch();
      setWindowsSearch(diag);
      await refreshDerivedState();
    } catch (err) {
      setServiceError(extractError(err));
    } finally {
      setCheckingService(false);
    }
  }, [refreshDerivedState]);

  const handleAddFolders = useCallback(async (multiple: boolean) => {
    try {
      const picked = await pickFolders(multiple);
      if (picked.length === 0) return;
      setSelectedFolders((prev) => {
        const next = [...prev];
        for (const p of picked) {
          if (!next.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
            next.push(p);
          }
        }
        return next;
      });
    } catch (err) {
      setAuditError(extractError(err));
    }
  }, []);

  const handleRemoveFolder = useCallback((target: string) => {
    setSelectedFolders((prev) => prev.filter((p) => p !== target));
  }, []);

  const handleStartAudit = useCallback(async () => {
    if (selectedFolders.length === 0 || isAuditing) return;
    setIsAuditing(true);
    setAuditError(null);
    setAuditProgress(null);
    try {
      const res = await startFolderAudit(selectedFolders);
      setAudit(res);
      // Sync service diagnostics only if not yet loaded (backend populates cache on first audit)
      if (!windowsSearch) {
        try {
          const ws = await checkWindowsSearch();
          setWindowsSearch(ws);
        } catch {
          // Service check failure is surfaced separately if user opens that tab
        }
      }
      await refreshDerivedState();
    } catch (err) {
      setAuditError(extractError(err));
    } finally {
      setIsAuditing(false);
    }
  }, [selectedFolders, isAuditing, windowsSearch, refreshDerivedState]);

  const handleCancelAudit = useCallback(async () => {
    try {
      await cancelFolderAudit();
    } catch (err) {
      setAuditError(extractError(err));
    }
  }, []);

  const handleRunInvestigation = useCallback(
    async (query: string) => {
      if (selectedFolders.length === 0 || !query.trim()) return;
      setInvestigating(true);
      setInvestigationError(null);
      try {
        const res = await runSearchInvestigation(selectedFolders, query);
        setComparison(res);
        await refreshDerivedState();
      } catch (err) {
        setInvestigationError(extractError(err));
      } finally {
        setInvestigating(false);
      }
    },
    [selectedFolders, refreshDerivedState]
  );

  const handleExportReport = useCallback(async () => {
    setExportError(null);
    setLastExportPath(null);
    try {
      const target = await pickReportSavePath();
      if (!target) return;
      setExporting(true);
      const savedPath = await exportAuditReport(target, redactReportPaths);
      setLastExportPath(savedPath);
      await refreshDerivedState();
    } catch (err) {
      setExportError(extractError(err));
    } finally {
      setExporting(false);
    }
  }, [redactReportPaths, refreshDerivedState]);

  const highWarnCount = recommendations.filter(
    (r) => r.severity === "high" || r.severity === "medium"
  ).length;

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeWarn?: boolean;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    {
      id: "audit",
      label: "Folder Audit",
      icon: FolderSearch,
      badge: selectedFolders.length > 0 ? selectedFolders.length : undefined,
    },
    { id: "search-service", label: "Windows Search", icon: Database },
    { id: "investigation", label: "Investigation", icon: SearchCode },
    {
      id: "recommendations",
      label: "Recommendations",
      icon: Lightbulb,
      badge: recommendations.length > 0 ? recommendations.length : undefined,
      badgeWarn: highWarnCount > 0,
    },
    { id: "reports", label: "Reports", icon: FileJson },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <ScanSearch size={17} />
          </div>
          <div>
            <div className="brand-title">{BRAND.name}</div>
            <div className="brand-subtitle">{BRAND.tagline}</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                className={`nav-btn ${active ? "active" : ""}`}
                onClick={() => setSection(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className={`nav-badge ${item.badgeWarn ? "warn" : ""}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="local-indicator">
            <span className="local-dot" />
            <span>Local-only diagnostics</span>
          </div>
          <div>v{BRAND.version} · No telemetry</div>
        </div>
      </aside>

      <main className="main-content">
        {section === "dashboard" && (
          <DashboardPage
            audit={audit}
            windowsSearch={windowsSearch}
            recommendations={recommendations}
            activity={activity}
            checkingService={checkingService}
            onRefreshService={handleCheckService}
            onNavigate={setSection}
          />
        )}

        {section === "audit" && (
          <FolderAuditPage
            selectedFolders={selectedFolders}
            onAddFolders={handleAddFolders}
            onRemoveFolder={handleRemoveFolder}
            onClearFolders={() => setSelectedFolders([])}
            isAuditing={isAuditing}
            progress={auditProgress}
            audit={audit}
            error={auditError}
            onStartAudit={handleStartAudit}
            onCancelAudit={handleCancelAudit}
          />
        )}

        {section === "search-service" && (
          <WindowsSearchPage
            diagnostics={windowsSearch}
            loading={checkingService}
            error={serviceError}
            onRefresh={handleCheckService}
          />
        )}

        {section === "investigation" && (
          <InvestigationPage
            selectedFolders={selectedFolders}
            onAddFolders={() => handleAddFolders(true)}
            onRemoveFolder={handleRemoveFolder}
            onClearFolders={() => setSelectedFolders([])}
            comparison={comparison}
            loading={investigating}
            error={investigationError}
            onRunInvestigation={handleRunInvestigation}
          />
        )}

        {section === "recommendations" && (
          <RecommendationsPage recommendations={recommendations} />
        )}

        {section === "reports" && (
          <ReportsPage
            audit={audit}
            windowsSearch={windowsSearch}
            comparison={comparison}
            recommendations={recommendations}
            exporting={exporting}
            redactPaths={redactReportPaths}
            onToggleRedactPaths={setRedactReportPaths}
            lastExportPath={lastExportPath}
            exportError={exportError}
            onExport={handleExportReport}
          />
        )}
      </main>
    </div>
  );
}

export default App;
