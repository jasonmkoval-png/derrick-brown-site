import { About } from "@/components/home/About";
import { Faq } from "@/components/home/Faq";
import { Approach } from "@/components/home/Approach";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Locations } from "@/components/home/Locations";
import { Packages } from "@/components/home/Packages";
import { Testimonials } from "@/components/home/Testimonials";
import { VirtualPrograms } from "@/components/home/VirtualPrograms";
import { cacheLife } from "next/cache";
import { getLocations, getPackages } from "@/lib/data";

/**
 * Packages and gyms from Supabase. Cached so the home page stays fast;
 * changes Derrick makes in /admin show up here within a few minutes.
 */
async function getHomeData() {
  "use cache";
  cacheLife("minutes");
  return Promise.all([getPackages(), getLocations()]);
}

export default async function HomePage() {
  const [packages, locations] = await getHomeData();

  return (
    <>
      <Hero featured={packages.find((p) => p.highlight)} locations={locations} />
      <About />
      <Approach />
      <Testimonials />
      <Packages packages={packages} />
      <HowItWorks />
      <Locations locations={locations} />
      <Faq />
      <VirtualPrograms />
      <FinalCta />
    </>
  );
}
