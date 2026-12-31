use crate::diagnostics::audit::{normalize_unique_roots, scan_files_matching_query};
use crate::diagnostics::windows_search::{evaluate_folder_coverage, normalize_windows_path};
use crate::models::{
    ComparisonItem, CoverageState, SearchComparisonResult, ServiceState, VerificationLevel,
    WindowsSearchDiagnostics,
};
use chrono::Utc;
use std::collections::HashSet;
use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::time::Instant;

fn file_name_of(path: &str) -> String {
    Path::new(path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(path)
        .to_string()
}

pub fn path_is_within_any_root(candidate: &str, roots: &[String]) -> bool {
    let cand_norm = normalize_windows_path(candidate);
    for root in roots {
        let root_norm = normalize_windows_path(root);
        if root_norm.is_empty() {
            continue;
        }
        if cand_norm == root_norm
            || (root_norm.ends_with('\\') && cand_norm.starts_with(&root_norm))
            || (cand_norm.starts_with(&root_norm)
                && cand_norm.as_bytes().get(root_norm.len()) == Some(&b'\\'))
        {
            return true;
        }
    }
    false
}

fn explain_only_in_windows_search(path: &str, roots: &[String]) -> (String, VerificationLevel) {
    if !roots.is_empty() && !path_is_within_any_root(path, roots) {
        return (
            "Returned by Windows Search, but this path is outside the selected folder scope."
                .to_string(),
            VerificationLevel::Verified,
        );
    }

    match std::fs::symlink_metadata(path) {
        Ok(meta) if meta.is_dir() => (
            "Exists on disk as a folder/directory inside the selected scope, not a stale index entry."
                .to_string(),
            VerificationLevel::Verified,
        ),
        Ok(_) => (
            "Exists on disk inside the selected scope, but was not included in the direct scan (for example, skipped reparse point or scan limit)."
                .to_string(),
            VerificationLevel::Verified,
        ),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => (
            "Returned by Windows Search, but the path was not found on disk. It may have been moved, renamed, or deleted since the last index crawl."
                .to_string(),
            VerificationLevel::Verified,
        ),
        Err(err) if err.kind() == std::io::ErrorKind::PermissionDenied => (
            "Returned by Windows Search, but FindProof received permission denied when verifying it on disk."
                .to_string(),
            VerificationLevel::Verified,
        ),
        Err(err) => (
            format!(
                "Returned by Windows Search, but disk verification failed ({}).",
                err
            ),
            VerificationLevel::Inferred,
        ),
    }
}

pub fn build_comparison_items(
    fs_matches: &[String],
    ws_matches: &[String],
    ws_available: bool,
    search_diag: Option<&WindowsSearchDiagnostics>,
) -> (Vec<ComparisonItem>, Vec<ComparisonItem>, Vec<ComparisonItem>) {
    build_comparison_items_for_roots(fs_matches, ws_matches, &[], ws_available, search_diag)
}

pub fn build_comparison_items_for_roots(
    fs_matches: &[String],
    ws_matches: &[String],
    roots: &[String],
    ws_available: bool,
    search_diag: Option<&WindowsSearchDiagnostics>,
) -> (Vec<ComparisonItem>, Vec<ComparisonItem>, Vec<ComparisonItem>) {
    let fs_set: HashSet<String> = fs_matches.iter().map(|p| normalize_windows_path(p)).collect();
    let ws_set: HashSet<String> = ws_matches.iter().map(|p| normalize_windows_path(p)).collect();

    let mut only_in_filesystem = Vec::new();
    let mut only_in_windows_search = Vec::new();
    let mut in_both = Vec::new();

    let mut seen_fs = HashSet::new();
    for path in fs_matches {
        let norm = normalize_windows_path(path);
        if !seen_fs.insert(norm.clone()) {
            continue;
        }
        if ws_set.contains(&norm) {
            in_both.push(ComparisonItem {
                path: path.clone(),
                file_name: file_name_of(path),
                in_filesystem: true,
                in_windows_search: true,
                likely_explanation: "Returned by both direct filesystem enumeration and Windows Search query.".to_string(),
                confidence: VerificationLevel::Verified,
            });
        } else {
            let (explanation, confidence) = if !ws_available {
                (
                    "Windows Search query was unavailable, so this difference does NOT indicate an indexing failure."
                        .to_string(),
                    VerificationLevel::Unavailable,
                )
            } else if search_diag
                .map(|d| matches!(d.service.state, ServiceState::Stopped | ServiceState::Paused))
                .unwrap_or(false)
            {
                (
                    "Windows Search service (WSearch) is not running; index may be stale or unavailable."
                        .to_string(),
                    VerificationLevel::Inferred,
                )
            } else {
                let cov = evaluate_folder_coverage(path, search_diag);
                match cov.state {
                    CoverageState::RuleExcludesPath => (
                        format!(
                            "Parent path matches an exclude rule ({}).",
                            cov.matched_rule.unwrap_or_default()
                        ),
                        VerificationLevel::Inferred,
                    ),
                    CoverageState::OutsideInspectedRules => (
                        "Path does not match inspected Windows Search include rules. It may be outside the index scope.".to_string(),
                        VerificationLevel::Inferred,
                    ),
                    CoverageState::RuleIncludesParent => (
                        "Path is under an include rule, but not returned by this query. Possible reasons: pending indexing, file type filter, query syntax difference, or index lag — not proof of index failure.".to_string(),
                        VerificationLevel::Inferred,
                    ),
                    CoverageState::Unavailable => (
                        "Index scope rules were unavailable, so the exact reason cannot be determined from configuration alone.".to_string(),
                        VerificationLevel::Unavailable,
                    ),
                }
            };

            only_in_filesystem.push(ComparisonItem {
                path: path.clone(),
                file_name: file_name_of(path),
                in_filesystem: true,
                in_windows_search: false,
                likely_explanation: explanation,
                confidence,
            });
        }
    }

    let mut seen_ws = HashSet::new();
    for path in ws_matches {
        let norm = normalize_windows_path(path);
        if !seen_ws.insert(norm.clone()) {
            continue;
        }
        if !fs_set.contains(&norm) {
            let (explanation, confidence) = explain_only_in_windows_search(path, roots);
            only_in_windows_search.push(ComparisonItem {
                path: path.clone(),
                file_name: file_name_of(path),
                in_filesystem: false,
                in_windows_search: true,
                likely_explanation: explanation,
                confidence,
            });
        }
    }

    (only_in_filesystem, only_in_windows_search, in_both)
}

#[cfg(windows)]
fn query_windows_search_ole_db(roots: &[String], query: &str, max_results: usize) -> (bool, Vec<String>, String) {
    use std::process::Command;

    let clean_query = query.trim();
    if clean_query.is_empty() {
        return (false, Vec::new(), "Empty search query.".to_string());
    }

    // Escape SQL LIKE special characters for Windows Search OLE DB provider.
    // Order matters: escape '[' first so subsequent '[%]' / '[_]' replacements are not double-escaped.
    let escaped_term = clean_query
        .replace('\'', "''")
        .replace('[', "[[]")
        .replace('%', "[%]")
        .replace('_', "[_]");
    let scope_clauses: Vec<String> = normalize_unique_roots(roots)
        .iter()
        .map(|p| {
            let s = p.to_string_lossy().replace('\\', "/").replace('\'', "''");
            format!("SCOPE='file:///{}'", s)
        })
        .collect();

    if scope_clauses.is_empty() {
        return (false, Vec::new(), "No valid folders provided for Windows Search query.".to_string());
    }

    let sql = format!(
        "SELECT TOP {} System.ItemPathDisplay FROM SystemIndex WHERE ({}) AND System.FileName LIKE '%{}%'",
        max_results,
        scope_clauses.join(" OR "),
        escaped_term
    );

    // Run read-only OLE DB query via built-in Windows PowerShell System.Data.OleDb.
    // No external services, no Python sidecar, passes SQL via env var to prevent command injection.
    let ps_script = r#"
$ErrorActionPreference = 'Stop'
$conn = New-Object System.Data.OleDb.OleDbConnection("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
try {
  $conn.Open()
  $cmd = $conn.CreateCommand()
  $cmd.CommandTimeout = 10
  $cmd.CommandText = $env:FINDPROOF_SQL
  $reader = $cmd.ExecuteReader()
  $items = New-Object System.Collections.Generic.List[string]
  while ($reader.Read()) {
    if (-not $reader.IsDBNull(0)) {
      $items.Add($reader.GetString(0))
    }
  }
  $reader.Close()
  $items | ConvertTo-Json -Compress
} finally {
  if ($conn.State -ne 'Closed') { $conn.Close() }
}
"#;

    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let output = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps_script])
        .env("FINDPROOF_SQL", &sql)
        .creation_flags(CREATE_NO_WINDOW)
        .output();

    match output {
        Ok(out) if out.status.success() => {
            let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if stdout.is_empty() {
                return (
                    true,
                    Vec::new(),
                    "Windows Search OLE DB query succeeded and returned 0 matching entries.".to_string(),
                );
            }
            if let Ok(arr) = serde_json::from_str::<Vec<String>>(&stdout) {
                let count = arr.len();
                return (
                    true,
                    arr,
                    format!("Windows Search OLE DB query succeeded and returned {} entry/entries.", count),
                );
            }
            if let Ok(single) = serde_json::from_str::<String>(&stdout) {
                return (
                    true,
                    vec![single],
                    "Windows Search OLE DB query succeeded and returned 1 entry.".to_string(),
                );
            }
            (
                false,
                Vec::new(),
                "Windows Search query returned an unexpected payload format.".to_string(),
            )
        }
        Ok(out) => {
            let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
            let msg = if stderr.is_empty() {
                format!("PowerShell exited with status {}.", out.status)
            } else {
                format!("Windows Search OLE DB query unavailable: {}", stderr.lines().next().unwrap_or(&stderr))
            };
            (false, Vec::new(), msg)
        }
        Err(e) => (
            false,
            Vec::new(),
            format!("Unable to invoke Windows Search query helper: {}", e),
        ),
    }
}

