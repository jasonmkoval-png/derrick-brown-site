import type { Metadata } from "next";
import Link from "next/link";
import { GymRequestForm } from "@/components/gym-request/GymRequestForm";

export const metadata: Metadata = {
  title: "Request a Gym",
  description: "Ask Derrick Brown about training at a gym that isn't listed, like your school or rec center.",
};

/** Form for training somewhere other than the gyms listed on the site. */
export default function RequestGymPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <Link
        href="/#locations"
        className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition-colors duration-150 hover:text-fg"
      >
        <span aria-hidden="true">←</span> Back to locations
      </Link>

      <div className="max-w-2xl">
        <p className="eyebrow mt-8">Locations</p>
        <h1 className="display mt-4 text-5xl sm:text-6xl">Request a different gym</h1>
        <p className="mt-4 text-lg leading-relaxed text-fg-muted">
          Want to train somewhere other than the gyms on the site, like your school gym or a rec center? Send the details
          and Derrick will get back to you.
        </p>

        <div className="mt-12">
          <GymRequestForm />
        </div>
      </div>
    </div>
  );
}
