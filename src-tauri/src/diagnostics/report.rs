use crate::diagnostics::recommendations::generate_recommendations;
use crate::models::{
    APP_NAME, REPORT_SCHEMA_VERSION, AuditReport, AuditResult, SearchComparisonResult,
    WindowsSearchDiagnostics,
};
use chrono::Utc;
use std::fs;
use std::path::Path;

pub fn build_report(
    audit: Option<AuditResult>,
    windows_search: Option<WindowsSearchDiagnostics>,
    comparison: Option<SearchComparisonResult>,
) -> AuditReport {
    let recommendations = generate_recommendations(audit.as_ref(), windows_search.as_ref());

    let mut limitations = vec![
        "FindProof runs locally and does not upload file names, paths, or telemetry to external servers.".to_string(),
        "Directory audits are non-destructive and do not modify files, permissions, or Windows Search settings.".to_string(),
        "Matching an include rule in Windows Search configuration does not guarantee a folder or every file inside it is completely indexed.".to_string(),
        "Timestamps in this report (audit.completed_at, windows_search.checked_at, comparison.investigated_at) represent separate operations run at different moments and may reflect different filesystem or index states.".to_string(),
    ];

    if let Some(ref ws) = windows_search {
        for l in &ws.limitations {
            if !limitations.contains(l) {
                limitations.push(l.clone());
            }
        }
    }
    if let Some(ref cmp) = comparison {
        for l in &cmp.limitations {
            if !limitations.contains(l) {
                limitations.push(l.clone());
            }
        }
    }

    AuditReport {
        schema_version: REPORT_SCHEMA_VERSION.to_string(),
        application: APP_NAME.to_string(),
        generated_at: Utc::now().to_rfc3339(),
        audit,
        windows_search,
        comparison,
        recommendations,
        limitations,
    }
}

fn is_path_boundary_after(s: &str, byte_end: usize) -> bool {
    match s[byte_end..].chars().next() {
        None => true,
        Some(ch) => matches!(ch, '\\' | '/' | '"' | '\'' | ')' | ']' | ',' | ';' | ':' | '\r' | '\n' | '\t'),
    }
}

fn replace_ascii_case_insensitive_boundary(
    haystack: &str,
    needle: &str,
    replacement: &str,
) -> String {
    if needle.is_empty() {
        return haystack.to_string();
    }
    let hay_lower = haystack.to_lowercase();
    let needle_lower = needle.to_lowercase();
    let mut result = String::with_capacity(haystack.len());
    let mut last_end = 0;

    for (idx, _) in hay_lower.match_indices(&needle_lower) {
        if idx < last_end {
            continue;
        }
        let end = idx + needle_lower.len();
        if !haystack.is_char_boundary(idx) || !haystack.is_char_boundary(end) {
            continue;
        }
        if !is_path_boundary_after(haystack, end) {
            continue;
        }
        result.push_str(&haystack[last_end..idx]);
        result.push_str(replacement);
        last_end = end;
    }
    result.push_str(&haystack[last_end..]);
    result
}

/// Replaces Windows Search volume-GUID-prefixed user profile paths such as:
///   C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\Users\Sample User\...
///   C:[13e073f2-d94f-42b8-b631-b15d19fdac78]/Users/Sample%20User/...
/// with `%USERPROFILE%\...` (or `%USERPROFILE%/...`) while preserving `file:///`.
fn redact_volume_guid_profile(input: &str, drive_prefix: &str, rel_tail: &str) -> String {
    let drive_lower = drive_prefix.to_lowercase();
    let tail_variants = [
        rel_tail.to_string(),
        rel_tail.replace('\\', "/"),
        rel_tail.replace(' ', "%20"),
        rel_tail.replace('\\', "/").replace(' ', "%20"),
    ];
    let tail_variants_lower: Vec<String> = tail_variants.iter().map(|t| t.to_lowercase()).collect();

    let input_lower = input.to_lowercase();
    let mut out = String::with_capacity(input.len());
    let mut cursor = 0;

    while cursor < input.len() {
        let Some(rel_idx) = input_lower[cursor..].find(&drive_lower) else {
            break;
        };
        let start = cursor + rel_idx;
        let after_drive = start + drive_lower.len();

        // Expect either `\[` or `[` immediately after the drive colon (e.g., `C:\[guid]` or `C:[guid]`)
        let bracket_start = if input[after_drive..].starts_with("\\[") {
            after_drive + 1
        } else if input[after_drive..].starts_with('[') {
            after_drive
        } else {
            out.push_str(&input[cursor..after_drive]);
            cursor = after_drive;
            continue;
        };

        let Some(close_rel) = input[bracket_start + 1..].find(']') else {
            out.push_str(&input[cursor..after_drive]);
            cursor = after_drive;
            continue;
        };
        let after_bracket = bracket_start + 1 + close_rel + 1;

        // Require a separator right after `]` (`\` or `/`), followed by the profile tail (e.g. `Users\Sample User`)
        let sep_len = if input[after_bracket..].starts_with('\\') || input[after_bracket..].starts_with('/') {
            1
        } else {
            0
        };
        let tail_start = after_bracket + sep_len;
        let rest_lower = &input_lower[tail_start..];

        let mut matched_len = None;
        for tv in &tail_variants_lower {
            if rest_lower.starts_with(tv.as_str()) {
                let end = tail_start + tv.len();
                if input.is_char_boundary(end) && is_path_boundary_after(input, end) {
                    matched_len = Some(tv.len());
                    break;
                }
            }
        }

        if let Some(len) = matched_len {
            let match_end = tail_start + len;
            out.push_str(&input[cursor..start]);
            out.push_str("%USERPROFILE%");
            cursor = match_end;
        } else {
            out.push_str(&input[cursor..after_drive]);
            cursor = after_drive;
        }
    }

    out.push_str(&input[cursor..]);
    out
}

