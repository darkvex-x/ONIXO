use serde::{Deserialize, Serialize};

pub const APP_NAME: &str = "FindProof";
pub const REPORT_SCHEMA_VERSION: &str = "1.0.0";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum VerificationLevel {
    Verified,
    Inferred,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AuditStatus {
    Completed,
    Cancelled,
    CompletedWithErrors,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum InaccessibleReason {
    PermissionDenied,
    NotFound,
    IoError,
    SkippedReparsePoint,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InaccessibleEntry {
    pub path: String,
    pub reason: InaccessibleReason,
    pub detail: String,
    pub os_error_code: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FolderAuditSummary {
    pub root_path: String,
    pub folders_inspected: u64,
    pub files_discovered: u64,
    pub inaccessible_count: u64,
    pub skipped_reparse_points: u64,
    pub duration_ms: u64,
    pub coverage: FolderIndexCoverage,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CoverageState {
    RuleIncludesParent,
    RuleExcludesPath,
    OutsideInspectedRules,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FolderIndexCoverage {
    pub state: CoverageState,
    pub verification: VerificationLevel,
    pub matched_rule: Option<String>,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditResult {
    pub audit_id: String,
    pub started_at: String,
    pub completed_at: String,
    pub status: AuditStatus,
    pub inspected_roots: Vec<String>,
    pub total_folders_inspected: u64,
    pub total_files_discovered: u64,
    pub total_inaccessible: u64,
    pub total_skipped_reparse_points: u64,
    pub duration_ms: u64,
    pub root_summaries: Vec<FolderAuditSummary>,
    pub inaccessible_entries: Vec<InaccessibleEntry>,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditProgressEvent {
    pub audit_id: String,
    pub current_path: String,
    pub folders_inspected: u64,
    pub files_discovered: u64,
    pub inaccessible_count: u64,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ServiceState {
    Running,
    Stopped,
    StartPending,
    StopPending,
    Paused,
    PausePending,
    ContinuePending,
    Unknown,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServiceDiagnostics {
    pub service_name: String,
    pub state: ServiceState,
    pub start_type: Option<String>,
    pub verification: VerificationLevel,
    pub detail: String,
    pub os_error_code: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RuleKind {
    Include,
    Exclude,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IndexScopeRule {
    pub path: String,
    pub raw_url: String,
    pub rule_kind: RuleKind,
    pub is_default: Option<bool>,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowsSearchDiagnostics {
    pub checked_at: String,
    pub platform_supported: bool,
    pub service: ServiceDiagnostics,
    pub scope_rules_verification: VerificationLevel,
    pub scope_rules: Vec<IndexScopeRule>,
    pub scope_rules_note: String,
    pub limitations: Vec<String>,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComparisonItem {
    pub path: String,
    pub file_name: String,
    pub in_filesystem: bool,
    pub in_windows_search: bool,
    pub likely_explanation: String,
    pub confidence: VerificationLevel,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchComparisonResult {
    pub investigated_at: String,
    pub query: String,
    pub roots: Vec<String>,
    pub filesystem_matches: Vec<String>,
    pub filesystem_truncated: bool,
    pub windows_search_available: bool,
    pub windows_search_status_note: String,
    pub windows_search_matches: Vec<String>,
    pub only_in_filesystem: Vec<ComparisonItem>,
    pub only_in_windows_search: Vec<ComparisonItem>,
    pub in_both: Vec<ComparisonItem>,
    pub limitations: Vec<String>,
    pub duration_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RecommendationSeverity {
    High,
    Medium,
    Info,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Recommendation {
    pub id: String,
    pub severity: RecommendationSeverity,
    pub title: String,
    pub summary: String,
    pub affected_locations: Vec<String>,
    pub verification: VerificationLevel,
    pub evidence: String,
    pub suggested_action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityItem {
    pub id: String,
    pub timestamp: String,
    pub category: String,
    pub message: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditReport {
    pub schema_version: String,
    pub application: String,
    pub generated_at: String,
    pub audit: Option<AuditResult>,
    pub windows_search: Option<WindowsSearchDiagnostics>,
    pub comparison: Option<SearchComparisonResult>,
    pub recommendations: Vec<Recommendation>,
    pub limitations: Vec<String>,
}
