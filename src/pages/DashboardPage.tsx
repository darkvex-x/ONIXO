import {
  ArrowRight,
  ArrowsClockwise,
  Database,
  FileCode,
  FileText,
  FolderOpen,
  Folders,
  Lightning,
  Pulse,
  Scan,
  ShieldCheck,
  ShieldSlash,
  ShieldWarning,
  Warning,
} from "@phosphor-icons/react";
import type {
  ActivityItem,
  AuditResult,
  NavSection,
  Recommendation,
  WindowsSearchDiagnostics,
} from "../types/diagnostics";
import { BRAND } from "../lib/brand";
import {
  formatCount,
  formatDuration,
  formatTimestamp,
  serviceStateLabel,
} from "../lib/format";
import {
  AuditStatusBadge,
  ServiceStateBadge,
  VerificationBadge,
} from "../components/Badges";
import { CoverageRing, StatTile } from "../components/Visuals";
import { SpotlightCard } from "../components/Interactive";
import {
  BlurText,
  CountUp,
  DecryptedText,
  GlareHover,
  Magnet,
  ShinyText,
  StarBorder,
  TiltedCard,
} from "../components/ReactBits";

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
  const includeCount =
    windowsSearch?.scope_rules.filter((r) => r.rule_kind === "include").length ?? 0;
  const excludeCount =
    windowsSearch?.scope_rules.filter((r) => r.rule_kind === "exclude").length ?? 0;

  const healthColor = !windowsSearch
    ? "#525866"
    : windowsSearch.service.state === "running"
      ? "#34D399"
      : windowsSearch.service.state === "stopped" || windowsSearch.service.state === "paused"
        ? "#F87171"
        : "#FBBF24";

  const statusDotColor = (status: string) =>
    status === "ok"
      ? "var(--mint)"
      : status === "warn"
        ? "var(--yellow)"
        : "var(--blue)";

  return (
    <div>
      <StarBorder color="rgba(255,255,255,0.2)" secondaryColor="rgba(184,191,201,0.16)" speed={7.5} className="hero-star-shell">
        <GlareHover glareColor="rgba(255, 255, 255, 0.08)" className="hero-glare-shell">
          <SpotlightCard className="hero-panel morph-liquid" glowColor="rgba(255, 255, 255, 0.08)">
            <span className="hero-bracket tl" aria-hidden="true" />
            <span className="hero-bracket tr" aria-hidden="true" />
            <span className="hero-bracket bl" aria-hidden="true" />
            <span className="hero-bracket br" aria-hidden="true" />
            <div className="hero-grid">
              <div>
                <div className="page-eyebrow">
                  <Lightning size={13} weight="fill" />
                  <ShinyText tone="silver" speed={5}>
                    01 / COMMAND CENTRE
                  </ShinyText>
                </div>
                <h1 className="hero-title">
                  <DecryptedText text={`${BRAND.name} Diagnostics`} animateOnHover />
                </h1>
                <p className="hero-desc">
                  <BlurText text={BRAND.promise} delayStep={28} />
                </p>
                <div className="header-actions">
                  <Magnet strength={0.2}>
                    <button
                      type="button"
                      className="btn btn-primary btn-audit-hero"
                      onClick={() => onNavigate("audit")}
                    >
                      <FolderOpen size={16} weight="bold" />
                      Run Folder Audit
                    </button>
                  </Magnet>
                  <Magnet strength={0.16}>
                    <button
                      type="button"
                      className="btn"
                      onClick={onRefreshService}
                      disabled={checkingService}
                    >
                      <ArrowsClockwise
                        size={16}
                        weight="duotone"
                        className={checkingService ? "spin" : ""}
                      />
                      {checkingService ? "Checking WSearch..." : "Check WSearch"}
                    </button>
                  </Magnet>
                </div>
              </div>

              <div className="hero-health-box morph-neu">
            <div className="ring-radar-wrap">
              <CoverageRing
                size={90}
                strokeWidth={9}
                segments={
                  windowsSearch && windowsSearch.scope_rules.length > 0
                    ? [
                        { value: includeCount, color: "#34D399" },
                        { value: excludeCount, color: "#FBBF24" },
                      ]
                    : [{ value: 1, color: healthColor }]
                }
                centerLabel={
                  windowsSearch
                    ? windowsSearch.scope_rules.length > 0
                      ? `${windowsSearch.scope_rules.length}`
                      : "—"
                    : "?"
                }
                centerSub={
                  windowsSearch
                    ? windowsSearch.scope_rules.length > 0
                      ? "rules"
                      : "status"
                    : "idle"
                }
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="kpi-label" style={{ marginBottom: 6 }}>
                Windows Search Status
              </div>
              {windowsSearch ? (
                <>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                    <ServiceStateBadge state={windowsSearch.service.state} />
                    <VerificationBadge level={windowsSearch.service.verification} />
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    {windowsSearch.service.start_type
                      ? `Start type: ${windowsSearch.service.start_type}`
                      : serviceStateLabel(windowsSearch.service.state)}
                    {windowsSearch.scope_rules.length > 0 && (
                      <>
                        {" · "}
                        <span style={{ color: "var(--mint)", fontWeight: 700 }}>
                          {includeCount} include
                        </span>
                        {" / "}
                        <span style={{ color: "var(--yellow)", fontWeight: 700 }}>
                          {excludeCount} exclude
                        </span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                  Live service state has not been checked yet. Click{" "}
                  <strong style={{ color: "var(--text-primary)" }}>Check WSearch</strong> to query SCM &amp; rules.
                </div>
              )}
            </div>
          </div>
            </div>
          </SpotlightCard>
        </GlareHover>
      </StarBorder>

      <div className="kpi-grid">
        <StatTile
          label="Last Audit"
          tone={
            !audit
              ? "violet"
              : audit.status === "completed"
                ? "mint"
                : audit.status === "completed_with_errors"
                  ? "yellow"
                  : "blue"
          }
          icon={<FolderOpen size={16} weight="duotone" />}
          value={audit ? <AuditStatusBadge status={audit.status} /> : "No audit yet"}
          muted={!audit}
          note={
            audit
              ? `${formatDuration(audit.duration_ms)} across ${audit.inspected_roots.length} root(s)`
              : "Select folders to start a safe scan."
          }
        />

        <StatTile
          label="Folders Inspected"
          tone="yellow"
          icon={<Folders size={16} weight="duotone" />}
          value={
            audit ? (
              <CountUp value={audit.total_folders_inspected} formatter={formatCount} />
            ) : (
              "—"
            )
          }
          muted={!audit}
          note={
            audit
              ? `${formatCount(audit.total_skipped_reparse_points)} reparse point(s) skipped`
              : "Verified only after an audit runs."
          }
        />

        <StatTile
          label="Files Discovered"
          tone="blue"
          icon={<FileText size={16} weight="duotone" />}
          value={
            audit ? (
              <CountUp value={audit.total_files_discovered} formatter={formatCount} />
            ) : (
              "—"
            )
          }
          muted={!audit}
          note={audit ? "Direct non-destructive scan" : "No files scanned yet."}
        />

        <StatTile
          label="Inaccessible"
          tone={!audit ? "neutral" : audit.total_inaccessible > 0 ? "red" : "mint"}
          icon={
            !audit ? (
              <ShieldWarning size={16} weight="duotone" />
            ) : (
              <ShieldSlash size={16} weight="duotone" />
            )
          }
          value={
            audit ? (
              <CountUp value={audit.total_inaccessible} formatter={formatCount} />
            ) : (
              "—"
            )
          }
          muted={!audit}
          note={
            audit
              ? "Confirmed permission or I/O errors"
              : "No errors recorded yet."
          }
        />
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Diagnostic Activity</h2>
            <Pulse size={18} weight="duotone" color="var(--chrome-silver)" />
          </div>
          {activity.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon-orb">
                <Pulse size={24} weight="duotone" />
              </div>
              <div className="empty-state-title">No diagnostic activity yet</div>
              <div className="empty-state-desc">
                {BRAND.name} never fabricates metrics or scans your disk automatically.
                Run a Windows Search check or audit selected folders to populate live findings here.
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate("audit")}
              >
                Choose folders to audit
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          ) : (
            <div className="activity-list">
              {activity.slice(0, 8).map((item) => (
                <div key={item.id} className="activity-item">
                  <div style={{ display: "flex", gap: 10 }}>
                    <span
                      className="activity-dot"
                      style={{ background: statusDotColor(item.status) }}
                    />
                    <div>
                      <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>
                        {item.category}
                      </div>
                      <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>
                        {item.message}
                      </div>
                    </div>
                  </div>
                  <div
                    className="mono"
                    style={{ color: "var(--text-muted)", fontSize: 10.5, flexShrink: 0 }}
                  >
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
              <Warning size={18} weight="fill" color="var(--yellow)" />
            ) : (
              <ShieldCheck size={18} weight="duotone" color="var(--mint)" />
            )}
          </div>
          {recommendations.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon-orb" style={{ color: "var(--mint)" }}>
                <ShieldCheck size={24} weight="duotone" />
              </div>
              <div className="empty-state-title">No confirmed issues to report</div>
              <div className="empty-state-desc">
                Recommendations appear strictly when verified diagnostics or inferred rule checks identify a potential issue.
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("search-service")}
              >
                Inspect Windows Search
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          ) : (
            <div className="activity-list">
              {recommendations.slice(0, 4).map((rec) => (
                <div key={rec.id} className="activity-item">
                  <div>
                    <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>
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
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onNavigate("recommendations")}
                >
                  View all {recommendations.length} recommendation(s)
                  <ArrowRight size={14} weight="bold" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="shortcuts-grid">
        <TiltedCard maxTilt={5} scale={1.02} className="rb-tilt-shell">
          <GlareHover glareColor="rgba(255, 255, 255, 0.08)">
            <button
              type="button"
              className="shortcut-card morph-bento accent-yellow"
              onClick={() => onNavigate("search-service")}
            >
              <span
                className="stat-icon-well morph-clay"
                style={{
                  color: "var(--chrome-silver)",
                  background: "rgba(255, 255, 255, 0.08)",
                  borderColor: "rgba(255, 255, 255, 0.18)",
                }}
              >
                <Database size={16} weight="duotone" />
              </span>
              <div>
                <div className="shortcut-index">03 / WSEARCH</div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Windows Search</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Service &amp; scope rules
                </div>
              </div>
              <ArrowRight size={15} weight="bold" className="shortcut-arrow" />
            </button>
          </GlareHover>
        </TiltedCard>

        <TiltedCard maxTilt={5} scale={1.02} className="rb-tilt-shell">
          <GlareHover glareColor="rgba(255, 255, 255, 0.08)">
            <button
              type="button"
              className="shortcut-card morph-bento accent-blue"
              onClick={() => onNavigate("investigation")}
            >
              <span
                className="stat-icon-well morph-clay"
                style={{
                  color: "var(--violet)",
                  background: "var(--violet-dim)",
                  borderColor: "var(--violet-edge)",
                }}
              >
                <Scan size={16} weight="duotone" />
              </span>
              <div>
                <div className="shortcut-index">04 / DIFF</div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Investigation</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Compare disk vs index
                </div>
              </div>
              <ArrowRight size={15} weight="bold" className="shortcut-arrow" />
            </button>
          </GlareHover>
        </TiltedCard>

        <TiltedCard maxTilt={5} scale={1.02} className="rb-tilt-shell">
          <GlareHover glareColor="rgba(255, 255, 255, 0.08)">
            <button
              type="button"
              className="shortcut-card morph-bento accent-mint"
              onClick={() => onNavigate("reports")}
            >
              <span
                className="stat-icon-well morph-clay"
                style={{
                  color: "var(--mint)",
                  background: "var(--mint-dim)",
                  borderColor: "var(--mint-edge)",
                }}
              >
                <FileCode size={16} weight="duotone" />
              </span>
              <div>
                <div className="shortcut-index">06 / EXPORT</div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Reports</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Export redacted JSON
                </div>
              </div>
              <ArrowRight size={15} weight="bold" className="shortcut-arrow" />
            </button>
          </GlareHover>
        </TiltedCard>
      </div>
    </div>
  );
}
