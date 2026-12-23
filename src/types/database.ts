export type MemberStatus = "active" | "visitor" | "inactive";
export type AttendanceStatus = "present" | "absent" | "excused";
export type PaymentMethod = "cash" | "gcash" | "bank_transfer";
export type GivingStatus = "pending" | "verified" | "rejected";
export type ServiceType = "sunday" | "midweek" | "special";

export interface ChurchSettings {
  id: string;
  church_name: string;
  tagline: string;
  senior_pastor: string;
  address: string;
  logo_url: string;
  updated_at: string;
}

export interface Member {
  id: string;
  full_name: string;
  birthday: string | null;
  gender: string | null;
  address: string | null;
  status: MemberStatus;
  avatar_url: string | null;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  leader_id: string | null;
  created_at: string;
}

export interface GroupMember {
  group_id: string;
  member_id: string;
  parent_member_id?: string | null;
  joined_at: string;
}

export interface ServiceSession {
  id: string;
  title: string;
  service_date: string;
  service_type: ServiceType;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  service_id: string;
  member_id: string;
  status: AttendanceStatus;
  recorded_at: string;
}

export interface GivingPurpose {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface GivingRecord {
  id: string;
  giving_date: string;
  member_id: string | null;
  donor_name: string;
  purpose_id: string | null;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  proof_image_path: string | null;
  status: GivingStatus;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
}
