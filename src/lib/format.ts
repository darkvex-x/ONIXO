import type {
  AuditStatus,
  CoverageState,
  InaccessibleReason,
  ServiceState,
} from "../types/diagnostics";

export function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function auditStatusLabel(status: AuditStatus): string {
  switch (status) {
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    case "completed_with_errors":
      return "Completed with issues";
  }
}

export function serviceStateLabel(state: ServiceState): string {
  switch (state) {
    case "running":
      return "Running";
    case "stopped":
      return "Stopped";
    case "start_pending":
      return "Starting";
    case "stop_pending":
      return "Stopping";
    case "paused":
      return "Paused";
    case "pause_pending":
      return "Pausing";
    case "continue_pending":
      return "Resuming";
    case "unavailable":
      return "Unavailable";
    case "unknown":
      return "Unknown";
  }
}

export function coverageLabel(state: CoverageState): string {
  switch (state) {
    case "rule_includes_parent":
      return "Include rule matched";
    case "rule_excludes_path":
      return "Exclude rule matched";
    case "outside_inspected_rules":
      return "Outside inspected rules";
    case "unavailable":
      return "Coverage unavailable";
  }
}

export function inaccessibleReasonLabel(reason: InaccessibleReason): string {
  switch (reason) {
    case "permission_denied":
      return "Permission denied";
    case "not_found":
      return "Not found";
    case "io_error":
      return "I/O error";
    case "skipped_reparse_point":
      return "Reparse point skipped";
  }
}
