export type VerificationLevel = "verified" | "inferred" | "unavailable";

export type AuditStatus = "completed" | "cancelled" | "completed_with_errors";

export type InaccessibleReason =
  | "permission_denied"
  | "not_found"
  | "io_error"
  | "skipped_reparse_point";

export interface InaccessibleEntry {
  path: string;
  reason: InaccessibleReason;
  detail: string;
  os_error_code: number | null;
}

export type CoverageState =
  | "rule_includes_parent"
  | "rule_excludes_path"
  | "outside_inspected_rules"
  | "unavailable";

export interface FolderIndexCoverage {
  state: CoverageState;
  verification: VerificationLevel;
  matched_rule: string | null;
  explanation: string;
}

export interface FolderAuditSummary {
  root_path: string;
  folders_inspected: number;
  files_discovered: number;
  inaccessible_count: number;
  skipped_reparse_points: number;
  duration_ms: number;
  coverage: FolderIndexCoverage;
}

export interface AuditResult {
  audit_id: string;
  started_at: string;
  completed_at: string;
  status: AuditStatus;
  inspected_roots: string[];
  total_folders_inspected: number;
  total_files_discovered: number;
  total_inaccessible: number;
  total_skipped_reparse_points: number;
  duration_ms: number;
  root_summaries: FolderAuditSummary[];
  inaccessible_entries: InaccessibleEntry[];
  errors: string[];
}

export interface AuditProgressEvent {
  audit_id: string;
  current_path: string;
  folders_inspected: number;
  files_discovered: number;
  inaccessible_count: number;
  elapsed_ms: number;
}

export type ServiceState =
  | "running"
  | "stopped"
  | "start_pending"
  | "stop_pending"
  | "paused"
  | "pause_pending"
  | "continue_pending"
  | "unknown"
  | "unavailable";

export interface ServiceDiagnostics {
  service_name: string;
  state: ServiceState;
  start_type: string | null;
  verification: VerificationLevel;
  detail: string;
  os_error_code: number | null;
}

export type RuleKind = "include" | "exclude" | "unknown";

export interface IndexScopeRule {
  path: string;
  raw_url: string;
  rule_kind: RuleKind;
  is_default: boolean | null;
  source: string;
}

export interface WindowsSearchDiagnostics {
  checked_at: string;
  platform_supported: boolean;
  service: ServiceDiagnostics;
  scope_rules_verification: VerificationLevel;
  scope_rules: IndexScopeRule[];
  scope_rules_note: string;
  limitations: string[];
  errors: string[];
}

export interface ComparisonItem {
  path: string;
  file_name: string;
  in_filesystem: boolean;
  in_windows_search: boolean;
  likely_explanation: string;
  confidence: VerificationLevel;
}

export interface SearchComparisonResult {
  investigated_at: string;
  query: string;
  roots: string[];
  filesystem_matches: string[];
  filesystem_truncated: boolean;
  windows_search_available: boolean;
  windows_search_status_note: string;
  windows_search_matches: string[];
  only_in_filesystem: ComparisonItem[];
  only_in_windows_search: ComparisonItem[];
  in_both: ComparisonItem[];
  limitations: string[];
  duration_ms: number;
}

export type RecommendationSeverity = "high" | "medium" | "info";

export interface Recommendation {
  id: string;
  severity: RecommendationSeverity;
  title: string;
  summary: string;
  affected_locations: string[];
  verification: VerificationLevel;
  evidence: string;
  suggested_action: string;
}

export interface ActivityItem {
  id: string;
  timestamp: string;
  category: string;
  message: string;
  status: string;
}

export type NavSection =
  | "dashboard"
  | "audit"
  | "search-service"
  | "investigation"
  | "recommendations"
  | "reports";
