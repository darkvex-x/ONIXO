use crate::models::{
    CoverageState, FolderIndexCoverage, IndexScopeRule, RuleKind, ServiceDiagnostics, ServiceState,
    VerificationLevel, WindowsSearchDiagnostics,
};
use chrono::Utc;

pub fn normalize_windows_path(path: &str) -> String {
    let mut s = path.trim().replace('/', "\\");
    while s.len() > 3 && s.ends_with('\\') {
        s.pop();
    }
    s.to_lowercase()
}

pub fn decode_crawl_scope_url(raw_url: &str) -> String {
    let trimmed = raw_url.trim();
    // Common Windows Search formats on Windows 10/11:
    //   file:///C:/Users/Name/Documents/
    //   file:///C:[{guid}]/Users/Name/
    //   file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\Users\Name\
    let without_scheme = if let Some(rest) = trimmed.strip_prefix("file:///") {
        rest
    } else if let Some(rest) = trimmed.strip_prefix("FILE:///") {
        rest
    } else if let Some(rest) = trimmed.strip_prefix("file://") {
        rest
    } else {
        return trimmed.to_string();
    };

    let normalized = without_scheme.replace('/', "\\");

    // Strip optional volume GUID bracket segment:
    //   C:\[guid]\rest -> C:\rest
    //   C:[guid]\rest  -> C:\rest
    let cleaned = if normalized.len() >= 4 && normalized.as_bytes()[1] == b':' {
        if normalized[2..].starts_with("\\[") {
            if let Some(end_rel) = normalized[3..].find(']') {
                let after = &normalized[3 + end_rel + 1..];
                if after.is_empty() || after.starts_with('\\') {
                    format!("{}{}", &normalized[0..2], after)
                } else {
                    format!("{}\\{}", &normalized[0..2], after)
                }
            } else {
                normalized
            }
        } else if normalized[2..].starts_with('[') {
            if let Some(end_rel) = normalized[3..].find(']') {
                let after = &normalized[3 + end_rel + 1..];
                if after.is_empty() || after.starts_with('\\') {
                    format!("{}{}", &normalized[0..2], after)
                } else {
                    format!("{}\\{}", &normalized[0..2], after)
                }
            } else {
                normalized
            }
        } else {
            normalized
        }
    } else {
        normalized
    };

    cleaned
}

fn path_matches_rule(target_norm: &str, rule_norm: &str) -> bool {
    if rule_norm.is_empty() {
        return false;
    }

    // Fast path when rule contains no wildcard segments
    if !rule_norm.contains('*') {
        return target_norm == rule_norm
            || (rule_norm.ends_with('\\') && target_norm.starts_with(rule_norm))
            || (target_norm.starts_with(rule_norm)
                && target_norm.as_bytes().get(rule_norm.len()) == Some(&b'\\'));
    }

    // Segment-wise prefix match supporting `*` wildcards (e.g., C:\Users\*\AppData\Local\Temp)
    let rule_segs: Vec<&str> = rule_norm.split('\\').filter(|s| !s.is_empty()).collect();
    let target_segs: Vec<&str> = target_norm.split('\\').filter(|s| !s.is_empty()).collect();
    if target_segs.len() < rule_segs.len() {
        return false;
    }
    rule_segs
        .iter()
        .zip(target_segs.iter())
        .all(|(r, t)| *r == "*" || r == t)
}