pub fn redact_text(input: &str, user_profile: &str) -> String {
    let trimmed = user_profile.trim().trim_end_matches(&['\\', '/'][..]);
    if trimmed.is_empty() {
        return input.to_string();
    }

    let normalized = trimmed.replace('/', "\\");
    let mut out = input.to_string();

    // 1. Handle volume-GUID-prefixed Windows Search raw_url paths first
    //    e.g., file:///C:\[guid]\Users\Sample User\...
    if normalized.len() >= 4 && normalized.as_bytes()[1] == b':' && normalized.as_bytes()[2] == b'\\' {
        let drive_prefix = &normalized[0..2];
        let rel_tail = &normalized[3..];
        out = redact_volume_guid_profile(&out, drive_prefix, rel_tail);
    }

    // 2. Handle direct Windows, slash, and percent-encoded space forms
    let candidates = [
        normalized.clone(),
        normalized.replace('\\', "/"),
        normalized.replace(' ', "%20"),
        normalized.replace('\\', "/").replace(' ', "%20"),
    ];
    for candidate in &candidates {
        out = replace_ascii_case_insensitive_boundary(&out, candidate, "%USERPROFILE%");
    }

    out
}

pub fn redact_report_paths(report: &mut AuditReport, user_profile: Option<&str>) {
    let Some(profile) = user_profile else {
        return;
    };
    if profile.trim().is_empty() {
        return;
    }

    if let Some(ref mut a) = report.audit {
        a.inspected_roots = a.inspected_roots.iter().map(|p| redact_text(p, profile)).collect();
        for s in &mut a.root_summaries {
            s.root_path = redact_text(&s.root_path, profile);
            s.coverage.matched_rule = s.coverage.matched_rule.as_ref().map(|m| redact_text(m, profile));
            s.coverage.explanation = redact_text(&s.coverage.explanation, profile);
        }
        for e in &mut a.inaccessible_entries {
            e.path = redact_text(&e.path, profile);
            e.detail = redact_text(&e.detail, profile);
        }
        a.errors = a.errors.iter().map(|e| redact_text(e, profile)).collect();
    }

    if let Some(ref mut ws) = report.windows_search {
        ws.service.detail = redact_text(&ws.service.detail, profile);
        for r in &mut ws.scope_rules {
            r.path = redact_text(&r.path, profile);
            r.raw_url = redact_text(&r.raw_url, profile);
        }
        ws.scope_rules_note = redact_text(&ws.scope_rules_note, profile);
        ws.errors = ws.errors.iter().map(|e| redact_text(e, profile)).collect();
        ws.limitations = ws.limitations.iter().map(|l| redact_text(l, profile)).collect();
    }

    if let Some(ref mut c) = report.comparison {
        c.roots = c.roots.iter().map(|p| redact_text(p, profile)).collect();
        c.filesystem_matches = c.filesystem_matches.iter().map(|p| redact_text(p, profile)).collect();
        c.windows_search_matches = c.windows_search_matches.iter().map(|p| redact_text(p, profile)).collect();
        c.windows_search_status_note = redact_text(&c.windows_search_status_note, profile);
        c.limitations = c.limitations.iter().map(|l| redact_text(l, profile)).collect();
        for item in c
            .only_in_filesystem
            .iter_mut()
            .chain(c.only_in_windows_search.iter_mut())
            .chain(c.in_both.iter_mut())
        {
            item.path = redact_text(&item.path, profile);
            item.likely_explanation = redact_text(&item.likely_explanation, profile);
        }
    }

    for rec in &mut report.recommendations {
        rec.title = redact_text(&rec.title, profile);
        rec.summary = redact_text(&rec.summary, profile);
        rec.affected_locations = rec
            .affected_locations
            .iter()
            .map(|p| redact_text(p, profile))
            .collect();
        rec.evidence = redact_text(&rec.evidence, profile);
        rec.suggested_action = redact_text(&rec.suggested_action, profile);
    }

    report.limitations = report
        .limitations
        .iter()
        .map(|l| redact_text(l, profile))
        .collect();

    report.limitations.push(
        "Personal user profile path prefixes were redacted to %USERPROFILE% during export."
            .to_string(),
    );
}

