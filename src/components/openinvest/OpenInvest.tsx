import { useEffect, useRef } from "react";
import { useInView } from "motion/react";
import { useTranslation } from "react-i18next";
import useMediaQuery from "@mui/material/useMediaQuery";
import GitHubIcon from "@mui/icons-material/GitHub";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";

import { lensOn } from "../play/events";
import brand from "../../i18n/openinvest.json";
import paper from "../../assets/openinvest/paper.webp";
import wordmark from "../../assets/openinvest/wordmark.svg";
import "./openinvest.css";

function Owl({ zh }: { zh: boolean }) {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const quiet = useMediaQuery("(prefers-reduced-motion: reduce), (forced-colors: active)");

  useEffect(() => {
    const poster = image.current!;
    const plate = canvas.current!;
    if (quiet) {
      // Keep motion disabled, but allow an explicitly requested static mesh.
      let disposed = false;
      function draw() {
        if (!lensOn()) {
          plate.width = 0;
          return;
        }
        void Promise.all([poster.decode(), import("./blueprint.js")])
          .then(([, { blueprint }]) => {
            const ctx = plate.getContext("2d");
            if (!ctx || disposed || !lensOn()) {
              return;
            }
            plate.width = Math.min(2060, Math.max(1, poster.clientWidth * 2));
            plate.height = Math.round((plate.width * 763) / 2060);
            ctx.drawImage(poster, 0, 0, plate.width, plate.height);
            blueprint(ctx);
          })
          .catch(() => {});
      }
      draw();
      window.addEventListener("play:lens", draw);
      return () => {
        disposed = true;
        window.removeEventListener("play:lens", draw);
        plate.width = 0;
      };
    }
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
    <div className="oi-sky">
      <div className="oi-flight" aria-hidden="true">
        <img
          ref={image}
          src={paper}
          width={2060}
          height={763}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          alt=""
          draggable="false"
        />
        <canvas ref={canvas} />
      </div>
      <button type="button" className="oi-trigger" aria-label={zh ? "让雪鸮起飞" : "Launch the owl"} />
    </div>
  );
}

export default function OpenInvest() {
  const { t, i18n } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { amount: 0.12 });
  return (
    <section
      ref={section}
      id="openinvest"
      aria-labelledby="oi-title"
      className="oi-feature"
      data-in-view={inView || undefined}
    >
      <Owl zh={i18n.language === "zh"} />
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