pub fn evaluate_folder_coverage(
    folder_path: &str,
    search_diag: Option<&WindowsSearchDiagnostics>,
) -> FolderIndexCoverage {
    let Some(diag) = search_diag else {
        return FolderIndexCoverage {
            state: CoverageState::Unavailable,
            verification: VerificationLevel::Unavailable,
            matched_rule: None,
            explanation: "Windows Search diagnostics were not available during this audit."
                .to_string(),
        };
    };

    if diag.scope_rules_verification == VerificationLevel::Unavailable
        || diag.scope_rules.is_empty()
    {
        return FolderIndexCoverage {
            state: CoverageState::Unavailable,
            verification: VerificationLevel::Unavailable,
            matched_rule: None,
            explanation: "Windows Search scope rules could not be read under current permissions, so coverage cannot be determined."
                .to_string(),
        };
    }

    let target = normalize_windows_path(folder_path);

    // Pick the most specific matching rule:
    //   1. Higher path segment depth wins (so C:\Users\*\AppData beats C:\Users\VeryLongUserName)
    //   2. More non-wildcard segments win at equal depth
    //   3. Longer normalized path wins
    //   4. On an exact tie, Exclude takes conservative precedence over Include
    let mut best_match: Option<(&IndexScopeRule, (usize, usize, usize, u8))> = None;
    for rule in &diag.scope_rules {
        let rule_norm = normalize_windows_path(&rule.path);
        if rule_norm.is_empty() {
            continue;
        }
        if path_matches_rule(&target, &rule_norm) {
            let segs: Vec<&str> = rule_norm.split('\\').filter(|s| !s.is_empty()).collect();
            let seg_depth = segs.len();
            let literal_segs = segs.iter().filter(|s| **s != "*").count();
            let kind_rank = match rule.rule_kind {
                RuleKind::Exclude => 2,
                RuleKind::Include => 1,
                RuleKind::Unknown => 0,
            };
            let score = (seg_depth, literal_segs, rule_norm.len(), kind_rank);
            if best_match.map_or(true, |(_, best_score)| score > best_score) {
                best_match = Some((rule, score));
            }
        }
    }

    match best_match {
        Some((rule, _)) if rule.rule_kind == RuleKind::Exclude => FolderIndexCoverage {
            state: CoverageState::RuleExcludesPath,
            verification: VerificationLevel::Inferred,
            matched_rule: Some(rule.path.clone()),
            explanation: format!(
                "Inferred from CrawlScopeManager rules: most specific matching rule '{}' is an exclude rule. Actual runtime index state is not guaranteed.",
                rule.path
            ),
        },
        Some((rule, _)) if rule.rule_kind == RuleKind::Include => FolderIndexCoverage {
            state: CoverageState::RuleIncludesParent,
            verification: VerificationLevel::Inferred,
            matched_rule: Some(rule.path.clone()),
            explanation: format!(
                "Inferred from CrawlScopeManager rules: covered by include rule '{}'. This does NOT guarantee every subfolder or file is fully indexed.",
                rule.path
            ),
        },
        _ => FolderIndexCoverage {
            state: CoverageState::OutsideInspectedRules,
            verification: VerificationLevel::Inferred,
            matched_rule: None,
            explanation: "No matching include rule was found in the inspected CrawlScopeManager configuration. Windows Search may still include it via other system policies not readable here."
                .to_string(),
        },
    }
}

#[cfg(windows)]
fn to_wide_null(s: &str) -> Vec<u16> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
}

