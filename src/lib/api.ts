import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  ActivityItem,
  AuditProgressEvent,
  AuditResult,
  Recommendation,
  SearchComparisonResult,
  WindowsSearchDiagnostics,
} from "../types/diagnostics";

export function checkWindowsSearch(): Promise<WindowsSearchDiagnostics> {
  return invoke<WindowsSearchDiagnostics>("check_windows_search");
}

export function startFolderAudit(roots: string[]): Promise<AuditResult> {
  return invoke<AuditResult>("start_folder_audit", { roots });
}

export function cancelFolderAudit(): Promise<boolean> {
  return invoke<boolean>("cancel_folder_audit");
}

export function runSearchInvestigation(
  roots: string[],
  query: string
): Promise<SearchComparisonResult> {
  return invoke<SearchComparisonResult>("run_search_investigation", { roots, query });
}

export function getRecommendations(): Promise<Recommendation[]> {
  return invoke<Recommendation[]>("get_recommendations");
}

export function getActivityLog(): Promise<ActivityItem[]> {
  return invoke<ActivityItem[]>("get_activity_log");
}

export function exportAuditReport(
  targetPath: string,
  redactPaths = false
): Promise<string> {
  return invoke<string>("export_audit_report", { targetPath, redactPaths });
}

export function onAuditProgress(
  handler: (event: AuditProgressEvent) => void
): Promise<UnlistenFn> {
  return listen<AuditProgressEvent>("audit-progress", (e) => handler(e.payload));
}

export async function pickFolders(multiple: boolean): Promise<string[]> {
  const selected = await open({
    directory: true,
    multiple,
    title: multiple ? "Select folders to audit" : "Select a folder to audit",
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickReportSavePath(): Promise<string | null> {
  const stamp = new Date().toISOString().slice(0, 10);
  const path = await save({
    title: "Export FindProof Diagnostic Report",
    defaultPath: `findproof-report-${stamp}.json`,
    filters: [{ name: "JSON Report", extensions: ["json"] }],
  });
  return path ?? null;
}
