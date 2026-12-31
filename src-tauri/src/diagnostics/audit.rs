use crate::diagnostics::windows_search::evaluate_folder_coverage;
use crate::models::{
    AuditProgressEvent, AuditResult, AuditStatus, FolderAuditSummary, InaccessibleEntry,
    InaccessibleReason, WindowsSearchDiagnostics,
};
use chrono::Utc;
use std::collections::VecDeque;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;
use uuid::Uuid;

#[cfg(windows)]
fn is_reparse_point(metadata: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
    metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
}

#[cfg(not(windows))]
fn is_reparse_point(metadata: &fs::Metadata) -> bool {
    metadata.file_type().is_symlink()
}

fn classify_io_error(err: &std::io::Error) -> InaccessibleReason {
    match err.kind() {
        std::io::ErrorKind::PermissionDenied => InaccessibleReason::PermissionDenied,
        std::io::ErrorKind::NotFound => InaccessibleReason::NotFound,
        _ => {
            if let Some(code) = err.raw_os_error() {
                // ERROR_ACCESS_DENIED (5) or ERROR_SHARING_VIOLATION (32)
                if code == 5 {
                    return InaccessibleReason::PermissionDenied;
                }
            }
            InaccessibleReason::IoError
        }
    }
}

pub fn normalize_unique_roots(raw_roots: &[String]) -> Vec<PathBuf> {
    let mut seen = Vec::<PathBuf>::new();
    for raw in raw_roots {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let pb = PathBuf::from(trimmed);
        let key = pb.to_string_lossy().to_lowercase();
        if !seen.iter().any(|p| p.to_string_lossy().to_lowercase() == key) {
            seen.push(pb);
        }
    }
    seen
}