#[cfg(windows)]
fn query_wsearch_service() -> ServiceDiagnostics {
    use windows_sys::Win32::Foundation::{GetLastError, ERROR_ACCESS_DENIED};
    use windows_sys::Win32::System::Services::{
        CloseServiceHandle, OpenSCManagerW, OpenServiceW, QueryServiceConfigW,
        QueryServiceStatusEx, QUERY_SERVICE_CONFIGW, SC_MANAGER_CONNECT, SC_STATUS_PROCESS_INFO,
        SERVICE_AUTO_START, SERVICE_BOOT_START, SERVICE_CONTINUE_PENDING, SERVICE_DEMAND_START,
        SERVICE_DISABLED, SERVICE_PAUSED, SERVICE_PAUSE_PENDING, SERVICE_QUERY_CONFIG,
        SERVICE_QUERY_STATUS, SERVICE_RUNNING, SERVICE_START_PENDING, SERVICE_STATUS_PROCESS,
        SERVICE_STOPPED, SERVICE_STOP_PENDING, SERVICE_SYSTEM_START,
    };

    unsafe {
        let scm = OpenSCManagerW(std::ptr::null(), std::ptr::null(), SC_MANAGER_CONNECT);
        if scm.is_null() {
            let code = GetLastError() as i32;
            return ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Unavailable,
                start_type: None,
                verification: VerificationLevel::Unavailable,
                detail: format!("OpenSCManagerW failed (error {}).", code),
                os_error_code: Some(code),
            };
        }

        let svc_name = to_wide_null("WSearch");
        let svc = OpenServiceW(
            scm,
            svc_name.as_ptr(),
            SERVICE_QUERY_STATUS | SERVICE_QUERY_CONFIG,
        );

        // Fallback to status-only if config permission is denied
        let (svc, can_query_config) = if svc.is_null() {
            let first_err = GetLastError() as i32;
            if first_err == ERROR_ACCESS_DENIED as i32 {
                let s2 = OpenServiceW(scm, svc_name.as_ptr(), SERVICE_QUERY_STATUS);
                if s2.is_null() {
                    let code = GetLastError() as i32;
                    CloseServiceHandle(scm);
                    return ServiceDiagnostics {
                        service_name: "WSearch".to_string(),
                        state: ServiceState::Unavailable,
                        start_type: None,
                        verification: VerificationLevel::Unavailable,
                        detail: format!("OpenServiceW(WSearch) denied or failed (error {}).", code),
                        os_error_code: Some(code),
                    };
                }
                (s2, false)
            } else {
                CloseServiceHandle(scm);
                return ServiceDiagnostics {
                    service_name: "WSearch".to_string(),
                    state: ServiceState::Unavailable,
                    start_type: None,
                    verification: VerificationLevel::Unavailable,
                    detail: format!("OpenServiceW(WSearch) failed (error {}).", first_err),
                    os_error_code: Some(first_err),
                };
            }
        } else {
            (svc, true)
        };

        let mut ssp: SERVICE_STATUS_PROCESS = std::mem::zeroed();
        let mut bytes_needed: u32 = 0;
        let ok = QueryServiceStatusEx(
            svc,
            SC_STATUS_PROCESS_INFO,
            &mut ssp as *mut _ as *mut u8,
            std::mem::size_of::<SERVICE_STATUS_PROCESS>() as u32,
            &mut bytes_needed,
        );

        if ok == 0 {
            let code = GetLastError() as i32;
            CloseServiceHandle(svc);
            CloseServiceHandle(scm);
            return ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Unavailable,
                start_type: None,
                verification: VerificationLevel::Unavailable,
                detail: format!("QueryServiceStatusEx failed (error {}).", code),
                os_error_code: Some(code),
            };
        }

        let state = match ssp.dwCurrentState {
            SERVICE_RUNNING => ServiceState::Running,
            SERVICE_STOPPED => ServiceState::Stopped,
            SERVICE_START_PENDING => ServiceState::StartPending,
            SERVICE_STOP_PENDING => ServiceState::StopPending,
            SERVICE_PAUSED => ServiceState::Paused,
            SERVICE_PAUSE_PENDING => ServiceState::PausePending,
            SERVICE_CONTINUE_PENDING => ServiceState::ContinuePending,
            _ => ServiceState::Unknown,
        };

        let start_type = if can_query_config {
            let mut needed_cfg: u32 = 0;
            let _ = QueryServiceConfigW(svc, std::ptr::null_mut(), 0, &mut needed_cfg);
            if needed_cfg > 0 {
                let mut buf = vec![0u8; needed_cfg as usize];
                let cfg_ptr = buf.as_mut_ptr() as *mut QUERY_SERVICE_CONFIGW;
                if QueryServiceConfigW(svc, cfg_ptr, needed_cfg, &mut needed_cfg) != 0 {
                    let st = (*cfg_ptr).dwStartType;
                    Some(
                        match st {
                            SERVICE_AUTO_START => "Automatic",
                            SERVICE_DEMAND_START => "Manual",
                            SERVICE_DISABLED => "Disabled",
                            SERVICE_BOOT_START => "Boot",
                            SERVICE_SYSTEM_START => "System",
                            _ => "Unknown",
                        }
                        .to_string(),
                    )
                } else {
                    None
                }
            } else {
                None
            }
        } else {
            None
        };

        CloseServiceHandle(svc);
        CloseServiceHandle(scm);

        let detail = format!(
            "Queried live Windows Service Control Manager (state: {:?}{}).",
            state,
            start_type
                .as_ref()
                .map(|s| format!(", start type: {}", s))
                .unwrap_or_default()
        );

        ServiceDiagnostics {
            service_name: "WSearch".to_string(),
            state,
            start_type,
            verification: VerificationLevel::Verified,
            detail,
            os_error_code: None,
        }
    }
}

