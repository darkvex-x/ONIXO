use crate::models::{
    AuditResult, CoverageState, InaccessibleReason, Recommendation, RecommendationSeverity,
    ServiceState, VerificationLevel, WindowsSearchDiagnostics,
};

pub fn generate_recommendations(
    audit: Option<&AuditResult>,
    search: Option<&WindowsSearchDiagnostics>,
) -> Vec<Recommendation> {
    let mut items = Vec::new();

    if let Some(diag) = search {
        match diag.service.state {
            ServiceState::Stopped | ServiceState::Paused => {
                items.push(Recommendation {
                    id: "wsearch-not-running".to_string(),
                    severity: RecommendationSeverity::High,
                    title: "Windows Search service is not running".to_string(),
                    summary: format!(
                        "The Windows Search service (WSearch) reported state {:?}. New or updated files will not be indexed while the service is stopped or paused.",
                        diag.service.state
                    ),
                    affected_locations: vec!["Windows Service: WSearch".to_string()],
                    verification: diag.service.verification.clone(),
                    evidence: diag.service.detail.clone(),
                    suggested_action: "Open Services (services.msc), review 'Windows Search' startup type and status, and start it only if you want Windows indexing active.".to_string(),
                });
            }
            ServiceState::Unavailable | ServiceState::Unknown => {
                items.push(Recommendation {
                    id: "wsearch-unavailable".to_string(),
                    severity: RecommendationSeverity::Medium,
                    title: "Windows Search service status could not be verified".to_string(),
                    summary: "FindProof could not conclusively determine whether the WSearch service is running.".to_string(),
                    affected_locations: vec!["Windows Service: WSearch".to_string()],
                    verification: VerificationLevel::Unavailable,
                    evidence: diag.service.detail.clone(),
                    suggested_action: "Inspect the Windows Search service manually in Services (services.msc) or check whether system policies restrict service queries.".to_string(),
                });
            }
            _ => {}
        }

        if diag.scope_rules_verification == VerificationLevel::Unavailable {
            items.push(Recommendation {
                id: "scope-rules-unavailable".to_string(),
                severity: RecommendationSeverity::Info,
                title: "Index scope configuration could not be read".to_string(),
                summary: "FindProof could not inspect Windows Search CrawlScopeManager rules under the current user permissions.".to_string(),
                affected_locations: vec!["Windows Search CrawlScopeManager".to_string()],
                verification: VerificationLevel::Unavailable,
                evidence: diag.scope_rules_note.clone(),
                suggested_action: "Open Windows Settings > Privacy & security > Searching Windows to review included and excluded folders manually.".to_string(),
            });
        }
    }

    if let Some(a) = audit {
        let permission_paths: Vec<String> = a
            .inaccessible_entries
            .iter()
            .filter(|e| e.reason == InaccessibleReason::PermissionDenied)
            .map(|e| e.path.clone())
            .collect();

        if !permission_paths.is_empty() {
            items.push(Recommendation {
                id: "permission-denied-paths".to_string(),
                severity: RecommendationSeverity::High,
                title: format!(
                    "{} location(s) could not be read due to permissions",
                    permission_paths.len()
                ),
                summary: "FindProof received access denied errors while enumerating these paths. Search tools running under the same account context may also miss files inside them.".to_string(),
                affected_locations: permission_paths.into_iter().take(25).collect(),
                verification: VerificationLevel::Verified,
                evidence: "Confirmed by direct filesystem enumeration returning permission denied.".to_string(),
                suggested_action: "Verify whether these folders intentionally restrict access. Only adjust permissions if you own the data and understand the security impact.".to_string(),
            });
        }

        let missing_paths: Vec<String> = a
            .inaccessible_entries
            .iter()
            .filter(|e| e.reason == InaccessibleReason::NotFound)
            .map(|e| e.path.clone())
            .collect();

        if !missing_paths.is_empty() {
            items.push(Recommendation {
                id: "missing-paths".to_string(),
                severity: RecommendationSeverity::Medium,
                title: format!("{} selected location(s) were not found", missing_paths.len()),
                summary: "One or more audited paths no longer exist or are on a disconnected drive.".to_string(),
                affected_locations: missing_paths.into_iter().take(25).collect(),
                verification: VerificationLevel::Verified,
                evidence: "Filesystem metadata lookup returned NotFound.".to_string(),
                suggested_action: "Confirm the drive is connected and the folder path has not been moved or renamed, then re-run the audit.".to_string(),
            });
        }

        let excluded_roots: Vec<String> = a
            .root_summaries
            .iter()
            .filter(|r| r.coverage.state == CoverageState::RuleExcludesPath)
            .map(|r| r.root_path.clone())
            .collect();

        if !excluded_roots.is_empty() {
            items.push(Recommendation {
                id: "explicitly-excluded-roots".to_string(),
                severity: RecommendationSeverity::Medium,
                title: format!(
                    "{} audited folder(s) match an exclusion rule",
                    excluded_roots.len()
                ),
                summary: "Available Windows Search scope rules contain an exclude entry covering these locations.".to_string(),
                affected_locations: excluded_roots,
                verification: VerificationLevel::Inferred,
                evidence: "Matched against inspected CrawlScopeManager registry rules. Rule precedence may still depend on internal Windows Search state.".to_string(),
                suggested_action: "Review Windows Settings > Privacy & security > Searching Windows > Excluded folders if you expect these folders in Windows Search.".to_string(),
            });
        }

        let outside_roots: Vec<String> = a
            .root_summaries
            .iter()
            .filter(|r| r.coverage.state == CoverageState::OutsideInspectedRules)
            .map(|r| r.root_path.clone())
            .collect();

        if !outside_roots.is_empty() {
            items.push(Recommendation {
                id: "outside-inspected-rules".to_string(),
                severity: RecommendationSeverity::Info,
                title: format!(
                    "{} audited folder(s) are outside inspected index rules",
                    outside_roots.len()
                ),
                summary: "No matching include rule was found in the inspected Windows Search scope configuration for these folders. Windows Search may skip them or rely on unindexed slow search.".to_string(),
                affected_locations: outside_roots,
                verification: VerificationLevel::Inferred,
                evidence: "Compared audited folder path against readable CrawlScopeManager include rules.".to_string(),
                suggested_action: "If you search these folders often, consider adding them via Windows Settings > Privacy & security > Searching Windows > Indexing Options.".to_string(),
            });
        }

        if a.total_skipped_reparse_points > 0 {
            items.push(Recommendation {
                id: "skipped-reparse-points".to_string(),
                severity: RecommendationSeverity::Info,
                title: format!(
                    "{} symlink/reparse point(s) were skipped safely",
                    a.total_skipped_reparse_points
                ),
                summary: "To avoid infinite loops and unexpected cross-volume traversal, FindProof did not follow symlinks, junctions, or cloud placeholder reparse points.".to_string(),
                affected_locations: a.inspected_roots.clone(),
                verification: VerificationLevel::Verified,
                evidence: "Detected via filesystem reparse point attributes during audit.".to_string(),
                suggested_action: "If missing files live behind a junction or symlink, select the real target folder directly for auditing.".to_string(),
            });
        }
    }

    items
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{
        AuditStatus, FolderAuditSummary, FolderIndexCoverage, InaccessibleEntry, ServiceDiagnostics,
    };

    #[test]
    fn generates_high_severity_recommendation_when_wsearch_stopped() {
        let diag = WindowsSearchDiagnostics {
            checked_at: "2026-01-01T00:00:00Z".to_string(),
            platform_supported: true,
            service: ServiceDiagnostics {
                service_name: "WSearch".to_string(),
                state: ServiceState::Stopped,
                start_type: Some("Disabled".to_string()),
                verification: VerificationLevel::Verified,
                detail: "Service stopped".to_string(),
                os_error_code: None,
            },
            scope_rules_verification: VerificationLevel::Unavailable,
            scope_rules: vec![],
            scope_rules_note: "Denied".to_string(),
            limitations: vec![],
            errors: vec![],
        };
        let recs = generate_recommendations(None, Some(&diag));
        assert!(recs.iter().any(|r| r.id == "wsearch-not-running" && r.severity == RecommendationSeverity::High));
    }

    #[test]
    fn generates_permission_recommendation_for_denied_entries() {
        let audit = AuditResult {
            audit_id: "1".to_string(),
            started_at: "2026-01-01T00:00:00Z".to_string(),
            completed_at: "2026-01-01T00:00:01Z".to_string(),
            status: AuditStatus::CompletedWithErrors,
            inspected_roots: vec!["C:\\Example".to_string()],
            total_folders_inspected: 1,
            total_files_discovered: 0,
            total_inaccessible: 1,
            total_skipped_reparse_points: 0,
            duration_ms: 10,
            root_summaries: vec![FolderAuditSummary {
                root_path: "C:\\Example".to_string(),
                folders_inspected: 1,
                files_discovered: 0,
                inaccessible_count: 1,
                skipped_reparse_points: 0,
                duration_ms: 10,
                coverage: FolderIndexCoverage {
                    state: CoverageState::OutsideInspectedRules,
                    verification: VerificationLevel::Inferred,
                    matched_rule: None,
                    explanation: "Outside rules".to_string(),
                },
            }],
            inaccessible_entries: vec![InaccessibleEntry {
                path: "C:\\Example\\Private".to_string(),
                reason: InaccessibleReason::PermissionDenied,
                detail: "Access is denied.".to_string(),
                os_error_code: Some(5),
            }],
            errors: vec![],
        };
        let recs = generate_recommendations(Some(&audit), None);
        assert!(recs.iter().any(|r| r.id == "permission-denied-paths"));
        assert!(recs.iter().any(|r| r.id == "outside-inspected-rules"));
    }
}