pub fn run_folder_audit<F>(
    raw_roots: &[String],
    search_diag: Option<&WindowsSearchDiagnostics>,
    cancel_flag: &AtomicBool,
    mut on_progress: F,
) -> AuditResult
where
    F: FnMut(AuditProgressEvent),
{
    let audit_id = Uuid::new_v4().to_string();
    let started_at = Utc::now().to_rfc3339();
    let total_start = Instant::now();

    let roots = normalize_unique_roots(raw_roots);
    let mut root_summaries = Vec::new();
    let mut inaccessible_entries = Vec::new();
    let mut errors = Vec::new();

    let mut total_folders: u64 = 0;
    let mut total_files: u64 = 0;
    let mut total_inaccessible: u64 = 0;
    let mut total_skipped_reparse: u64 = 0;
    let mut cancelled = false;
    let mut last_emit = Instant::now();

    const MAX_INACCESSIBLE_ENTRIES: usize = 500;

    for root in &roots {
        if cancel_flag.load(Ordering::Relaxed) {
            cancelled = true;
            break;
        }

        let root_str = root.to_string_lossy().to_string();
        let root_start = Instant::now();
        let mut root_folders: u64 = 0;
        let mut root_files: u64 = 0;
        let mut root_inaccessible: u64 = 0;
        let mut root_skipped_reparse: u64 = 0;

        let coverage = evaluate_folder_coverage(&root_str, search_diag);

        let mut queue = VecDeque::new();
        match fs::symlink_metadata(root) {
            Ok(meta) => {
                if !meta.is_dir() {
                    let entry = InaccessibleEntry {
                        path: root_str.clone(),
                        reason: InaccessibleReason::IoError,
                        detail: "Selected path is not a directory.".to_string(),
                        os_error_code: None,
                    };
                    if inaccessible_entries.len() < MAX_INACCESSIBLE_ENTRIES {
                        inaccessible_entries.push(entry);
                    }
                    root_inaccessible += 1;
                    total_inaccessible += 1;
                    errors.push(format!("Skipped non-directory root: {}", root_str));
                } else {
                    queue.push_back(root.clone());
                }
            }
            Err(err) => {
                let reason = classify_io_error(&err);
                if inaccessible_entries.len() < MAX_INACCESSIBLE_ENTRIES {
                    inaccessible_entries.push(InaccessibleEntry {
                        path: root_str.clone(),
                        reason,
                        detail: err.to_string(),
                        os_error_code: err.raw_os_error(),
                    });
                }
                root_inaccessible += 1;
                total_inaccessible += 1;
                errors.push(format!("Unable to inspect root {}: {}", root_str, err));
            }
        }

        while let Some(dir) = queue.pop_front() {
            if cancel_flag.load(Ordering::Relaxed) {
                cancelled = true;
                break;
            }

            let dir_str = dir.to_string_lossy().to_string();
            root_folders += 1;
            total_folders += 1;

            if last_emit.elapsed().as_millis() >= 120 {
                on_progress(AuditProgressEvent {
                    audit_id: audit_id.clone(),
                    current_path: dir_str.clone(),
                    folders_inspected: total_folders,
                    files_discovered: total_files,
                    inaccessible_count: total_inaccessible,
                    elapsed_ms: total_start.elapsed().as_millis() as u64,
                });
                last_emit = Instant::now();
            }

            let read_dir = match fs::read_dir(&dir) {
                Ok(rd) => rd,
                Err(err) => {
                    root_inaccessible += 1;
                    total_inaccessible += 1;
                    if inaccessible_entries.len() < MAX_INACCESSIBLE_ENTRIES {
                        inaccessible_entries.push(InaccessibleEntry {
                            path: dir_str,
                            reason: classify_io_error(&err),
                            detail: err.to_string(),
                            os_error_code: err.raw_os_error(),
                        });
                    }
                    continue;
                }
            };

            for item in read_dir {
                if cancel_flag.load(Ordering::Relaxed) {
                    cancelled = true;
                    break;
                }

                let entry = match item {
                    Ok(e) => e,
                    Err(err) => {
                        root_inaccessible += 1;
                        total_inaccessible += 1;
                        if inaccessible_entries.len() < MAX_INACCESSIBLE_ENTRIES {
                            inaccessible_entries.push(InaccessibleEntry {
                                path: dir_str.clone(),
                                reason: classify_io_error(&err),
                                detail: err.to_string(),
                                os_error_code: err.raw_os_error(),
                            });
                        }
                        continue;
                    }
                };

                let entry_path = entry.path();
                let meta = match fs::symlink_metadata(&entry_path) {
                    Ok(m) => m,
                    Err(err) => {
                        root_inaccessible += 1;
                        total_inaccessible += 1;
                        if inaccessible_entries.len() < MAX_INACCESSIBLE_ENTRIES {
                            inaccessible_entries.push(InaccessibleEntry {
                                path: entry_path.to_string_lossy().to_string(),
                                reason: classify_io_error(&err),
                                detail: err.to_string(),
                                os_error_code: err.raw_os_error(),
                            });
                        }
                        continue;
                    }
                };

                if is_reparse_point(&meta) {
                    root_skipped_reparse += 1;
                    total_skipped_reparse += 1;
                    continue;
                }

                if meta.is_dir() {
                    queue.push_back(entry_path);
                } else {
                    root_files += 1;
                    total_files += 1;
                }
            }

            if cancelled {
                break;
            }
        }

        root_summaries.push(FolderAuditSummary {
            root_path: root_str,
            folders_inspected: root_folders,
            files_discovered: root_files,
            inaccessible_count: root_inaccessible,
            skipped_reparse_points: root_skipped_reparse,
            duration_ms: root_start.elapsed().as_millis() as u64,
            coverage,
        });

        if cancelled {
            break;
        }
    }

    // Final progress update
    on_progress(AuditProgressEvent {
        audit_id: audit_id.clone(),
        current_path: if cancelled {
            "Cancelled".to_string()
        } else {
            "Complete".to_string()
        },
        folders_inspected: total_folders,
        files_discovered: total_files,
        inaccessible_count: total_inaccessible,
        elapsed_ms: total_start.elapsed().as_millis() as u64,
    });

    if inaccessible_entries.len() == MAX_INACCESSIBLE_ENTRIES && total_inaccessible as usize > MAX_INACCESSIBLE_ENTRIES {
        errors.push(format!(
            "Inaccessible entry list capped at {} items (total encountered: {}).",
            MAX_INACCESSIBLE_ENTRIES, total_inaccessible
        ));
    }

    let status = if cancelled {
        AuditStatus::Cancelled
    } else if total_inaccessible > 0 || !errors.is_empty() {
        AuditStatus::CompletedWithErrors
    } else {
        AuditStatus::Completed
    };

    AuditResult {
        audit_id,
        started_at,
        completed_at: Utc::now().to_rfc3339(),
        status,
        inspected_roots: roots
            .iter()
            .map(|p: &PathBuf| p.to_string_lossy().to_string())
            .collect(),
        total_folders_inspected: total_folders,
        total_files_discovered: total_files,
        total_inaccessible,
        total_skipped_reparse_points: total_skipped_reparse,
        duration_ms: total_start.elapsed().as_millis() as u64,
        root_summaries,
        inaccessible_entries,
        errors,
    }
}

