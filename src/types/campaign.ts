export type CampaignStatus =
  | "DRAFT"
  | "RECOMMENDATIONS_READY"
  | "PLAN_APPROVED"
  | "ASSETS_DRAFTED"
  | "READY_TO_LAUNCH"
  | "LAUNCHED";
export type Role = "MARKETING" | "ADMISSIONS";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  workspace?: WorkspaceInfo;
  membership_role?: Role;
}
export interface WorkspaceInfo {
  id: string;
  institution_name: string;
  workspace_name: string;
  slug: string;
  role?: Role;
  is_owner: boolean;
}
export interface Brief {
  event_type: string;
  program: string;
  event_title: string;
  event_date: string;
  event_time: string;
  time_zone: string;
  target_audience: string;
  registration_goal: number;
  budget: number;
}
export interface Recommendation {
  channel: string;
  target_audience: string;
  reason: string;
  cost_per_registration: number;
  allocated_budget: number;
  estimated_registrations?: number;
  selected: boolean;
}
export interface ComplianceCheck {
  name: string;
  passed: boolean;
  message: string;
}
export interface Asset {
  id: string;
  campaign_id: string;
  asset_type: "AD" | "LANDING_PAGE" | "REGISTRATION_FORM";
  channel: string;
  content: Record<string, string>;
  status: "DRAFT" | "APPROVED";
  version: number;
  updated_at: string;
  compliance: ComplianceCheck[];
}
export interface Campaign extends Brief {
  id: string;
  institution_name?: string;
  status: CampaignStatus;
  revision?: number;
  updated_at: string;
  created_at: string;
  recommendations: Recommendation[];
  assets: Asset[];
  launched_at: string | null;
}
export interface AuditEvent {
  id: string;
  timestamp: string;
  user: string;
  role: Role;
  action: string;
  campaign_id: string;
  workspace_id?: string;
  campaign: string;
  asset: string | null;
  details: string;
}
export interface Readiness {
  ready: boolean;
  checks: { label: string; passed: boolean }[];
}
export interface Workspace {
  user: User | null;
  campaigns: Campaign[];
  audit: AuditEvent[];
}
