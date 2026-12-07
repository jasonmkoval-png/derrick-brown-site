import { Section } from "@/components/ui/primitives";

const PILLARS = [
  { n: "01", title: "Feet", items: ["Footwork", "Triple threat"] },
  { n: "02", title: "Hands", items: ["Shooting mechanics", "Passing", "Dribbling"] },
  { n: "03", title: "Mind", items: ["Basketball IQ", "Attack mentality"] },
];

export function Approach() {
  return (
    <Section id="approach" labelledBy="approach-h">
      <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow">Approach to Training</p>
          <h2 id="approach-h" className="display mt-5 text-5xl sm:text-6xl lg:text-7xl">
            Repetition is the mother of <span className="text-gold">skill</span>
          </h2>
        </div>
        <p className="max-w-lg text-lg leading-relaxed text-mist lg:justify-self-end">
          Every session is built to get you as many quality reps as possible. Derrick develops the
          game from the ground up.
        </p>
      </div>

      <ul className="mt-16 grid gap-px border border-line bg-line md:grid-cols-3">
        {PILLARS.map((p) => (
          <li key={p.title} className="reveal group relative bg-ink p-8 transition-colors duration-500 hover:bg-slate sm:p-10">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-500 ease-out-expo group-hover:scale-x-100"
            />
            <p className="font-display text-sm font-semibold tracking-[0.2em] text-gold">{p.n}</p>
            <h3 className="display mt-6 text-6xl sm:text-7xl">{p.title}</h3>
            <ul className="mt-8 space-y-3 border-t border-line pt-6">
              {p.items.map((item) => (
                <li key={item} className="flex items-center gap-3 text-mist">
                  <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-gold" />
                  {item}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-16 grid gap-10 border-t border-line pt-12 md:grid-cols-[1fr_1fr_1.1fr] md:gap-12">
        <div className="reveal">
          <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-fog">Derrick&rsquo;s job</h3>
          <p className="mt-3 text-lg leading-relaxed text-chalk">
            To help you build better fundamentals for a better on-court experience.
          </p>
        </div>
        <div className="reveal">
          <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-fog">Your job</h3>
          <p className="mt-3 text-lg leading-relaxed text-chalk">Your effort, focus, and application.</p>
        </div>
        <div className="reveal">
          <p className="display text-4xl text-gold sm:text-5xl">Get Better, Not Perfect.</p>
          <p className="mt-3 leading-relaxed text-mist">
            With a growth mindset, mistakes are the best teacher.
          </p>
        </div>
      </div>
    </Section>
  );
}
