import { useEffect, useRef } from "react";
import { useInView } from "motion/react";
import { useTranslation } from "react-i18next";
import useMediaQuery from "@mui/material/useMediaQuery";
import GitHubIcon from "@mui/icons-material/GitHub";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";

import brand from "../../i18n/openinvest.json";
import paper from "../../assets/openinvest/paper.webp";
import wordmark from "../../assets/openinvest/wordmark.svg";
import "./openinvest.css";

function Owl() {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const quiet = useMediaQuery("(prefers-reduced-motion: reduce), (forced-colors: active)");

  useEffect(() => {
    if (quiet) {
      return;
    }

    const poster = image.current!;
    const plate = canvas.current!;
    let active = true;
    let dispose: (() => void) | undefined;

    // A deep link can skip the entire flight. Start on either side of
    // the threshold so the engraving is present even when entering at #about.
    const start = () => {
      if (poster.getBoundingClientRect().top > window.innerHeight + 160) {
        return;
      }
      window.removeEventListener("scroll", start);
      window.removeEventListener("resize", start);
      poster.loading = "eager";
      Promise.all([import("./flight.js"), poster.decode()])
        .then(([{ mountFlight }]) => {
          if (active) {
            dispose = mountFlight(plate, poster);
          }
        })
        .catch(() => {
          // Keep the paper image if the optional animation failed to load.
        });
    };
    window.addEventListener("scroll", start, { passive: true });
    window.addEventListener("resize", start);
    start();

    return () => {
      active = false;
      window.removeEventListener("scroll", start);
      window.removeEventListener("resize", start);
      dispose?.();
    };
  }, [quiet]);

  return (
    <div className="oi-sky" aria-hidden="true">
      <div className="oi-flight">
        <img ref={image} src={paper} width={2060} height={763} loading="lazy"
          decoding="async" fetchPriority="low" alt="" draggable="false" />
        <canvas ref={canvas} />
      </div>
    </div>
  );
}

export default function OpenInvest() {
  const { t } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { amount: 0.12 });
  return (
    <section ref={section} id="openinvest" aria-labelledby="oi-title" className="oi-feature"
      data-in-view={inView || undefined}>
      <Owl />
      <div className="oi-story">
        <h2 id="oi-title">
          <img src={wordmark} alt={brand.name} width={415} height={64} />
        </h2>
        <p>{t("openinvest.description")}</p>
        <div className="oi-links">
          <a href={t("openinvest.url")} target="_blank" rel="noopener noreferrer">
            {t("openinvest.visit")} <ArrowOutwardIcon aria-hidden="true" />
          </a>
          <a href={brand.repository} target="_blank" rel="noopener noreferrer">
            <GitHubIcon aria-hidden="true" /> GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
