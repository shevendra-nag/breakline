export type Role = 'owner' | 'admin' | 'operator' | 'viewer';
export type DeploymentStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  created_at: string;
}
export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  repository_url: string | null;
  created_at: string;
  updated_at: string;
}
export interface Environment {
  id: string;
  project_id: string;
  name: string;
  slug: string;
  is_production: boolean;
  created_at: string;
}
export interface Deployment {
  id: string;
  project_id: string;
  environment_id: string;
  project_name: string;
  environment_name: string;
  version: string;
  commit_sha: string | null;
  branch: string | null;
  triggered_by: string;
  description: string;
  status: DeploymentStatus;
  started_at: string;
  finished_at: string | null;
  created_at: string;
}
export interface Activity {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  detail: string;
  created_at: string;
}
export interface TrendDay { day: string; total: number; succeeded: number; failed: number }
export interface Overview {
  metrics: { projects: number; environments: number; deployments: number; running: number; succeeded: number; failed: number };
  trend: TrendDay[];
  recent_deployments: Deployment[];
  activities: Activity[];
}

export interface Monitor {
  id: string;
  project_id: string;
  environment_id: string;
  environment_name: string;
  project_name: string;
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  expected_status: number;
  interval_seconds: number;
  timeout_seconds: number;
  enabled: boolean;
  last_status: 'up' | 'down' | 'unknown';
  last_http_status: number | null;
  last_latency_ms: number | null;
  last_checked_at: string | null;
  consecutive_failures: number;
  created_at: string;
  checks_24h: number;
  uptime_24h: number | null;
}
export interface MonitorSummary {
  total: number; active: number; up: number; down: number; unknown: number;
  checks_24h: number; uptime_24h: number | null; avg_latency_ms: number | null;
}
export interface MonitorCheck {
  id: number; status: 'up' | 'down'; http_status: number | null;
  latency_ms: number | null; error_message: string | null; checked_at: string;
}
export interface Performance {
  hours: number;
  metrics: { requests: number; errors: number; avg_latency_ms: number | null; p95_latency_ms: number | null };
  trend: { bucket: string; requests: number; errors: number; avg_latency_ms: number | null }[];
  routes: { route: string; method: string; requests: number; errors: number; avg_latency_ms: number | null }[];
}
export interface IngestToken {
  id: string; project_id: string; label: string; token_prefix: string;
  created_at: string; last_used_at: string | null; revoked_at: string | null;
}

export type IncidentStatus = 'open' | 'acknowledged' | 'resolved';
export type IncidentSource = 'monitor' | 'deployment' | 'metrics';
export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export interface Incident {
  id: string; project_id: string; project_name: string; environment_id: string; environment_name: string;
  monitor_id: string | null; trigger_deployment_id: string | null;
  suspected_deployment_id: string | null; suspected_version: string | null;
  fingerprint: string; source: IncidentSource; status: IncidentStatus; severity: IncidentSeverity;
  title: string; summary: string; detected_at: string; acknowledged_at: string | null;
  resolved_at: string | null; updated_at: string;
}
export interface IncidentSummary {
  open: number; acknowledged: number; resolved_7d: number;
  critical_active: number; high_active: number; avg_resolution_minutes_7d: number | null;
}
export interface IncidentEvent {
  id: number; kind: 'opened' | 'acknowledged' | 'resolved' | 'comment';
  message: string; author: string | null; created_at: string;
}
export interface PerfWindow { requests: number; errors: number; avg_ms: number | null; p95_ms: number | null }
export interface RegressionEvidence {
  candidate: { id: string; version: string; finished_at: string } | null;
  before: PerfWindow; after: PerfWindow;
  assessment: 'no_candidate' | 'insufficient_data' | 'elevated' | 'no_clear_regression';
  note: string;
}
export interface IncidentDetail { incident: Incident; timeline: IncidentEvent[]; regression: RegressionEvidence }
export interface IncidentRules {
  project_id: string; monitor_enabled: boolean; deployment_enabled: boolean;
  metrics_enabled: boolean; failure_threshold: number; api_error_threshold: number;
  minimum_samples: number; notify_email: boolean; notify_discord: boolean; notify_webhook: boolean;
}
export interface AlertChannelStatus { email: boolean; discord: boolean; webhook: boolean }
export interface AlertDelivery {
  id: number; incident_event_id: number; channel: 'email' | 'discord' | 'webhook';
  status: 'pending' | 'leased' | 'delivered' | 'failed' | 'suppressed'; attempts: number;
  last_http_status: number | null; last_error: string | null;
  delivered_at: string | null; created_at: string;
}

export interface AnalyticsReport {
  days: 7 | 30 | 90;
  project_id: string | null;
  from: string;
  scorecard: {
    incidents: number; resolved: number; active: number;
    mean_acknowledgement_minutes: number | null; mean_resolution_minutes: number | null;
    deployments: number; successful_deployments: number;
    uptime_percent: number | null; checked_samples: number;
    alert_delivered: number; alert_failed: number;
  };
  daily: Array<{day:string;opened:number;resolved:number;deployments:number;failed_deployments:number}>;
  impacted_projects: Array<{id:string;name:string;incidents:number;critical:number;avg_resolution_minutes:number|null}>;
}
export interface AuditEntry {
  id:number;actor_name:string|null;action:string;resource_type:string;
  resource_id:string|null;project_id:string|null;detail:string;created_at:string;
}
export interface AlertSilence {
  id:string;project_id:string;project_name:string;channel:'all'|'email'|'discord'|'webhook';
  reason:string;created_by_name:string|null;created_at:string;ends_at:string;
  revoked_at:string|null;active:boolean;
}
