/**
 * Testimonials shown on the home page (section "Testimonials").
 *
 * HOW TO ADD ONE: copy the example below into the TESTIMONIALS list, then fill
 * in the real quote and name. Only use real quotes from real athletes or
 * parents, with their permission to post them.
 *
 *   {
 *     quote: "What they said, in their own words.",
 *     name: "Sarah M.",               // first name + last initial is common
 *     role: "Parent of a 7th grader",  // optional: who they are
 *   },
 *
 * While this list is empty, the section and its menu link stay hidden on the
 * live site. On your own computer (npm run dev) sample cards are shown instead
 * so you can see the design; those samples never appear on the live site.
 */

export type Testimonial = {
  quote: string;
  name: string;
  role?: string;
};

export const TESTIMONIALS: Testimonial[] = [
  { quote: "Coach Derrick mixed a dead-on knowledge of the finer points of the game with humor. My son came out of his first session with a renewed love for the game and has been practicing every day since . ...in anticipation of his next session. Stellar job!", name: "Drew", role: "Parent" },
  { quote: "I truly see Derrick as a humble, smart coach/trainer who really enjoys the game and loves teaching the game as well. He really just wants to see everyone he trains improve everyday and that is willing to push themselves to their limits and strive to become the best possible athlete they can be. If I had to choose any trainer/coach I would say Derrick is a perfect fit to helping athletes get to the next level.", name: "Celeste", role: "Athlete" },
  { quote: "Derrick is one of the most intelligent basketball minds I have ever worked with, and his ability to connect with athletes of all ages, backgrounds, and skill levels allows him to meet them where they are and tailor their development to their goals. Derrick is not a typical basketball trainer. His sessions are surgical and designed with intentionality. If you want to grow emotionally, mentally, and physically, held accountable to your goals, and become the person and player you need to be to accomplish them, there is no one better to trust with your development.", name: "Jason", role: "College Basketball Player" },
  { quote: "Excellent. Great at breaking skills down into digestible parts and working to your level of skill!", name: "Ryan", role: "Parent" },
  { quote: "Coach Derrick was a great coach! My two boys really enjoyed training with him. They cannot wait for the next session!", name: "Gary", role: "Parent" },
  { quote: "Coach Derrick was methodical in review of taught skills after a several week layoff. He is also very patient and enhances confidence while teaching.", name: "Josh", role: "Parent" },
  { quote: "My first session with Coach Derrick was awesome! I was a little nervous at first but he made it feel easy and I had a great time! I'm looking forward to my next session and working on improving my game!", name: "Taegan", role: "Athlete" },
  { quote: "Coach Derrick has been great! My sons confidence is growing. He has loved working with Derrick.", name: "Heather", role: "Parent" },
  { quote: "Coach Derrick was very good with my son. I would recommend Derrick to anyone looking for help with basketball, he is very knowledgeable. My son showed an immediate improvement in his game and his confidence was through the roof.", name: "Craig", role: "Parent" },
  { quote: "First session went great! Coach Derrick really improved my son's form and confidence. So happy to be working with such a knowledgeable and energetic coach!", name: "Ali", role: "Parent" },
  { quote: "Derrick was a really great coach that help me improve on quite a bit of my skills. I would recommend him to most people that would like to improve in their basketball skills.", name: "Cy", role: "Athlete" },
  { quote: "Derrick was great. He took the time to ask what my son's goals were and then tailored a workout to fit those skills. My son has improved not only his skills, but his workout routine and habits based on what he an Derrick worked on. Highly recommend.", name: "Brian", role: "Parent" },
  { quote: "As soon as my son stepped onto the court at his first session he immediately went to work. Derrick identified many problem areas and has helped my son correct them. If you want a coach who will actually stop you in your tracks, show you what you did wrong, how to do it right, and drill you until you do it correctly then Derrick is definitely the right coach for the job. He is patient and knowledgeable and will help you become more fundamentally sound. He's very dedicated to his trainees and generous with his time. I already see my son becoming a better player. Coach Derrick is the real deal!!", name: "Colby", role: "Parent" },
  { quote: "Jymon has worked with Derrick twice so far. He is working with careful planning and insight to what Jymon needs to work on to improve. He is all business during workouts, and takes this position seriously. Derrick has been doing a very effective job. The last workout, with video explaining things was just superb. That is absolutely a great teaching tool. Brent Garretson - Jymon's grandfather. Lifetime high school basketball coach.", name: "Brent", role: "Parent" },
  { quote: "Coach Derrick has been great for my two boys. He has helped them improve on their skills and abilities. I would recommend him.", name: "Scott", role: "Parent" },
  { quote: "Coach Derrick is excellent! I have had my boys work with him now for a few sessions and you can already tell a difference. They told me; He's great, he really knows what he is talking about.  I have personally watched Derrick at work coaching and noticed how he is an expert in his field and his enthusiasm for basketball shows while teaching. He makes it fun and challenges each player to do their best! My kids came away sweating and smiling.", name: "Becky", role: "Parent" },
  { quote: "Great coach! My son always has fun with the workouts, and the improvement is amazing! Well worth the time and the small investment.", name: "Robbie", role: "Parent" },
  { quote: "Just had one session had some good mechanics to work on. Looking forward to next session.", name: "Kit", role: "Parent" },
  { quote: "Coach Derrick has helped our son make huge strides in his skill level and more importantly his confidence on the court.", name: "Anna", role: "Parent" },
];

/** Design preview only: shown in development when TESTIMONIALS is empty. */
const SAMPLE_TESTIMONIALS: Testimonial[] = [
  { quote: "Sample quote. Replace with a real testimonial.", name: "Sample name", role: "Sample role" },
];

const isDev = process.env.NODE_ENV === "development";

/** What the site actually shows. */
export const SHOWN_TESTIMONIALS: Testimonial[] =
  TESTIMONIALS.length > 0 ? TESTIMONIALS : isDev ? SAMPLE_TESTIMONIALS : [];

/** True when samples are being shown (adds a "Sample" label to each card). */
export const SHOWING_SAMPLES = TESTIMONIALS.length === 0 && isDev;
