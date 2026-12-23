import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { LandingPageData, PublicGroup } from "@/types/landing";

const DEFAULT_PROFILE: LandingPageData["profile"] = {
  churchName: "Family Christian Fellowship",
  tagline: "Whatever your need is, God can meet that need.",
  address: "Brgy. Payao, Catbalogan City",
  seniorPastor: "",
  logoUrl: "/images/church-logo.jpg",
  heroImageUrl: "/images/image-1.jpg",
};

/**
 * Fetches public, non-sensitive data for the landing page.
 * Uses a cookie-free public client so Next.js ISR (revalidate = 60) can cache
 * the homepage without hitting Supabase on every visitor load.
 */
export async function getLandingPageData(): Promise<LandingPageData> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return {
        profile: DEFAULT_PROFILE,
        activeMemberCount: 0,
        groups: [],
      };
    }

    const supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [
      { data: settings },
      { data: publicMembers },
      { data: groupRows },
      linkQuery,
    ] = await Promise.all([
      supabase
        .from("church_settings")
        .select("church_name, tagline, senior_pastor, address, logo_url")
        .limit(1)
        .maybeSingle(),
      supabase.from("public_members").select("id, full_name, avatar_url, status"),
      supabase
        .from("groups")
        .select("id, name, description, leader_id")
        .order("name"),
      supabase
        .from("group_members")
        .select("group_id, member_id, parent_member_id"),
    ]);

    // Safe fallback if add-group-hierarchy.sql hasn't been run yet
    let linkRows: Array<{
      group_id: string;
      member_id: string;
      parent_member_id?: string | null;
    }> = [];

    if (linkQuery.error) {
      const { data: legacyLinks } = await supabase
        .from("group_members")
        .select("group_id, member_id");
      linkRows = legacyLinks ?? [];
    } else {
      linkRows = linkQuery.data ?? [];
    }

    const memberMap = new Map<
      string,
      { id: string; fullName: string; avatarUrl?: string | null; status: string }
    >();
    let activeMemberCount = 0;

    (publicMembers ?? []).forEach((m) => {
      memberMap.set(m.id, {
        id: m.id,
        fullName: m.full_name,
        avatarUrl: m.avatar_url,
        status: m.status,
      });
      if (m.status === "active") activeMemberCount += 1;
    });

    const membersByGroup = new Map<
      string,
      Array<{ memberId: string; parentMemberId: string | null }>
    >();
    linkRows.forEach((l) => {
      const list = membersByGroup.get(l.group_id) ?? [];
      list.push({
        memberId: l.member_id,
        parentMemberId: l.parent_member_id ?? null,
      });
      membersByGroup.set(l.group_id, list);
    });

    const groups: PublicGroup[] = (groupRows ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      leaderName: g.leader_id ? memberMap.get(g.leader_id)?.fullName ?? null : null,
      members: (membersByGroup.get(g.id) ?? [])
        .reduce<PublicGroup["members"]>((acc, { memberId, parentMemberId }) => {
          const base = memberMap.get(memberId);
          if (base) {
            acc.push({
              id: base.id,
              fullName: base.fullName,
              avatarUrl: base.avatarUrl,
              parentMemberId,
            });
          }
          return acc;
        }, [])
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    }));

    return {
      profile: {
        churchName: settings?.church_name || DEFAULT_PROFILE.churchName,
        tagline: settings?.tagline || DEFAULT_PROFILE.tagline,
        address: settings?.address || DEFAULT_PROFILE.address,
        seniorPastor: settings?.senior_pastor ?? "",
        logoUrl: settings?.logo_url || DEFAULT_PROFILE.logoUrl,
        heroImageUrl: DEFAULT_PROFILE.heroImageUrl,
      },
      activeMemberCount,
      groups,
    };
  } catch {
    return {
      profile: DEFAULT_PROFILE,
      activeMemberCount: 0,
      groups: [],
    };
  }
}