#[cfg(windows)]
fn read_reg_dword(hkey: windows_sys::Win32::System::Registry::HKEY, name: &str) -> Option<u32> {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{RegQueryValueExW, REG_DWORD};

    let wname = to_wide_null(name);
    let mut val_type: u32 = 0;
    let mut data: u32 = 0;
    let mut size: u32 = std::mem::size_of::<u32>() as u32;
    unsafe {
        let rc = RegQueryValueExW(
            hkey,
            wname.as_ptr(),
            std::ptr::null(),
            &mut val_type,
            &mut data as *mut u32 as *mut u8,
            &mut size,
        );
        if rc == ERROR_SUCCESS && val_type == REG_DWORD {
            Some(data)
        } else {
            None
        }
    }
}

#[cfg(windows)]
fn read_reg_string(hkey: windows_sys::Win32::System::Registry::HKEY, name: &str) -> Option<String> {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{RegQueryValueExW, REG_EXPAND_SZ, REG_SZ};

    let wname = to_wide_null(name);
    let mut val_type: u32 = 0;
    let mut size: u32 = 0;
    unsafe {
        let rc = RegQueryValueExW(
            hkey,
            wname.as_ptr(),
            std::ptr::null(),
            &mut val_type,
            std::ptr::null_mut(),
            &mut size,
        );
        if rc != ERROR_SUCCESS || (val_type != REG_SZ && val_type != REG_EXPAND_SZ) || size == 0 {
            return None;
        }
        let mut buf = vec![0u16; (size as usize + 1) / 2];
        let rc2 = RegQueryValueExW(
            hkey,
            wname.as_ptr(),
            std::ptr::null(),
            &mut val_type,
            buf.as_mut_ptr() as *mut u8,
            &mut size,
        );
        if rc2 != ERROR_SUCCESS {
            return None;
        }
        let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        Some(String::from_utf16_lossy(&buf[..end]))
    }
}

#[cfg(windows)]
fn read_crawl_scope_rules() -> (VerificationLevel, Vec<IndexScopeRule>, String) {
    use windows_sys::Win32::Foundation::{ERROR_ACCESS_DENIED, ERROR_NO_MORE_ITEMS, ERROR_SUCCESS};
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegEnumKeyExW, RegOpenKeyExW, HKEY, HKEY_LOCAL_MACHINE, KEY_READ,
    };

    const SUBKEY: &str = r"SOFTWARE\Microsoft\Windows Search\CrawlScopeManager\Windows\SystemIndex\WorkingSetRules";
    let wsubkey = to_wide_null(SUBKEY);
    let mut root_key: HKEY = std::ptr::null_mut();

    unsafe {
        let rc = RegOpenKeyExW(HKEY_LOCAL_MACHINE, wsubkey.as_ptr(), 0, KEY_READ, &mut root_key);
        if rc != ERROR_SUCCESS {
            let note = if rc == ERROR_ACCESS_DENIED {
                format!(
                    "Access denied reading HKLM\\{} under current user permissions (error {}).",
                    SUBKEY, rc
                )
            } else {
                format!(
                    "Could not open HKLM\\{} (Windows error {}).",
                    SUBKEY, rc
                )
            };
            return (VerificationLevel::Unavailable, Vec::new(), note);
        }

        let mut rules = Vec::new();
        let mut index: u32 = 0;

        loop {
            let mut name_buf = [0u16; 256];
            let mut name_len: u32 = name_buf.len() as u32;
            let enum_rc = RegEnumKeyExW(
                root_key,
                index,
                name_buf.as_mut_ptr(),
                &mut name_len,
                std::ptr::null(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            );
            if enum_rc == ERROR_NO_MORE_ITEMS {
                break;
            }
            if enum_rc != ERROR_SUCCESS {
                index += 1;
                continue;
            }

            let child_name = String::from_utf16_lossy(&name_buf[..name_len as usize]);
            let wchild = to_wide_null(&child_name);
            let mut child_key: HKEY = std::ptr::null_mut();
            if RegOpenKeyExW(root_key, wchild.as_ptr(), 0, KEY_READ, &mut child_key) == ERROR_SUCCESS
            {
                if let Some(raw_url) = read_reg_string(child_key, "URL") {
                    if raw_url.to_lowercase().starts_with("file:") {
                        let include_val = read_reg_dword(child_key, "Include");
                        let default_val = read_reg_dword(child_key, "Default");
                        let rule_kind = match include_val {
                            Some(1) => RuleKind::Include,
                            Some(0) => RuleKind::Exclude,
                            _ => RuleKind::Unknown,
                        };
                        let decoded = decode_crawl_scope_url(&raw_url);
                        rules.push(IndexScopeRule {
                            path: decoded,
                            raw_url,
                            rule_kind,
                            is_default: default_val.map(|v| v != 0),
                            source: "HKLM CrawlScopeManager WorkingSetRules".to_string(),
                        });
                    }
                }
                RegCloseKey(child_key);
            }

            index += 1;
        }

        RegCloseKey(root_key);

        if rules.is_empty() {
            (
                VerificationLevel::Unavailable,
                rules,
                "Registry key opened, but no readable file:// scope rules were found.".to_string(),
            )
        } else {
            rules.sort_by_key(|r| r.path.to_lowercase());
            let count = rules.len();
            (
                VerificationLevel::Verified,
                rules,
                format!(
                    "Read {} file:// scope rule(s) directly from HKLM CrawlScopeManager WorkingSetRules. Note: rule presence does not guarantee every file is indexed.",
                    count
                ),
            )
        }
    }
}

