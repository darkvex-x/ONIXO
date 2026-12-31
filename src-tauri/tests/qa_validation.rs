use findproof_lib::diagnostics::audit::run_folder_audit;
use findproof_lib::diagnostics::comparison::run_search_comparison;
use findproof_lib::diagnostics::report::{build_report, export_report_to_path};
use findproof_lib::diagnostics::windows_search::{evaluate_folder_coverage, inspect_windows_search};
use findproof_lib::models::{
    AuditStatus, CoverageState, InaccessibleReason, ServiceState, VerificationLevel,
};
use std::fs::{self, File};
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use uuid::Uuid;

fn make_qa_dir(name: &str) -> PathBuf {
    let p = std::env::temp_dir().join(format!("findproof_qa_{}_{}", name, Uuid::new_v4()));
    fs::create_dir_all(&p).expect("create QA temp dir");
    p
}

#[test]
fn qa_real_folder_audits_and_report_export() {
    let base = make_qa_dir("suite");

    // 1. Normal folder with files
    let normal = base.join("normal");
    fs::create_dir_all(&normal).unwrap();
    File::create(normal.join("alpha.txt")).unwrap();
    File::create(normal.join("beta.md")).unwrap();

    // 2. Nested directories
    let nested = base.join("nested");
    let deep = nested.join("level1").join("level2");
    fs::create_dir_all(&deep).unwrap();
    File::create(nested.join("root.txt")).unwrap();
    File::create(deep.join("leaf.json")).unwrap();

    // 3. Empty folder
    let empty = base.join("empty");
    fs::create_dir_all(&empty).unwrap();

    // 4. Different file extensions
    let exts = base.join("mixed_ext");
    fs::create_dir_all(&exts).unwrap();
    for f in ["doc.pdf", "sheet.csv", "data.json", "note.txt", "archive.zip"] {
        File::create(exts.join(f)).unwrap();
    }

    // 5. Real Windows Search diagnostics check
    let ws = inspect_windows_search();
    println!("QA WSearch: {:?} start_type={:?}", ws.service.state, ws.service.start_type);
    println!("QA ScopeRules verification={:?} count={}", ws.scope_rules_verification, ws.scope_rules.len());
    assert!(ws.platform_supported);
    assert_eq!(ws.service.verification, VerificationLevel::Verified);
    assert_eq!(ws.service.state, ServiceState::Running);
    assert_eq!(ws.service.start_type.as_deref(), Some("Automatic"));
    assert_eq!(ws.scope_rules_verification, VerificationLevel::Verified);
    assert!(!ws.scope_rules.is_empty());

    // Confirm no volume GUID brackets remain in decoded paths
    let bad_rules: Vec<_> = ws
        .scope_rules
        .iter()
        .filter(|r| r.path.contains('[') && r.path.contains('-'))
        .collect();
    assert!(
        bad_rules.is_empty(),
        "Found unstripped volume GUIDs in decoded scope rules: {:?}",
        bad_rules.iter().map(|r| &r.path).collect::<Vec<_>>()
    );

    // Confirm coverage evaluation on known real Windows 11 paths
    let start_menu_cov = evaluate_folder_coverage(r"C:\ProgramData\Microsoft\Windows\Start Menu", Some(&ws));
    println!("QA Start Menu coverage: {:?} matched={:?}", start_menu_cov.state, start_menu_cov.matched_rule);
    assert_eq!(start_menu_cov.state, CoverageState::RuleIncludesParent);

    let users_cov = evaluate_folder_coverage(r"C:\Users", Some(&ws));
    println!("QA Users coverage: {:?} matched={:?}", users_cov.state, users_cov.matched_rule);
    assert_eq!(users_cov.state, CoverageState::RuleIncludesParent);

    // Audit empty folder
    let cancel = AtomicBool::new(false);
    let mut progress_events = 0usize;
    let empty_audit = run_folder_audit(
        &[empty.to_string_lossy().to_string()],
        Some(&ws),
        &cancel,
        |_| progress_events += 1,
    );
    assert_eq!(empty_audit.status, AuditStatus::Completed);
    assert_eq!(empty_audit.total_folders_inspected, 1);
    assert_eq!(empty_audit.total_files_discovered, 0);
    assert!(progress_events >= 1);

    // Audit multiple selected folders together
    let roots = vec![
        normal.to_string_lossy().to_string(),
        nested.to_string_lossy().to_string(),
        empty.to_string_lossy().to_string(),
        exts.to_string_lossy().to_string(),
    ];
    let multi_audit = run_folder_audit(&roots, Some(&ws), &cancel, |_| {});
    assert_eq!(multi_audit.status, AuditStatus::Completed);
    // folders: normal(1) + nested(3) + empty(1) + exts(1) = 6
    assert_eq!(multi_audit.total_folders_inspected, 6);
    // files: normal(2) + nested(2) + empty(0) + exts(5) = 9
    assert_eq!(multi_audit.total_files_discovered, 9);
    assert_eq!(multi_audit.total_inaccessible, 0);

    // Unavailable directory
    let missing = base.join("does_not_exist");
    let missing_audit = run_folder_audit(
        &[missing.to_string_lossy().to_string()],
        Some(&ws),
        &cancel,
        |_| {},
    );
    assert_eq!(missing_audit.status, AuditStatus::CompletedWithErrors);
    assert_eq!(missing_audit.total_inaccessible, 1);
    assert_eq!(missing_audit.inaccessible_entries[0].reason, InaccessibleReason::NotFound);

    // Search investigation against real Windows Start Menu
    let sm_roots = vec![r"C:\ProgramData\Microsoft\Windows\Start Menu".to_string()];
    let cmp_spaces = run_search_comparison(&sm_roots, "command prompt", Some(&ws), &cancel);
    println!(
        "QA Compare 'command prompt': ws_avail={} fs={} ws={} both={} only_fs={} only_ws={}",
        cmp_spaces.windows_search_available,
        cmp_spaces.filesystem_matches.len(),
        cmp_spaces.windows_search_matches.len(),
        cmp_spaces.in_both.len(),
        cmp_spaces.only_in_filesystem.len(),
        cmp_spaces.only_in_windows_search.len(),
    );
    assert!(cmp_spaces.windows_search_available);
    assert!(!cmp_spaces.filesystem_matches.is_empty());
    assert!(!cmp_spaces.windows_search_matches.is_empty());
    assert!(!cmp_spaces.in_both.is_empty());

    let cmp_upper = run_search_comparison(&sm_roots, "COMMAND PROMPT", Some(&ws), &cancel);
    assert_eq!(cmp_upper.windows_search_matches.len(), cmp_spaces.windows_search_matches.len());

    let cmp_underscore = run_search_comparison(&sm_roots, "x86_x64", Some(&ws), &cancel);
    assert!(cmp_underscore.windows_search_available);
    assert!(!cmp_underscore.in_both.is_empty());

    let cmp_missing = run_search_comparison(&sm_roots, "zzz_findproof_nonexistent_qa", Some(&ws), &cancel);
    assert!(cmp_missing.windows_search_available);
    assert_eq!(cmp_missing.filesystem_matches.len(), 0);
    assert_eq!(cmp_missing.windows_search_matches.len(), 0);

    // Export and verify JSON report
    let report_path = base.join("qa_report.json");
    let report = build_report(Some(multi_audit), Some(ws), Some(cmp_spaces));
    export_report_to_path(&report, &report_path.to_string_lossy()).expect("export JSON report");

    let raw_json = fs::read_to_string(&report_path).expect("read exported JSON");
    let parsed: serde_json::Value = serde_json::from_str(&raw_json).expect("valid JSON");
    assert_eq!(parsed["application"], "FindProof");
    assert_eq!(parsed["audit"]["total_folders_inspected"], 6);
    assert_eq!(parsed["audit"]["total_files_discovered"], 9);
    assert_eq!(parsed["windows_search"]["service"]["state"], "running");
    assert!(parsed["comparison"]["windows_search_available"].as_bool().unwrap());
    assert!(parsed["limitations"].as_array().unwrap().len() >= 3);

    // Cleanup all temp files
    let _ = fs::remove_dir_all(base);
}

