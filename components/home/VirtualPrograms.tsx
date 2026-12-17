import { ButtonLink } from "@/components/ui/Button";
import { VIRTUAL_PROGRAMS_URL } from "@/lib/site";

// Program names as they appear in THE CODE (public/programs/index.html).
const PROGRAMS = ["Start", "Shoot", "Dribble"];

export function VirtualPrograms() {
  return (
    <section aria-labelledby="virtual-h" className="bg-canvas py-20 sm:py-24">
      <div className="container-site">
        <div className="grid gap-10 border border-line bg-canvas-alt p-8 sm:p-12 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:p-16">
          <div>
            <p className="eyebrow">Virtual programs · Free</p>
            <h2 id="virtual-h" className="display mt-4 text-5xl sm:text-6xl">
              Keep working between sessions
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-muted">
              Derrick&rsquo;s training programs are free online at The Code: Virtual — guided plans,
              self-paced pathways and a searchable drill library you can use at home or at the gym.
            </p>
          </div>
          <div className="lg:justify-self-end">
            <ul aria-label="Programs" className="flex flex-wrap items-center gap-2">
              {PROGRAMS.map((p) => (
                <li key={p} className="border border-line-strong bg-canvas px-3 py-1 text-sm font-medium">
                  {p}
                </li>
              ))}
              <li className="px-1 text-sm text-fg-subtle">+ more in development</li>
            </ul>
            <ButtonLink href={VIRTUAL_PROGRAMS_URL} external size="lg" arrow className="mt-8 w-full max-sm:h-auto max-sm:whitespace-normal max-sm:py-3 sm:w-auto">
              Explore virtual programs *IN PROGRESS*
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
