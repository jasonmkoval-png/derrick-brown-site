import { Section, SectionHeading } from "@/components/ui/primitives";

const STEPS = [
  {
    n: "01",
    title: "Choose a package",
    body: "Start with an Assessment, or pick the package that fits your goals and schedule.",
  },
  {
    n: "02",
    title: "Pick a time and gym",
    body: "Choose one of Derrick's open times at the gym closest to you. Book your first session now; the rest stay in your account to schedule later.",
  },
  {
    n: "03",
    title: "Train",
    body: "Show up ready to work. Bring your effort and focus; Derrick brings the plan and the reps.",
  },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" labelledBy="how-h">
      <SectionHeading
        id="how-h"
        eyebrow="How It Works"
        title={
          <>
            Three steps to <span className="text-gold">the gym</span>
          </>
        }
      />
      <ol className="mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
        {STEPS.map((s, i) => (
          <li key={s.n} className="reveal relative">
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center border border-gold/60 font-display text-xl font-bold text-gold">
                {s.n}
              </span>
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className="hidden h-px flex-1 bg-gradient-to-r from-line-strong to-transparent md:block" />
              )}
            </div>
            <h3 className="display mt-7 text-4xl">{s.title}</h3>
            <p className="mt-4 max-w-sm leading-relaxed text-mist">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