pub fn export_report_to_path(report: &AuditReport, target_path: &str) -> Result<(), String> {
    let path = Path::new(target_path);
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create export directory: {}", e))?;
        }
    }
    let json = serde_json::to_string_pretty(report)
        .map_err(|e| format!("Failed to serialize diagnostic report: {}", e))?;
    fs::write(path, json).map_err(|e| format!("Failed to write report file: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{
        AuditStatus, ComparisonItem, CoverageState, FolderAuditSummary, FolderIndexCoverage,
        InaccessibleEntry, InaccessibleReason, IndexScopeRule, RuleKind, SearchComparisonResult,
        ServiceDiagnostics, ServiceState, VerificationLevel, WindowsSearchDiagnostics,
    };

    fn sample_report() -> AuditReport {
        let audit = AuditResult {
            audit_id: "a1".to_string(),
            started_at: "2026-12-30T10:00:00Z".to_string(),
            completed_at: "2026-12-30T10:00:05Z".to_string(),
            status: AuditStatus::CompletedWithErrors,
            inspected_roots: vec![
                r"C:\Users\Sample User\Documents".to_string(),
                r"C:\ProgramData\Microsoft\Windows\Start Menu".to_string(),
            ],
            total_folders_inspected: 2,
            total_files_discovered: 1,
            total_inaccessible: 1,
            total_skipped_reparse_points: 0,
            duration_ms: 50,
            root_summaries: vec![FolderAuditSummary {
                root_path: r"C:\Users\Sample User\Documents".to_string(),
                folders_inspected: 1,
                files_discovered: 1,
                inaccessible_count: 1,
                skipped_reparse_points: 0,
                duration_ms: 25,
                coverage: FolderIndexCoverage {
                    state: CoverageState::RuleIncludesParent,
                    verification: VerificationLevel::Inferred,
                    matched_rule: Some(r"C:\Users\Sample User\Documents\".to_string()),
                    explanation: r"Covered by include rule 'C:\Users\Sample User\Documents\'.".to_string(),
                },
            }],
            inaccessible_entries: vec![InaccessibleEntry {
                path: r"C:\Users\Sample User\Documents\Private".to_string(),
                reason: InaccessibleReason::PermissionDenied,
                detail: r"Access denied at c:/users/sample user/documents/private".to_string(),
                os_error_code: Some(5),
            }],
            errors: vec![r"Skipped C:\Users\Sample User\Documents\bad".to_string()],
        };

        let ws = WindowsSearchDiagnostics {
            checked_at: "2026-12-30T10:01:00Z".to_string(),
            platform_supported: true,
            service: ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Running,
                start_type: Some("Automatic".to_string()),
                verification: VerificationLevel::Verified,
                detail: "Service running".to_string(),
                os_error_code: None,
            },
            scope_rules_verification: VerificationLevel::Verified,
            scope_rules: vec![
                IndexScopeRule {
                    path: r"C:\Users\Sample User\OneDrive\Documents\".to_string(),
                    raw_url: r"file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\Users\Sample User\OneDrive\Documents\".to_string(),
                    rule_kind: RuleKind::Exclude,
                    is_default: Some(false),
                    source: "HKLM CrawlScopeManager WorkingSetRules".to_string(),
                },
                IndexScopeRule {
                    path: r"C:\Users\Sample User\CrossDevice\".to_string(),
                    raw_url: "file:///C:[13e073f2-d94f-42b8-b631-b15d19fdac78]/Users/Sample%20User/CrossDevice/".to_string(),
                    rule_kind: RuleKind::Include,
                    is_default: Some(true),
                    source: "HKLM CrawlScopeManager WorkingSetRules".to_string(),
                },
                IndexScopeRule {
                    path: r"C:\ProgramData\Microsoft\Windows\Start Menu\".to_string(),
                    raw_url: r"file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\ProgramData\Microsoft\Windows\Start Menu\".to_string(),
                    rule_kind: RuleKind::Include,
                    is_default: Some(true),
                    source: "HKLM CrawlScopeManager WorkingSetRules".to_string(),
                },
            ],
            scope_rules_note: "Read 3 rules".to_string(),
            limitations: vec![],
            errors: vec![],
        };

        let cmp = SearchComparisonResult {
            investigated_at: "2026-12-30T11:00:00Z".to_string(),
            query: "report".to_string(),
            roots: vec![r"C:\Users\Sample User\Documents".to_string()],
            filesystem_matches: vec![r"C:\Users\Sample User\Documents\report.pdf".to_string()],
            filesystem_truncated: false,
            windows_search_available: true,
            windows_search_status_note: "ok".to_string(),
            windows_search_matches: vec![r"c:\users\sample user\documents\report.pdf".to_string()],
            only_in_filesystem: vec![],
            only_in_windows_search: vec![],
            in_both: vec![ComparisonItem {
                path: r"C:\Users\Sample User\Documents\report.pdf".to_string(),
                file_name: "report.pdf".to_string(),
                in_filesystem: true,
                in_windows_search: true,
                likely_explanation: r"Matched C:/Users/Sample User/Documents/report.pdf".to_string(),
                confidence: VerificationLevel::Verified,
            }],
            limitations: vec![],
            duration_ms: 120,
        };

        build_report(Some(audit), Some(ws), Some(cmp))
    }

    #[test]
    fn redacts_personal_paths_including_raw_url_with_spaces_and_guid() {
        let mut report = sample_report();
        assert!(report
            .limitations
            .iter()
            .any(|l| l.contains("separate operations")));

        redact_report_paths(&mut report, Some(r"C:\Users\Sample User"));

        let ws = report.windows_search.as_ref().unwrap();
        assert_eq!(ws.scope_rules[0].path, r"%USERPROFILE%\OneDrive\Documents\");
        assert_eq!(
            ws.scope_rules[0].raw_url,
            r"file:///%USERPROFILE%\OneDrive\Documents\"
        );
        assert_eq!(ws.scope_rules[1].path, r"%USERPROFILE%\CrossDevice\");
        assert_eq!(
            ws.scope_rules[1].raw_url,
            "file:///%USERPROFILE%/CrossDevice/"
        );
        // Generic system path preserved unchanged
        assert_eq!(
            ws.scope_rules[2].path,
            r"C:\ProgramData\Microsoft\Windows\Start Menu\"
        );
        assert_eq!(
            ws.scope_rules[2].raw_url,
            r"file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\ProgramData\Microsoft\Windows\Start Menu\"
        );

        let audit = report.audit.as_ref().unwrap();
        assert_eq!(
            audit.root_summaries[0].coverage.matched_rule.as_deref(),
            Some(r"%USERPROFILE%\Documents\")
        );
        assert_eq!(
            audit.inaccessible_entries[0].path,
            r"%USERPROFILE%\Documents\Private"
        );

        // Verify valid JSON and zero leakage of username or encoded variant
        let json = serde_json::to_string(&report).unwrap();
        let parsed: serde_json::Value = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed["application"], "FindProof");
        assert!(!json.to_lowercase().contains("sample user"));
        assert!(!json.to_lowercase().contains("sample%20user"));
        assert!(json.contains("%USERPROFILE%"));
        assert!(json.contains(r"C:\\ProgramData\\Microsoft\\Windows\\Start Menu"));
    }

    #[test]
    fn unredacted_report_preserves_original_paths() {
        let report = sample_report();
        let json = serde_json::to_string(&report).unwrap();
        assert!(json.contains("Sample User"));
        assert!(json.contains("Sample%20User"));
        assert!(!json.contains("%USERPROFILE%"));
    }

    #[test]
    fn does_not_corrupt_longer_username_sharing_prefix() {
        let input = r"C:\Users\Sample User Extra\Docs\file.txt";
        assert_eq!(redact_text(input, r"C:\Users\Sample User"), input);

        let exact = r"C:\Users\Sample User\Docs\file.txt";
        assert_eq!(
            redact_text(exact, r"C:\Users\Sample User"),
            r"%USERPROFILE%\Docs\file.txt"
        );
    }
}