#[cfg(not(windows))]
fn query_windows_search_ole_db(_roots: &[String], _query: &str, _max_results: usize) -> (bool, Vec<String>, String) {
    (false, Vec::new(), "Windows Search OLE DB queries are only supported on Windows.".to_string())
}

pub fn run_search_comparison(
    roots: &[String],
    query: &str,
    search_diag: Option<&WindowsSearchDiagnostics>,
    cancel_flag: &AtomicBool,
) -> SearchComparisonResult {
    let start = Instant::now();
    const MAX_RESULTS: usize = 200;

    let (fs_matches, fs_truncated) = scan_files_matching_query(roots, query, MAX_RESULTS, cancel_flag);
    let (ws_available, mut ws_matches, ws_note) = query_windows_search_ole_db(roots, query, MAX_RESULTS);
    ws_matches.sort_by_key(|a| a.to_lowercase());

    let (only_in_filesystem, only_in_windows_search, in_both) =
        build_comparison_items_for_roots(&fs_matches, &ws_matches, roots, ws_available, search_diag);

    let mut limitations = vec![
        "Direct filesystem matching checks file and folder names (case-insensitive substring) inside the selected folders, skipping reparse points.".to_string(),
        "Windows Search comparison uses SystemIndex via Search.CollatorDSO with a 200-item cap and 10-second timeout.".to_string(),
        "Differences between result sets do not automatically prove Windows Search is broken; index lag, exclusions, permissions, and query semantics can all cause discrepancies.".to_string(),
    ];
    if fs_truncated {
        limitations.push("Direct filesystem results were capped at 200 matches. Narrow your query for a complete diff.".to_string());
    }

    SearchComparisonResult {
        investigated_at: Utc::now().to_rfc3339(),
        query: query.trim().to_string(),
        roots: roots.to_vec(),
        filesystem_matches: fs_matches,
        filesystem_truncated: fs_truncated,
        windows_search_available: ws_available,
        windows_search_status_note: ws_note,
        windows_search_matches: ws_matches,
        only_in_filesystem,
        only_in_windows_search,
        in_both,
        limitations,
        duration_ms: start.elapsed().as_millis() as u64,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_honest_diff_when_windows_search_unavailable() {
        let fs = vec![r"C:\Docs\alpha.txt".to_string()];
        let (only_fs, only_ws, both) = build_comparison_items(&fs, &[], false, None);
        assert_eq!(only_fs.len(), 1);
        assert!(only_ws.is_empty());
        assert!(both.is_empty());
        assert_eq!(only_fs[0].confidence, VerificationLevel::Unavailable);
        assert!(only_fs[0].likely_explanation.contains("does NOT indicate"));
    }

    #[test]
    fn matches_case_insensitively_across_sets() {
        let fs = vec![r"C:\Docs\Report.pdf".to_string(), r"C:\Docs\LocalOnly.pdf".to_string()];
        let ws = vec![r"c:\docs\report.pdf".to_string(), r"C:\Docs\Stale.pdf".to_string()];
        let (only_fs, only_ws, both) = build_comparison_items(&fs, &ws, true, None);
        assert_eq!(both.len(), 1);
        assert_eq!(only_fs.len(), 1);
        assert_eq!(only_ws.len(), 1);
        assert_eq!(both[0].file_name, "Report.pdf");
        assert_eq!(only_fs[0].file_name, "LocalOnly.pdf");
        assert_eq!(only_ws[0].file_name, "Stale.pdf");
    }

    #[test]
    fn checks_scope_boundaries_accurately() {
        let roots = vec![r"C:\Users\Alice\Pictures\Criterion Games".to_string()];
        assert!(path_is_within_any_root(
            r"C:\Users\Alice\Pictures\Criterion Games\Need For Speed(TM) Most Wanted\DreamShot",
            &roots
        ));
        assert!(!path_is_within_any_root(
            r"C:\Users\Alice\Pictures\Criterion Games 2\DreamShot",
            &roots
        ));
        assert!(!path_is_within_any_root(
            r"C:\Users\Alice\Documents\Pictures\Criterion Games\DreamShot",
            &roots
        ));
    }

    #[test]
    fn deduplicates_case_variant_paths_across_overlapping_roots() {
        let fs = vec![r"C:\Docs\Report.pdf".to_string(), r"c:\docs\report.pdf".to_string()];
        let ws = vec![
            r"C:\Docs\REPORT.pdf".to_string(),
            r"C:\Docs\OnlyWs.pdf".to_string(),
            r"c:\docs\onlyws.pdf".to_string(),
        ];
        let (only_fs, only_ws, both) = build_comparison_items(&fs, &ws, true, None);
        assert_eq!(only_fs.len(), 0);
        assert_eq!(both.len(), 1);
        assert_eq!(only_ws.len(), 1);
    }

    #[test]
    fn explains_existing_directory_and_out_of_scope_ws_results() {
        let temp_dir = std::env::temp_dir().join(format!("findproof_cmp_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&temp_dir).unwrap();
        let dreamshot = temp_dir.join("DreamShot");
        std::fs::create_dir_all(&dreamshot).unwrap();

        let roots = vec![temp_dir.to_string_lossy().to_string()];
        let ws = vec![dreamshot.to_string_lossy().to_string()];
        let (_, only_ws, _) = build_comparison_items_for_roots(&[], &ws, &roots, true, None);
        assert_eq!(only_ws.len(), 1);
        assert!(only_ws[0].likely_explanation.contains("folder/directory"));
        assert_eq!(only_ws[0].confidence, VerificationLevel::Verified);

        let outside = r"C:\Outside\DreamShot".to_string();
        let (_, only_ws_out, _) = build_comparison_items_for_roots(&[], &[outside], &roots, true, None);
        assert_eq!(only_ws_out.len(), 1);
        assert!(only_ws_out[0].likely_explanation.contains("outside the selected folder scope"));

        let _ = std::fs::remove_dir_all(temp_dir);
    }
}
