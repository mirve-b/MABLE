/** Site copy shared by the full desktop site and the simple phone site. */

export const STEPS = [
  {
    n: "01",
    title: "Find the thing",
    tone: "#f7c4d8",
    chip: "#b3aab6",
    lede: "We figure out what you're actually trying to make.",
    body: "You bring us the idea, the problem, the half-finished thought, or the Pinterest board with 73 screenshots. We dig into your goals, audience, references, and what makes your project yours.",
    tags: ["Discover", "Research", "Direction"],
  },
  {
    n: "02",
    title: "Make it a thing",
    tone: "#a3b8c8",
    chip: "#a2a2a7",
    lede: "Ideas become shapes, words, systems and screens.",
    body: "We explore concepts, visual directions, layouts, identities, copy and interactions. This is where things get messy on purpose. We try things, throw things away, and keep what works.",
    tags: ["Concepts", "Wireframes", "Visual design", "Iteration"],
  },
  {
    n: "03",
    title: "Make it work",
    tone: "#e9e3dc",
    chip: "#b9b3ad",
    lede: "Good-looking is nice. Good-working is better.",
    body: "Once the direction feels right, we build it. Responsive websites, interactions, animations, CMS bits, forms, whatever the project needs. Design and development happen together, so nothing gets lost in translation.",
    tags: ["Development", "Responsive", "Interaction", "Testing"],
  },
  {
    n: "04",
    title: "Make it yours",
    tone: "#f7c4d8",
    chip: "#9e94a0",
    lede: "Polish, launch, breathe.",
    body: "We refine the tiny things that make the final result feel intentional, test everything properly, and get it out into the world. And if you need us after launch, we're still around.",
    tags: ["Polish", "QA", "Launch", "Support"],
  },
];

export type Service = {
  slug: string;
  title: string;
  tone: string;
  tags: readonly string[];
  /** its page: a lead line, then a few short ones, each from that service's own angle */
  story: readonly string[];
  /** taking it on its own, shown in the service's colour above the button */
  pitch: string;
};

export const SERVICES: readonly Service[] = [
  {
    slug: "design",
    title: "Design",
    tone: "#f7c4d8",
    tags: ["Brands", "Apps", "Software"],
    story: [
      "We design brands, apps and software.",
      "Your brand gets everything a brand needs, and your app looks like it belongs to it.",
      "Then we build it, so what you see in the design is what ships.",
    ],
    pitch: "Only need the brand? Cool. You don't have to build anything with us.",
  },
  {
    slug: "development",
    title: "Development",
    tone: "#a3b8c8",
    tags: ["Websites", "Apps", "Shops", "Portals"],
    story: [
      "We build websites, apps and online shops.",
      "We're engineers who care about design more than most designers do.",
      "The animations, the effects, the weird ideas. If we designed it, we can build it.",
      "It loads fast and works on every phone.",
    ],
    pitch: "Already have a brand? We'll build around it. Don't have one? We'll make that too.",
  },
  {
    slug: "content",
    title: "Content",
    tone: "#e9e3dc",
    tags: ["Ideas", "Creation", "Social growth"],
    story: [
      "We make content for your socials.",
      "Posts, videos and art, all made by us. None of it comes from a template.",
      "We plan it, post it and grow your page.",
    ],
    pitch: "Your feed won't look like everyone else's. That's the point.",
  },
];

export type Project = {
  slug: string;
  name: string;
  tagline: string;
  services: string;
  /** the case study page */
  href: string;
  /** live site, if there is one */
  live?: string;
  year: string;
  client: string;
  /** service slugs */
  scope: readonly string[];
  brief: string;
  challenge: string;
  approach: string;
  result: string;
};

// Placeholder case studies until the real write-ups are in.
const CASE = {
  year: "2026",
  client: "Client name",
  brief: "One line on what the project is.",
  challenge: "What needed solving, in a sentence or two.",
  approach: "How we designed and built it, in a sentence or two.",
  result: "What changed after launch.",
};

export const PROJECTS: readonly Project[] = [
  { slug: "poll-e", name: "POLL-E", tagline: "Project tagline | one line description", services: "services", href: "/work/poll-e", live: "https://mable.cc", scope: ["design", "development"], ...CASE },
  { slug: "project-x", name: "PROJECT - X", tagline: "Project tagline | one line description", services: "services", href: "/work/project-x", live: "https://mable.cc", scope: ["design", "content"], ...CASE },
  { slug: "project-3", name: "POLL-E", tagline: "Project tagline | one line description", services: "services", href: "/work/project-3", live: "https://mable.cc", scope: ["development"], ...CASE },
  { slug: "project-4", name: "POLL-E", tagline: "Project tagline | one line description", services: "services", href: "/work/project-4", live: "https://mable.cc", scope: ["design"], ...CASE },
];

export const ABOUT = "A design and development studio making the internet a little less predictable.";

export const CONCEPT_LEAD = "Why fit in?";
export const CONCEPT =
  "We believe the internet deserves more personality. More experimentation, more imagination, and fewer things that look like everything else. So we make things differently.";

/** FAQ: the questions on /faq. */
export const FAQ = [
  {
    q: "What do you actually do?",
    a: "Design (brand kits, logos, identities, strategy, campaigns, UI/UX), development (websites, apps, shops, portals) and content (ideas, making it, and growing your reach on Instagram and beyond).",
  },
  {
    q: "Are you designers or developers?",
    a: "Both. We’re design engineers: artists who code, so the thing we design is exactly the thing that gets built. No lost-in-handoff moments.",
  },
  {
    q: "How does a project start?",
    a: "You tell us the idea through the contact page. We have a chat about what you need, then send you a clear plan and quote before anything begins.",
  },
  {
    q: "How long does it take?",
    a: "It depends on the size of the project. You’ll get a timeline from us before we start, and we’ll keep you posted the whole way.",
  },
  {
    q: "How much does it cost?",
    a: "Every project is different, so there’s no one price. After our first chat you get a quote with exactly what’s included. No surprise extras.",
  },
  {
    q: "Can we just do design, or just development?",
    a: "Of course. Pick one, pick a few, or let us handle everything from the first sketch to launch.",
  },
  {
    q: "Do you work with small brands and startups?",
    a: "Yes, and we love it. Big or small, if the idea is interesting, we’re in.",
  },
  {
    q: "What happens after launch?",
    a: "We don’t disappear. If you need changes, updates or a helping hand later, we’re still around.",
  },
] as const;

