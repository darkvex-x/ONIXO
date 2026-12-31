use crate::diagnostics::audit::run_folder_audit;
use crate::diagnostics::comparison::run_search_comparison;
use crate::diagnostics::recommendations::generate_recommendations;
use crate::diagnostics::report::{build_report, export_report_to_path, redact_report_paths};
use crate::diagnostics::windows_search::inspect_windows_search;
use crate::models::{
    ActivityItem, AuditResult, AuditStatus, Recommendation, SearchComparisonResult,
    WindowsSearchDiagnostics,
};
use chrono::Utc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};
use uuid::Uuid;

pub struct AppState {
    pub cancel_flag: Arc<AtomicBool>,
    pub audit_running: Arc<AtomicBool>,
    pub last_audit: Mutex<Option<AuditResult>>,
    pub last_windows_search: Mutex<Option<WindowsSearchDiagnostics>>,
    pub last_comparison: Mutex<Option<SearchComparisonResult>>,
    pub activity: Mutex<Vec<ActivityItem>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            cancel_flag: Arc::new(AtomicBool::new(false)),
            audit_running: Arc::new(AtomicBool::new(false)),
            last_audit: Mutex::new(None),
            last_windows_search: Mutex::new(None),
            last_comparison: Mutex::new(None),
            activity: Mutex::new(Vec::new()),
        }
    }
}

fn push_activity(state: &AppState, category: &str, message: String, status: &str) {
    if let Ok(mut list) = state.activity.lock() {
        list.insert(
            0,
            ActivityItem {
                id: Uuid::new_v4().to_string(),
                timestamp: Utc::now().to_rfc3339(),
                category: category.to_string(),
                message,
                status: status.to_string(),
            },
        );
        if list.len() > 25 {
            list.truncate(25);
        }
    }
}

#[tauri::command]
pub async fn check_windows_search(state: State<'_, AppState>) -> Result<WindowsSearchDiagnostics, String> {
    let diag = tauri::async_runtime::spawn_blocking(inspect_windows_search)
        .await
        .map_err(|e| format!("Windows Search diagnostic task failed: {}", e))?;

    let status_str = match diag.service.state {
        crate::models::ServiceState::Running => "ok",
        crate::models::ServiceState::Stopped | crate::models::ServiceState::Paused => "warn",
        _ => "info",
    };
    push_activity(
        &state,
        "Windows Search",
        format!(
            "Checked WSearch service ({:?}); {} scope rule(s) read.",
            diag.service.state,
            diag.scope_rules.len()
        ),
        status_str,
    );

    if let Ok(mut guard) = state.last_windows_search.lock() {
        *guard = Some(diag.clone());
    }

    Ok(diag)
}

#[tauri::command]
pub async fn start_folder_audit(
    app: AppHandle,
    state: State<'_, AppState>,
    roots: Vec<String>,
) -> Result<AuditResult, String> {
    if roots.is_empty() {
        return Err("Select at least one folder before starting an audit.".to_string());
    }
    if state.audit_running.swap(true, Ordering::SeqCst) {
        return Err("An audit is already running.".to_string());
    }

    state.cancel_flag.store(false, Ordering::SeqCst);
    let cancel = Arc::clone(&state.cancel_flag);
    let running = Arc::clone(&state.audit_running);
    let cached_ws = state.last_windows_search.lock().ok().and_then(|g| g.clone());

    let app_clone = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        // Refresh Windows Search diagnostics automatically if not yet checked
        let ws_diag = cached_ws.unwrap_or_else(inspect_windows_search);
        let audit = run_folder_audit(&roots, Some(&ws_diag), &cancel, |event| {
            let _ = app_clone.emit("audit-progress", event);
        });
        running.store(false, Ordering::SeqCst);
        (audit, ws_diag)
    })
    .await
    .map_err(|e| {
        state.audit_running.store(false, Ordering::SeqCst);
        format!("Audit task failed: {}", e)
    })?;

    let (audit, ws_diag) = result;

    if let Ok(mut g) = state.last_windows_search.lock() {
        *g = Some(ws_diag);
    }
    if let Ok(mut g) = state.last_audit.lock() {
        *g = Some(audit.clone());
    }

    let status_str = match audit.status {
        AuditStatus::Completed => "ok",
        AuditStatus::Cancelled => "info",
        AuditStatus::CompletedWithErrors => "warn",
    };
    push_activity(
        &state,
        "Folder Audit",
        format!(
            "{:?}: {} folder(s), {} file(s), {} inaccessible.",
            audit.status,
            audit.total_folders_inspected,
            audit.total_files_discovered,
            audit.total_inaccessible
        ),
        status_str,
    );

    Ok(audit)
}

#[tauri::command]
pub fn cancel_folder_audit(state: State<'_, AppState>) -> Result<bool, String> {
    state.cancel_flag.store(true, Ordering::SeqCst);
    Ok(state.audit_running.load(Ordering::SeqCst))
}

#[tauri::command]
pub async fn run_search_investigation(
    state: State<'_, AppState>,
    roots: Vec<String>,
    query: String,
) -> Result<SearchComparisonResult, String> {
    if roots.is_empty() {
        return Err("Select at least one folder to investigate.".to_string());
    }
    if query.trim().is_empty() {
        return Err("Enter a file name or keyword to compare.".to_string());
    }

    let cancel = Arc::new(AtomicBool::new(false));
    let cached_ws = state.last_windows_search.lock().ok().and_then(|g| g.clone());

    let cmp = tauri::async_runtime::spawn_blocking(move || {
        run_search_comparison(&roots, &query, cached_ws.as_ref(), &cancel)
    })
    .await
    .map_err(|e| format!("Search comparison task failed: {}", e))?;

    if let Ok(mut g) = state.last_comparison.lock() {
        *g = Some(cmp.clone());
    }

    push_activity(
        &state,
        "Search Investigation",
        format!(
            "Compared '{}': {} filesystem, {} Windows Search.",
            cmp.query,
            cmp.filesystem_matches.len(),
            cmp.windows_search_matches.len()
        ),
        if cmp.windows_search_available { "ok" } else { "info" },
    );

    Ok(cmp)
}

#[tauri::command]
pub fn get_recommendations(state: State<'_, AppState>) -> Result<Vec<Recommendation>, String> {
    let audit = state.last_audit.lock().ok().and_then(|g| g.clone());
    let ws = state.last_windows_search.lock().ok().and_then(|g| g.clone());
    Ok(generate_recommendations(audit.as_ref(), ws.as_ref()))
}

#[tauri::command]
pub fn get_activity_log(state: State<'_, AppState>) -> Result<Vec<ActivityItem>, String> {
    Ok(state.activity.lock().map(|g| g.clone()).unwrap_or_default())
}

#[tauri::command]
pub fn export_audit_report(
    state: State<'_, AppState>,
    target_path: String,
    redact_paths: Option<bool>,
) -> Result<String, String> {
    let audit = state.last_audit.lock().ok().and_then(|g| g.clone());
    let ws = state.last_windows_search.lock().ok().and_then(|g| g.clone());
    let cmp = state.last_comparison.lock().ok().and_then(|g| g.clone());

    let mut report = build_report(audit, ws, cmp);
    if redact_paths.unwrap_or(false) {
        let profile = std::env::var("USERPROFILE").ok();
        redact_report_paths(&mut report, profile.as_deref());
    }
    export_report_to_path(&report, &target_path)?;

    push_activity(
        &state,
        "Report Export",
        format!(
            "Exported {}JSON report to {}",
            if redact_paths.unwrap_or(false) { "redacted " } else { "" },
            target_path
        ),
        "ok",
    );

    Ok(target_path)
}
