import { Section } from "@/components/ui/primitives";

/**
 * Approach to training: a simple heading followed by Derrick's own words
 * (from his CoachUp profile). Edit the paragraphs below to change the text.
 */
export function Approach() {
  return (
    <Section id="approach" labelledBy="approach-h">
      <div className="max-w-3xl">
        <p className="eyebrow">My approach</p>
        <h2 id="approach-h" className="display mt-4 text-5xl sm:text-6xl">
          Approach to training
        </h2>

        <div className="mt-8 space-y-6 text-lg leading-relaxed text-fg-muted">
          <p>
            Repetition is the mother of skill. My goal as your trainer is to optimize our sessions to get you as
            many reps as possible. I build fundamental skills from your feet (footwork, triple threat) to your hands
            (shooting mechanics, passing, dribbling) to your mind (basketball IQ, attack mentality).
          </p>
          <p>
            My purpose as your trainer is to help you develop better fundamentals for a better on-court experience.
            As the athlete, you are responsible for your effort, focus, and application. We work together to get
            better, not perfect. With a growth mindset, mistakes are our best teacher. When we train, do your best,
            forget the rest!
          </p>
        </div>
      </div>
    </Section>
  );
}
