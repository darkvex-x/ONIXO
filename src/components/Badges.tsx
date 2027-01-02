import type {
  AuditStatus,
  CoverageState,
  RecommendationSeverity,
  ServiceState,
  VerificationLevel,
} from "../types/diagnostics";
import { auditStatusLabel, coverageLabel, serviceStateLabel } from "../lib/format";

export function VerificationBadge({ level }: { level: VerificationLevel }) {
  const cls =
    level === "verified"
      ? "badge badge-ok"
      : level === "inferred"
        ? "badge badge-info"
        : "badge badge-warn";
  const label =
    level === "verified"
      ? "Verified"
      : level === "inferred"
        ? "Inferred"
        : "Unavailable";
  return (
    <span className={cls}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function AuditStatusBadge({ status }: { status: AuditStatus }) {
  const cls =
    status === "completed"
      ? "badge badge-ok"
      : status === "completed_with_errors"
        ? "badge badge-warn"
        : "badge badge-blue";
  return (
    <span className={cls}>
      <span className="badge-dot" aria-hidden="true" />
      {auditStatusLabel(status)}
    </span>
  );
}

export function ServiceStateBadge({ state }: { state: ServiceState }) {
  const cls =
    state === "running"
      ? "badge badge-ok"
      : state === "stopped" || state === "paused"
        ? "badge badge-err"
        : state === "unavailable"
          ? "badge badge-warn"
          : "badge badge-accent";
  return (
    <span className={cls}>
      <span className="badge-dot" aria-hidden="true" />
      {serviceStateLabel(state)}
    </span>
  );
}

export function CoverageBadge({ state }: { state: CoverageState }) {
  const cls =
    state === "rule_includes_parent"
      ? "badge badge-accent"
      : state === "rule_excludes_path"
        ? "badge badge-warn"
        : state === "outside_inspected_rules"
          ? "badge badge-info"
          : "badge";
  return <span className={cls}>{coverageLabel(state)}</span>;
}

export function SeverityBadge({ severity }: { severity: RecommendationSeverity }) {
  const cls =
    severity === "high"
      ? "badge badge-err"
      : severity === "medium"
        ? "badge badge-warn"
        : "badge badge-accent";
  const label =
    severity === "high" ? "High Priority" : severity === "medium" ? "Attention" : "Advisory";
  return (
    <span className={cls}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