#[cfg(windows)]
pub fn inspect_windows_search() -> WindowsSearchDiagnostics {
    let service = query_wsearch_service();
    let (scope_rules_verification, scope_rules, scope_rules_note) = read_crawl_scope_rules();

    let mut errors = Vec::new();
    if let Some(code) = service.os_error_code {
        errors.push(format!("WSearch service query returned OS error {}.", code));
    }

    let limitations = vec![
        "CrawlScopeManager registry rules indicate configured include/exclude scopes, not per-file indexing completion.".to_string(),
        "Live Windows Search catalog health (corruption, pending crawl queue, or indexer backoff) is not directly exposed without elevated or undocumented interfaces.".to_string(),
    ];

    WindowsSearchDiagnostics {
        checked_at: Utc::now().to_rfc3339(),
        platform_supported: true,
        service,
        scope_rules_verification,
        scope_rules,
        scope_rules_note,
        limitations,
        errors,
    }
}

#[cfg(not(windows))]
pub fn inspect_windows_search() -> WindowsSearchDiagnostics {
    WindowsSearchDiagnostics {
        checked_at: Utc::now().to_rfc3339(),
        platform_supported: false,
        service: ServiceDiagnostics {
            service_name: "WSearch".to_string(),
            state: ServiceState::Unavailable,
            start_type: None,
            verification: VerificationLevel::Unavailable,
            detail: "Windows Search service diagnostics are only supported on Windows.".to_string(),
            os_error_code: None,
        },
        scope_rules_verification: VerificationLevel::Unavailable,
        scope_rules: Vec::new(),
        scope_rules_note: "Not running on Windows.".to_string(),
        limitations: vec!["Platform is not Windows.".to_string()],
        errors: Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_file_urls_with_and_without_volume_guid() {
        assert_eq!(
            decode_crawl_scope_url("file:///C:/Users/Alice/Documents/"),
            r"C:\Users\Alice\Documents\"
        );
        assert_eq!(
            decode_crawl_scope_url("file:///C:[{12345678-1234-1234-1234-123456789012}]/Users/Alice/"),
            r"C:\Users\Alice\"
        );
        // Real Windows 11 format observed in HKLM WorkingSetRules
        assert_eq!(
            decode_crawl_scope_url(r"file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\Users\Alice\"),
            r"C:\Users\Alice\"
        );
        assert_eq!(
            decode_crawl_scope_url(r"file:///C:\[13e073f2-d94f-42b8-b631-b15d19fdac78]\ProgramData\Microsoft\Windows\Start Menu\"),
            r"C:\ProgramData\Microsoft\Windows\Start Menu\"
        );
    }

    #[test]
    fn wildcard_deeper_exclude_beats_shallower_include_with_longer_name() {
        let diag = WindowsSearchDiagnostics {
            checked_at: "2026-01-01T00:00:00Z".to_string(),
            platform_supported: true,
            service: ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Running,
                start_type: Some("Automatic".to_string()),
                verification: VerificationLevel::Verified,
                detail: "Running".to_string(),
                os_error_code: None,
            },
            scope_rules_verification: VerificationLevel::Verified,
            scope_rules: vec![
                IndexScopeRule {
                    path: r"C:\Users\VeryLongUserProfileName".to_string(),
                    raw_url: "file:///C:/Users/VeryLongUserProfileName".to_string(),
                    rule_kind: RuleKind::Include,
                    is_default: Some(true),
                    source: "test".to_string(),
                },
                IndexScopeRule {
                    path: r"C:\Users\*\AppData".to_string(),
                    raw_url: "file:///C:/Users/*/AppData".to_string(),
                    rule_kind: RuleKind::Exclude,
                    is_default: Some(true),
                    source: "test".to_string(),
                },
            ],
            scope_rules_note: "ok".to_string(),
            limitations: vec![],
            errors: vec![],
        };

        let cov = evaluate_folder_coverage(
            r"C:\Users\VeryLongUserProfileName\AppData\Local",
            Some(&diag),
        );
        assert_eq!(cov.state, CoverageState::RuleExcludesPath);
        assert_eq!(cov.verification, VerificationLevel::Inferred);
    }

    #[test]
    fn matches_wildcard_exclusion_rules() {
        assert!(path_matches_rule(
            r"c:\users\alice\appdata\local\microsoft\windows\temporary internet files\cache",
            r"c:\users\*\appdata\local\microsoft\windows\temporary internet files"
        ));
        assert!(!path_matches_rule(
            r"c:\users\alice\documents",
            r"c:\users\*\appdata\local\microsoft\windows\temporary internet files"
        ));
    }

    #[test]
    fn evaluates_longest_matching_rule_precedence() {
        let diag = WindowsSearchDiagnostics {
            checked_at: "2026-01-01T00:00:00Z".to_string(),
            platform_supported: true,
            service: ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Running,
                start_type: Some("Automatic".to_string()),
                verification: VerificationLevel::Verified,
                detail: "Running".to_string(),
                os_error_code: None,
            },
            scope_rules_verification: VerificationLevel::Verified,
            scope_rules: vec![
                IndexScopeRule {
                    path: r"C:\Users\Alice".to_string(),
                    raw_url: "file:///C:/Users/Alice".to_string(),
                    rule_kind: RuleKind::Include,
                    is_default: Some(true),
                    source: "test".to_string(),
                },
                IndexScopeRule {
                    path: r"C:\Users\Alice\AppData".to_string(),
                    raw_url: "file:///C:/Users/Alice/AppData".to_string(),
                    rule_kind: RuleKind::Exclude,
                    is_default: Some(true),
                    source: "test".to_string(),
                },
            ],
            scope_rules_note: "ok".to_string(),
            limitations: vec![],
            errors: vec![],
        };

        let cov_included = evaluate_folder_coverage(r"C:\Users\Alice\Documents", Some(&diag));
        assert_eq!(cov_included.state, CoverageState::RuleIncludesParent);
        assert_eq!(cov_included.verification, VerificationLevel::Inferred);

        let cov_excluded = evaluate_folder_coverage(r"C:\Users\Alice\AppData\Local", Some(&diag));
        assert_eq!(cov_excluded.state, CoverageState::RuleExcludesPath);
        assert_eq!(cov_excluded.verification, VerificationLevel::Inferred);

        let cov_outside = evaluate_folder_coverage(r"D:\Archive", Some(&diag));
        assert_eq!(cov_outside.state, CoverageState::OutsideInspectedRules);
    }
}
