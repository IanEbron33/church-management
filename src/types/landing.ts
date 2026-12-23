export interface ChurchProfile {
  churchName: string;
  tagline: string;
  address: string;
  seniorPastor: string;
  logoUrl: string;
  heroImageUrl: string;
}

export interface PublicMember {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  parentMemberId?: string | null;
}

export interface PublicGroup {
  id: string;
  name: string;
  description?: string | null;
  leaderName?: string | null;
  members: PublicMember[];
}

export interface LandingPageData {
  profile: ChurchProfile;
  activeMemberCount: number;
  groups: PublicGroup[];
}
