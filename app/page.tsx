import { About } from "@/components/home/About";
import { Approach } from "@/components/home/Approach";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Locations } from "@/components/home/Locations";
import { Packages } from "@/components/home/Packages";
import { VirtualPrograms } from "@/components/home/VirtualPrograms";
import { getLocations, getPackages } from "@/lib/data";

export default async function HomePage() {
  // Read through the data layer, so this follows Supabase later.
  // Note: while data is mocked, gym edits made in /admin live only in that
  // browser, so this page shows the starting gym list.
  const [packages, locations] = await Promise.all([getPackages(), getLocations()]);

  return (
    <>
      <Hero featured={packages.find((p) => p.highlight)} locations={locations} />
      <About />
      <Approach />
      <Packages packages={packages} />
      <HowItWorks />
      <Locations locations={locations} />
      <VirtualPrograms />
      <FinalCta />
    </>
  );
}
