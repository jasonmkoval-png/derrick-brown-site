import { Section } from "@/components/ui/primitives";

/*
 * ACCURACY RULES — read before editing this copy:
 * - Derrick was MENTORED BY the 2010–11 Los Angeles Lakers staff. He was not
 *   a member of the Lakers or any NBA organization. Never call him an NBA
 *   coach, Lakers coach, NBA scout or former NBA staff. No NBA/Lakers logos.
 * - His Division I scholarship at Cal Poly was for SOCCER, not basketball.
 *   Present him as a former D1 athlete, never a D1 basketball player.
 * - Don't add stats, testimonials, rankings or credentials he hasn't provided.
 */

const FACTS = [
  { label: "Personal training", value: "10 years" },
  { label: "High school coaching", value: "JV & Varsity · Boys & Girls" },
  { label: "Athletic background", value: "Former Division I athlete" },
];

export function About() {
  return (
    <Section id="about" tone="alt" labelledBy="about-h">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        {/* TODO: a portrait or coaching shot of Derrick (4:5) can fill this panel. */}
        <div className="on-dark flex flex-col justify-between gap-16 p-8 sm:p-10 lg:aspect-[4/5]">
          <div className="flex items-baseline justify-between">
            <p className="display text-3xl">Coach Derrick</p>
            <p className="text-sm text-fg-subtle">Boise, ID</p>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {FACTS.map((f, i) => (
              <div key={f.label} className="grid grid-cols-[2rem_1fr] gap-x-4 py-5">
                <span aria-hidden="true" className="num row-span-2 pt-1 text-xs text-fg-subtle">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <dd className="font-display text-2xl font-semibold uppercase leading-tight">{f.value}</dd>
                <dt className="row-start-2 col-start-2 mt-1 text-sm text-fg-muted">{f.label}</dt>
              </div>
            ))}
          </dl>
        </div>

        <div className="lg:py-4">
          <p className="eyebrow">About</p>
          <h2 id="about-h" className="display mt-4 text-5xl sm:text-6xl lg:text-7xl">
            Meet Coach Derrick
          </h2>

          <div className="mt-12 space-y-10">
            <article>
              <h3 className="text-sm font-medium">Coaching experience</h3>
              <p className="mt-3 text-lg leading-relaxed text-fg-muted">
                Derrick was mentored by the 2010–11 Los Angeles Lakers staff and spent the summer of 2011
                learning player scouting and development under their guidance. He has coached JV and
                Varsity high school basketball for both boys and girls, and brings ten years of
                experience as a personal trainer.{" "}
                <span className="text-fg">
                  His goal is to help every student-athlete become fundamentally sound.
                </span>
              </p>
            </article>

            <article>
              <h3 className="text-sm font-medium">Athletic background</h3>
              <p className="mt-3 text-lg leading-relaxed text-fg-muted">
                Derrick earned a Division I athletic scholarship to Cal Poly, San Luis Obispo, and made
                two starts as a freshman in the NCAA tournament before injuries cut his playing career
                short. That experience gives him a firsthand understanding of what it takes to compete
                at a high level — and a lifelong passion for basketball that now drives his career.
              </p>
            </article>
          </div>
        </div>
      </div>
    </Section>
  );
}
