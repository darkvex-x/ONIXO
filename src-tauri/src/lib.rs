pub mod commands;
pub mod diagnostics;
pub mod models;

use commands::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::check_windows_search,
            commands::start_folder_audit,
            commands::cancel_folder_audit,
            commands::run_search_investigation,
            commands::get_recommendations,
            commands::get_activity_log,
            commands::export_audit_report,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FindProof application");
}
