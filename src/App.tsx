import { useCallback, useEffect, useState } from "react";
import {
  ArrowsClockwise,
  Database,
  FileCode,
  FolderOpen,
  Lightbulb,
  Scan,
  SquaresFour,
} from "@phosphor-icons/react";
import { FloatingDock, type DockNavItem } from "./components/FloatingDock";
import { KebaBaseMark } from "./components/KebaBaseMark";
import { QuickJumpModal, type QuickAction } from "./components/Interactive";
import { AuroraBackdrop, ClickSpark } from "./components/ReactBits";
import { InkBackdrop } from "./components/InkBackdrop";
import type {
  ActivityItem,
  AuditProgressEvent,
  AuditResult,
  NavSection,
  Recommendation,
  SearchComparisonResult,
  WindowsSearchDiagnostics,
} from "./types/diagnostics";
import { serviceStateLabel } from "./lib/format";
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

  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: NavSection;
      index: string;
      label: string;
      icon: typeof SquaresFour;
      badge?: number;
      badgeWarn?: boolean;
    }>;
  }> = [
    {
      heading: "Command",
      items: [{ id: "dashboard", index: "01", label: "Dashboard", icon: SquaresFour }],
    },
    {
      heading: "Diagnose",
      items: [
        {
          id: "audit",
          index: "02",
          label: "Folder Audit",
          icon: FolderOpen,
          badge: selectedFolders.length > 0 ? selectedFolders.length : undefined,
        },
        { id: "search-service", index: "03", label: "Windows Search", icon: Database },
        { id: "investigation", index: "04", label: "Investigation", icon: Scan },
      ],
    },
    {
      heading: "Output",
      items: [
        {
          id: "recommendations",
          index: "05",
          label: "Recommendations",
          icon: Lightbulb,
          badge: recommendations.length > 0 ? recommendations.length : undefined,
          badgeWarn: highWarnCount > 0,
        },
        { id: "reports", index: "06", label: "Reports", icon: FileCode },
      ],
    },
  ];

  const serviceDotClass = !windowsSearch
    ? "local-dot muted"
    : windowsSearch.service.state === "running"
      ? "local-dot"
      : windowsSearch.service.state === "stopped" || windowsSearch.service.state === "paused"
        ? "local-dot err"
        : "local-dot warn";

  const quickActions: QuickAction[] = [
    {
      id: "nav-dashboard",
      label: "Dashboard",
      description: "Command centre & live health overview",
      group: "01",
      icon: <SquaresFour size={16} weight="duotone" />,
      run: () => setSection("dashboard"),
    },
    {
      id: "nav-audit",
      label: "Folder Audit",
      description: "Enumerate folders & check permissions",
      group: "02",
      icon: <FolderOpen size={16} weight="duotone" />,
      run: () => setSection("audit"),
    },
    {
      id: "nav-search",
      label: "Windows Search",
      description: "Inspect WSearch service & scope rules",
      group: "03",
      icon: <Database size={16} weight="duotone" />,
      run: () => setSection("search-service"),
    },
    {
      id: "nav-investigation",
      label: "Investigation",
      description: "Compare disk vs SystemIndex results",
      group: "04",
      icon: <Scan size={16} weight="duotone" />,
      run: () => setSection("investigation"),
    },
    {
      id: "nav-recommendations",
      label: "Recommendations",
      description: "Evidence-backed non-destructive guidance",
      group: "05",
      icon: <Lightbulb size={16} weight="duotone" />,
      run: () => setSection("recommendations"),
    },
    {
      id: "nav-reports",
      label: "Reports",
      description: "Export local or redacted JSON snapshot",
      group: "06",
      icon: <FileCode size={16} weight="duotone" />,
      run: () => setSection("reports"),
    },
    {
      id: "action-check-ws",
      label: "Check WSearch Now",
      description: "Query live Windows Search service & rules",
      group: "RUN",
      icon: <ArrowsClockwise size={16} weight="duotone" />,
      run: () => {
        setSection("search-service");
        void handleCheckService();
      },
    },
  ];

  const dockItems: DockNavItem[] = navGroups.flatMap((group) => group.items);

  return (
    <div className="app-shell">
      <AuroraBackdrop />
      <InkBackdrop />
      <ClickSpark />
      <div className="left-rail-column">
        <button
          type="button"
          className="corner-logo-btn"
          onClick={() => setSection("dashboard")}
          title="KEBABASE — See clearly. Verify confidently."
          aria-label="KEBABASE Home"
        >
          <KebaBaseMark size={58} />
        </button>

        <FloatingDock
          items={dockItems}
          activeSection={section}
          onSelect={setSection}
          onOpenQuickJump={() => setCmdOpen(true)}
          serviceStatusLabel={
            windowsSearch ? serviceStateLabel(windowsSearch.service.state) : "Unchecked"
          }
          serviceDotClass={serviceDotClass}
        />
      </div>

      <main className="main-content">
        <div key={section} className="page-view">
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
        </div>
      </main>

      <QuickJumpModal
        open={cmdOpen}
        actions={quickActions}
        onClose={() => setCmdOpen(false)}
      />
    </div>
  );
}

export default App;
