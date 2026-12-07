import { ButtonLink } from "@/components/ui/Button";
import { VIRTUAL_PROGRAMS_URL } from "@/lib/site";

// Program names as they appear in THE CODE (public/programs/index.html).
const PROGRAMS = ["Start", "Shoot", "Dribble"];

export function VirtualPrograms() {
  return (
    <section aria-labelledby="virtual-h" className="bg-ink py-20 sm:py-28">
      <div className="container-site">
        <div className="reveal relative overflow-hidden border border-line bg-[linear-gradient(120deg,#121821_0%,#0c1016_55%,#1a1710_100%)] p-8 sm:p-12 lg:p-16">
          <span
            aria-hidden="true"
            className="display pointer-events-none absolute -right-6 -top-10 hidden text-[16rem] leading-none text-chalk/[0.025] lg:block"
          >
            The Code
          </span>
          <div className="relative grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <p className="eyebrow">Virtual Programs · Free</p>
              <h2 id="virtual-h" className="display mt-5 text-5xl sm:text-6xl">
                Keep working <span className="text-gold">between sessions</span>
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist">
                Derrick&rsquo;s training programs are free online at THE CODE: guided plans,
                self-paced pathways and a searchable drill library you can use at home or at the gym.
              </p>
            </div>
            <div className="lg:justify-self-end">
              <ul aria-label="Programs" className="flex flex-wrap gap-2">
                {PROGRAMS.map((p) => (
                  <li
                    key={p}
                    className="border border-line-strong px-3 py-1.5 font-display text-sm font-semibold uppercase tracking-[0.14em]"
                  >
                    {p}
                  </li>
                ))}
                <li className="px-1 py-1.5 text-sm text-fog">+ more in development</li>
              </ul>
              <ButtonLink href={VIRTUAL_PROGRAMS_URL} external size="lg" arrow className="mt-8 w-full sm:w-auto">
                Explore Virtual Programs
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