#[test]
fn qa_dreamshot_directory_matches_both_sets_when_present() {
    let Ok(profile) = std::env::var("USERPROFILE") else {
        println!("Skipping DreamShot live test: USERPROFILE not set.");
        return;
    };
    let candidate_roots = [
        format!(r"{}\OneDrive\Pictures\Criterion Games", profile),
        format!(r"{}\OneDrive\Documents\Pictures\Criterion Games", profile),
    ];
    let Some(root) = candidate_roots.iter().find(|p| std::path::Path::new(p).is_dir()) else {
        println!("Skipping DreamShot live test: folder not present on this machine.");
        return;
    };

    let cancel = AtomicBool::new(false);
    let cmp = run_search_comparison(&[root.clone()], "DreamShot", None, &cancel);
    println!(
        "QA DreamShot ({}): ws_avail={} fs={} ws={} both={} only_fs={} only_ws={}",
        root,
        cmp.windows_search_available,
        cmp.filesystem_matches.len(),
        cmp.windows_search_matches.len(),
        cmp.in_both.len(),
        cmp.only_in_filesystem.len(),
        cmp.only_in_windows_search.len(),
    );
    assert!(cmp.windows_search_available);
    assert_eq!(cmp.only_in_windows_search.len(), 0);
    assert!(!cmp.in_both.is_empty());
}
