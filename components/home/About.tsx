import { CourtArt } from "@/components/ui/CourtArt";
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
    <Section id="about" tone="night" labelledBy="about-h">
      <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        {/* Portrait */}
        <div className="reveal">
          {/* TODO: replace with Derrick's photos — a portrait or coaching shot (4:5). */}
          <div
            role="img"
            aria-label="Photo of Coach Derrick (coming soon)"
            className="relative aspect-[4/5] overflow-hidden border border-line bg-[linear-gradient(160deg,#18212d_0%,#0b0f14_70%)]"
          >
            <CourtArt className="absolute inset-0 text-chalk/[0.06]" />
            <span
              aria-hidden="true"
              className="display absolute -bottom-6 -left-2 text-[12rem] leading-none text-chalk/[0.04] sm:text-[16rem]"
            >
              CD
            </span>
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
              <p className="display text-3xl">
                Coach <span className="text-gold">Derrick</span>
              </p>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-fog">Boise, ID</p>
            </div>
          </div>
        </div>

        {/* Copy */}
        <div>
          <p className="eyebrow">About</p>
          <h2 id="about-h" className="display mt-5 text-5xl sm:text-6xl lg:text-7xl">
            Meet Coach <span className="text-gold">Derrick</span>
          </h2>

          <dl className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-3">
            {FACTS.map((f) => (
              <div key={f.label} className="flex flex-col-reverse gap-1 bg-night p-5">
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-fog">{f.label}</dt>
                <dd className="font-display text-xl font-semibold uppercase leading-tight tracking-wide">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-12 space-y-10">
            <article className="reveal">
              <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                Coaching Experience
              </h3>
              <p className="mt-4 text-lg leading-relaxed text-mist">
                Derrick was mentored by the 2010–11 Los Angeles Lakers staff and spent the summer of 2011
                learning player scouting and development under their guidance. He has coached JV and
                Varsity high school basketball for both boys and girls, and brings ten years of
                experience as a personal trainer.{" "}
                <span className="text-chalk">
                  His goal is to help every student-athlete become fundamentally sound.
                </span>
              </p>
            </article>

            <article className="reveal">
              <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                Athletic Background
              </h3>
              <p className="mt-4 text-lg leading-relaxed text-mist">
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
