import { useLayoutEffect, useState } from "react";
import { CursorFx } from "./CursorFx";
import { Nav } from "./Nav";
import { isCoarsePointer } from "../perf";
import { FAQ } from "../content";
import "../contact.css";
import "../faq.css";


export function FaqPage() {
  const coarse = isCoarsePointer();
  const [open, setOpen] = useState<number | null>(0);

  useLayoutEffect(() => {
    document.documentElement.classList.add("is-contact");
    if (coarse) document.documentElement.classList.add("is-coarse");
    return () => {
      document.documentElement.classList.remove("is-contact", "is-coarse");
    };
  }, [coarse]);

  return (
    <>
      <Nav />
      <main className="ct faq">
        <section className="ct-intro faq-intro">
          <h1 className="ct-title">
            Questions,
            <br />
            <em className="ct-script">answered.</em>
          </h1>
          <p className="ct-lede">The things people usually ask us before we start. Anything else, just ask.</p>
          <a className="faq-ask" href="/contact">
            Ask us something <span aria-hidden="true">→</span>
          </a>
        </section>

        <section className="ct-panel">
          <ul className="faq-list">
            {FAQ.map((item, index) => {
              const on = open === index;
              const id = `faq-${index}`;
              return (
                <li key={item.q} className={on ? "faq-item is-open" : "faq-item"}>
                  <button
                    type="button"
                    className="faq-q"
                    aria-expanded={on}
                    aria-controls={id}
                    onClick={() => setOpen(on ? null : index)}
                  >
                    <span className="faq-n">{String(index + 1).padStart(2, "0")}</span>
                    <span className="faq-text">{item.q}</span>
                    <span className="faq-icon" aria-hidden="true" />
                  </button>
                  <div className="faq-a" id={id} role="region">
                    <div>
                      <p>{item.a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      {!coarse && <CursorFx />}
    </>
  );
}
