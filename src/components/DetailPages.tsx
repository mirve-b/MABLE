import { useLayoutEffect, type CSSProperties } from "react";
import { CursorFx } from "./CursorFx";
import { Nav } from "./Nav";
import { isCoarsePointer } from "../perf";
import { PROJECTS, SERVICES } from "../content";
import "../contact.css";
import "../detail.css";

/** The black page shell shared with /contact and /faq. */
function useShell(title: string) {
  const coarse = isCoarsePointer();
  useLayoutEffect(() => {
    const before = document.title;
    document.title = `${title} · MABLE.`;
    document.documentElement.classList.add("is-contact");
    if (coarse) document.documentElement.classList.add("is-coarse");
    window.scrollTo(0, 0);
    return () => {
      document.title = before;
      document.documentElement.classList.remove("is-contact", "is-coarse");
    };
  }, [coarse, title]);
  return coarse;
}

function Missing({ what, back }: { what: string; back: string }) {
  const coarse = useShell("Not found");
  return (
    <>
      <Nav />
      <main className="dt">
        <section className="dt-head">
          <h1 className="ct-title">
            No such <em className="ct-script">{what}.</em>
          </h1>
          <a className="dt-cta" href={back}>
            Back <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}

const serviceName = (slug: string) => SERVICES.find((service) => service.slug === slug)?.title ?? slug;

/** /work/:slug — a project's case study. */
export function CaseStudyPage({ slug }: { slug: string }) {
  const index = PROJECTS.findIndex((project) => project.slug === slug);
  const project = PROJECTS[index];
  const coarse = useShell(project?.name ?? "Work");
  if (!project) return <Missing what="project" back="/#work" />;
  const next = PROJECTS[(index + 1) % PROJECTS.length]!;

  return (
    <>
      <Nav />
      <main className="dt">
        <section className="dt-head">
          <h1 className="dt-title">{project.name}</h1>
          <p className="ct-lede dt-lede">{project.tagline}</p>
          <dl className="dt-meta">
            <div>
              <dt>Client</dt>
              <dd>{project.client}</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd>{project.year}</dd>
            </div>
            <div>
              <dt>Services</dt>
              <dd>
                {project.scope.map((s, i) => (
                  <span key={s}>
                    {i > 0 && " · "}
                    <a href={`/services/${s}`}>{serviceName(s)}</a>
                  </span>
                ))}
              </dd>
            </div>
            {project.live && (
              <div>
                <dt>Live</dt>
                <dd>
                  <a href={project.live} target="_blank" rel="noreferrer">
                    Visit site <span aria-hidden="true">↗</span>
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>

        <div className="dt-shot is-wide" aria-hidden="true" />

        <section className="dt-rows">
          {(
            [
              ["The brief", project.brief],
              ["The challenge", project.challenge],
              ["What we did", project.approach],
              ["The result", project.result],
            ] as const
          ).map(([label, text], i) => (
            <div className="dt-row" key={label}>
              <h2 className="dt-label">
                <span>{String(i + 1).padStart(2, "0")}</span>
                {label}
              </h2>
              <p>{text}</p>
            </div>
          ))}
        </section>

        <div className="dt-shots" aria-hidden="true">
          <div className="dt-shot" />
          <div className="dt-shot" />
        </div>

        <a className="dt-next" href={next.href}>
          <span className="dt-next-kicker">Next project</span>
          <span className="dt-next-name">
            {next.name} <span aria-hidden="true">→</span>
          </span>
        </a>
        <a className="dt-back" href="/#work">
          All work
        </a>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}

/** /services/:slug: a few direct lines from that service's own angle, what it is on its own, and a way to start. */
export function ServicePage({ slug }: { slug: string }) {
  const index = SERVICES.findIndex((service) => service.slug === slug);
  const service = SERVICES[index];
  const coarse = useShell(service?.title ?? "Services");
  if (!service) return <Missing what="service" back="/#services" />;
  const others = SERVICES.filter((other) => other.slug !== service.slug);

  return (
    <>
      <Nav />
      <main className="dt svd" style={{ "--tone": service.tone } as CSSProperties}>
        <div className="svd-kicker">
          <span>{String(index + 1).padStart(2, "0")}</span>
          <h1>{service.title}</h1>
        </div>
        <div className="svd-story">
          {service.story.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="svd-pitch">{service.pitch}</p>
        <p className="svd-tags">{service.tags.join(" · ")}</p>
        <a className="dt-cta svd-cta" href={`/contact?need=${service.title}`}>
          Start a {service.title.toLowerCase()} project <span aria-hidden="true">→</span>
        </a>
        <nav className="svd-also" aria-label="Other services">
          <span>Also</span>
          {others.map((other) => (
            <a key={other.slug} href={`/services/${other.slug}`} style={{ "--tone": other.tone } as CSSProperties}>
              {other.title}
            </a>
          ))}
        </nav>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}