pub fn scan_files_matching_query(
    raw_roots: &[String],
    query: &str,
    max_matches: usize,
    cancel_flag: &AtomicBool,
) -> (Vec<String>, bool) {
    let needle = query.trim().to_lowercase();
    let mut matches = Vec::new();
    let mut truncated = false;
    if needle.is_empty() {
        return (matches, false);
    }

    for root in normalize_unique_roots(raw_roots) {
        if cancel_flag.load(Ordering::Relaxed) || truncated {
            break;
        }
        let mut queue = VecDeque::new();
        if Path::new(&root).is_dir() {
            queue.push_back(root);
        }
        while let Some(dir) = queue.pop_front() {
            if cancel_flag.load(Ordering::Relaxed) {
                break;
            }
            let Ok(rd) = fs::read_dir(&dir) else {
                continue;
            };
            for item in rd.flatten() {
                if cancel_flag.load(Ordering::Relaxed) {
                    break;
                }
                let path = item.path();
                let Ok(meta) = fs::symlink_metadata(&path) else {
                    continue;
                };
                if is_reparse_point(&meta) {
                    continue;
                }
                if meta.is_dir() {
                    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                        if name.to_lowercase().contains(&needle) {
                            if matches.len() >= max_matches {
                                truncated = true;
                                break;
                            }
                            matches.push(path.to_string_lossy().to_string());
                        }
                    }
                    queue.push_back(path);
                } else if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    if name.to_lowercase().contains(&needle) {
                        if matches.len() >= max_matches {
                            truncated = true;
                            break;
                        }
                        matches.push(path.to_string_lossy().to_string());
                    }
                }
            }
            if truncated {
                break;
            }
        }
    }

    matches.sort_by_key(|a| a.to_lowercase());
    (matches, truncated)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;

    fn make_temp_dir(name: &str) -> PathBuf {
        let base = std::env::temp_dir().join(format!("findproof_test_{}_{}", name, Uuid::new_v4()));
        fs::create_dir_all(&base).expect("create temp dir");
        base
    }

    #[test]
    fn normalizes_and_deduplicates_roots() {
        let roots = vec![
            "C:\\Users\\Test".to_string(),
            "c:\\users\\test".to_string(),
            "  ".to_string(),
            "D:\\Docs".to_string(),
        ];
        let out = normalize_unique_roots(&roots);
        assert_eq!(out.len(), 2);
    }

    #[test]
    fn audits_nested_folders_and_counts_files() {
        let root = make_temp_dir("nested");
        let sub = root.join("sub");
        fs::create_dir_all(&sub).unwrap();
        File::create(root.join("alpha.txt")).unwrap();
        File::create(sub.join("beta_report.pdf")).unwrap();

        let cancel = AtomicBool::new(false);
        let result = run_folder_audit(
            &[root.to_string_lossy().to_string()],
            None,
            &cancel,
            |_| {},
        );

        assert_eq!(result.status, AuditStatus::Completed);
        assert_eq!(result.total_folders_inspected, 2);
        assert_eq!(result.total_files_discovered, 2);
        assert_eq!(result.total_inaccessible, 0);

        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn respects_cancellation_flag() {
        let root = make_temp_dir("cancel");
        File::create(root.join("a.txt")).unwrap();
        let cancel = AtomicBool::new(true);
        let result = run_folder_audit(
            &[root.to_string_lossy().to_string()],
            None,
            &cancel,
            |_| {},
        );
        assert_eq!(result.status, AuditStatus::Cancelled);
        assert_eq!(result.total_folders_inspected, 0);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn reports_missing_root_as_inaccessible() {
        let missing = std::env::temp_dir().join(format!("findproof_missing_{}", Uuid::new_v4()));
        let cancel = AtomicBool::new(false);
        let result = run_folder_audit(
            &[missing.to_string_lossy().to_string()],
            None,
            &cancel,
            |_| {},
        );
        assert_eq!(result.status, AuditStatus::CompletedWithErrors);
        assert_eq!(result.total_inaccessible, 1);
        assert_eq!(result.inaccessible_entries[0].reason, InaccessibleReason::NotFound);
    }

    #[test]
    fn scan_files_matching_query_finds_case_insensitive_matches() {
        let root = make_temp_dir("query");
        File::create(root.join("Invoice_2026.pdf")).unwrap();
        File::create(root.join("notes.txt")).unwrap();
        fs::create_dir_all(root.join("DreamShot")).unwrap();
        let cancel = AtomicBool::new(false);
        let (matches, truncated) = scan_files_matching_query(
            &[root.to_string_lossy().to_string()],
            "invoice",
            50,
            &cancel,
        );
        assert!(!truncated);
        assert_eq!(matches.len(), 1);
        assert!(matches[0].ends_with("Invoice_2026.pdf"));

        let (dir_matches, _) = scan_files_matching_query(
            &[root.to_string_lossy().to_string()],
            "dreamshot",
            50,
            &cancel,
        );
        assert_eq!(dir_matches.len(), 1);
        assert!(dir_matches[0].ends_with("DreamShot"));
        let _ = fs::remove_dir_all(root);
    }
}
