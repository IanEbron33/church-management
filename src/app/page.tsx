import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { StatsStrip } from "@/components/landing/stats-strip";
import { GroupsSection } from "@/components/landing/groups-section";
import { LocationSection } from "@/components/landing/location-section";
import { Footer } from "@/components/landing/footer";
import { getLandingPageData } from "@/lib/data/landing";

export const revalidate = 60;

export default async function HomePage() {
  const { profile, activeMemberCount, groups } = await getLandingPageData();

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <Navbar churchName={profile.churchName} logoUrl={profile.logoUrl} />
      <main className="flex-1">
        <Hero profile={profile} />
        <StatsStrip
          activeMemberCount={activeMemberCount}
          groupCount={groups.length}
        />
        <GroupsSection groups={groups} />
        <LocationSection profile={profile} />
      </main>
      <Footer profile={profile} />
    </div>
  );
}
