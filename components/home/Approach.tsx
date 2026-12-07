import { Section } from "@/components/ui/primitives";

const PILLARS = [
  { n: "01", title: "Feet", items: ["Footwork", "Triple threat"] },
  { n: "02", title: "Hands", items: ["Shooting mechanics", "Passing", "Dribbling"] },
  { n: "03", title: "Mind", items: ["Basketball IQ", "Attack mentality"] },
];

export function Approach() {
  return (
    <Section id="approach" labelledBy="approach-h">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-12">
        <div>
          <p className="eyebrow">Approach to training</p>
          <h2 id="approach-h" className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">
            Repetition is the mother of skill
          </h2>
        </div>
        <p className="max-w-md text-lg leading-relaxed text-fg-muted lg:justify-self-end">
          Every session is built to get you as many quality reps as possible. Derrick develops the
          game from the ground up.
        </p>
      </div>

      <ul className="mt-16 grid gap-px border border-line bg-line md:grid-cols-3">
        {PILLARS.map((p) => (
          <li key={p.title} className="bg-canvas p-8 sm:p-10">
            <p className="num text-xs text-fg-subtle">{p.n}</p>
            <h3 className="display mt-6 text-6xl sm:text-7xl">{p.title}</h3>
            <ul className="mt-8 space-y-3 border-t border-line pt-6">
              {p.items.map((item) => (
                <li key={item} className="flex items-center gap-3 text-fg-muted">
                  <span aria-hidden="true" className="h-1 w-1 bg-fg" />
                  {item}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-16 grid gap-10 border-t border-line pt-12 md:grid-cols-[1fr_1fr_1.1fr] md:gap-12">
        <div>
          <h3 className="text-sm text-fg-subtle">Derrick&rsquo;s job</h3>
          <p className="mt-3 text-lg leading-relaxed">
            To help you build better fundamentals for a better on-court experience.
          </p>
        </div>
        <div>
          <h3 className="text-sm text-fg-subtle">Your job</h3>
          <p className="mt-3 text-lg leading-relaxed">Your effort, focus, and application.</p>
        </div>
        <div>
          <p className="display text-4xl sm:text-5xl">Get better, not perfect</p>
          <p className="mt-3 leading-relaxed text-fg-muted">
            With a growth mindset, mistakes are the best teacher.
          </p>
        </div>
      </div>
    </Section>
  );
}
