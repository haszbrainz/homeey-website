export type UserRole =
  | 'master'
  | 'pengelola'
  | 'developer'
  | 'penghuni'
  | 'teknisi'
  | 'keamanan';

export type WebRole = 'master' | 'pengelola' | 'developer';
export type MobileRole = 'penghuni' | 'teknisi' | 'keamanan';

export type TicketCategory =
  | 'kebocoran_air'
  | 'kerusakan_bangunan'
  | 'gangguan_listrik'
  | 'kelembapan_jamur'
  | 'drainase_genangan'
  | 'lainnya';

export type HouseArea = 'atap' | 'dinding' | 'air' | 'listrik';

export type TicketSeverity = 'tinggi' | 'sedang' | 'rendah';

export type SafetyKind = 'sos' | 'observation';

export type ThemeMode = 'light' | 'dark';

export type WaProvider = 'meta_cloud' | 'fonnte' | 'waha' | 'mock';

export type WaEventType =
  | 'ticket_created'
  | 'ticket_assigned'
  | 'ticket_started'
  | 'ticket_finished'
  | 'ticket_reopened'
  | 'ticket_confirmed'
  | 'sos_alert'
  | 'house_recap'
  | 'ticket_recap';

export interface Estate {
  id: string;
  code: string;
  name: string;
  handover_units_count: number;
  manager_phone: string;
  security_phone: string;
  next_inspection_date: string;
  created_at: string;
}

export interface Profile {
  id: string;
  estate_id: string;
  username: string;
  full_name: string;
  role: UserRole;
  unit_code: string | null;
  phone_wa: string | null;
  resident_email?: string | null;
  resident_type?: 'pemilik' | 'penyewa' | string | null;
  is_resident_profile_complete?: boolean;
  moved_in_at?: string | null;
  is_active: boolean;
  consent_sensor: boolean;
  consent_developer_tech: boolean;
  consent_wa: boolean;
  created_at: string;
  updated_at: string;
}

export type OccupancyState = 'terisi' | 'kosong' | 'belum_ada_akun';

export interface UnitOccupancyRow {
  unit_id: string;
  estate_id: string;
  unit_code: string;
  block: string;
  unit_number: number;
  handover_date: string;
  warranty_end_date: string;
  profile_id: string | null;
  account_username: string | null;
  occupant_name: string | null;
  resident_type: 'pemilik' | 'penyewa' | string | null;
  resident_email: string | null;
  phone_wa: string | null;
  is_resident_profile_complete: boolean;
  moved_in_at: string | null;
  occupancy_state: OccupancyState | string;
}

export interface UnitOccupantHistory {
  id: string;
  estate_id: string;
  profile_id: string | null;
  unit_code: string;
  occupant_name: string;
  resident_type: 'pemilik' | 'penyewa' | string;
  contact_email: string | null;
  contact_phone: string | null;
  started_at: string;
  ended_at: string | null;
  handover_note: string;
  created_at: string;
}

export interface TicketLog {
  id: string;
  ticket_id: string;
  stage: number;
  label: string;
  actor_name: string;
  idempotency_key: string | null;
  created_at: string;
}

export interface TicketMaterial {
  id: string;
  ticket_id: string;
  item_name: string;
  amount: number;
  idempotency_key: string | null;
  created_at: string;
}

export interface Ticket {
  id: string;
  ticket_number: number;
  estate_id: string;
  unit_code: string;
  reporter_id: string | null;
  technician_id: string | null;
  technician_name: string;
  category: TicketCategory;
  area: HouseArea;
  location: string;
  description: string;
  severity: TicketSeverity;
  stage: number;
  photo_report_url: string | null;
  photo_before_url: string | null;
  photo_after_url: string | null;
  checklist_atap: boolean;
  checklist_air: boolean;
  checklist_listrik: boolean;
  total_cost: number;
  responded_at: string | null;
  finished_at: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  ticket_logs?: TicketLog[];
  ticket_materials?: TicketMaterial[];
}

export interface SafetyReportSafe {
  id: string;
  report_number: number;
  estate_id: string;
  kind: SafetyKind;
  report_type: string;
  target_location: string;
  description: string;
  is_anonymous: boolean;
  reporter_display: string;
  priority: string;
  stage: number;
  handler_name: string;
  responded_at: string | null;
  resolved_at: string | null;
  created_at: string;
  is_late: boolean;
}

export interface SafetyEvent {
  report_id: string;
  report_number: number;
  estate_id: string;
  kind: SafetyKind;
  report_type: string;
  target_location: string;
  description: string;
  is_anonymous: boolean;
  reporter_display: string;
  priority: string;
  stage: number;
  handler_name: string;
  responded_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  estate_id: string | null;
  actor_id: string | null;
  actor_label: string;
  action: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface WhatsappLog {
  id: string;
  estate_id: string | null;
  event_type: string;
  recipient_phone: string;
  recipient_role: string | null;
  provider: string;
  message_body: string;
  status: 'sent' | 'skipped_consent' | 'failed' | 'mocked' | string;
  provider_response: Record<string, unknown>;
  created_at: string;
}

export interface DeveloperPortfolioView {
  estate_id: string;
  estate_name: string;
  units_count: number;
  total_tickets: number;
  open_tickets: number;
  avg_resolution_days: number;
  avg_first_response_hours: number;
  total_cost: number;
  cost_per_unit: number;
  repeat_ticket_pct: number;
}

export interface DeveloperDefectView {
  estate_id: string;
  category: TicketCategory;
  ticket_count: number;
  category_cost: number;
}

export interface DeveloperSafetyAggView {
  estate_id: string;
  sos_count: number;
  observation_count: number;
  avg_sos_response_minutes: number;
}

export interface RaporRumahResult {
  unit_code: string;
  total: number;
  band: 'Baik' | 'Perlu Cek' | 'Perlu Tindakan';
  areas: {
    atap: number;
    dinding: number;
    air: number;
    listrik: number;
  };
}

export interface ImpersonationState {
  impersonatedBy: string;
  masterName: string;
  target: {
    id: string;
    username: string;
    full_name: string;
    role: UserRole;
    unit_code: string | null;
    estate_id: string;
  };
}
