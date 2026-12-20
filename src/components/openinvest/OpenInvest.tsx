import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { useTranslation } from "react-i18next";
import useMediaQuery from "@mui/material/useMediaQuery";
import GitHubIcon from "@mui/icons-material/GitHub";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";

import { lensOn } from "../play/events";
import brand from "../../i18n/openinvest.json";
import preview from "../../assets/openinvest/paper-preview.webp";
import paper from "../../assets/openinvest/paper.webp";
import paperAvif from "../../assets/openinvest/paper.avif";
import smallPaper from "../../assets/openinvest/paper-small.webp";
import smallPaperAvif from "../../assets/openinvest/paper-small.avif";
import wild from "../../assets/openinvest/wild.webp";
import wildAvif from "../../assets/openinvest/wild.avif";
import smallWild from "../../assets/openinvest/wild-small.webp";
import smallWildAvif from "../../assets/openinvest/wild-small.avif";
import wordmark from "../../assets/openinvest/wordmark.svg";
import "./openinvest.css";

function Owl({ zh }: { zh: boolean }) {
  const [near, setNear] = useState(false);
  const compact = useMediaQuery("(max-width: 600px), (max-height: 480px)");
  const image = useRef<HTMLImageElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const quiet = useMediaQuery("(prefers-reduced-motion: reduce), (forced-colors: active)");

  useEffect(() => {
    // Native lazy loading reaches well beyond the hero. Keep a small paper
    // preview until the first scroll, including restored positions and links.
    const start = () => {
      const top = image.current!.getBoundingClientRect().top;
      if (top <= innerHeight || (scrollY > 0 && top <= innerHeight + 450)) {
        setNear(true);
        stop();
      }
    };
    function stop() {
      window.removeEventListener("scroll", start);
      window.removeEventListener("resize", start);
    }
    window.addEventListener("scroll", start, { passive: true });
    window.addEventListener("resize", start);
    start();
    return stop;
  }, []);

  useEffect(() => {
    if (!near) {
      return;
    }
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

    const photograph = photo.current!;
    Promise.all([import("./flight.js"), poster.decode()])
      .then(([{ mountFlight }]) => {
        if (active) {
          dispose = mountFlight(plate, poster, photograph);
        }
      })
      .catch(() => {
        // Keep the paper image if the optional animation failed to load.
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, [near, quiet, compact]);

  return (
    <div className="oi-sky">
      <div className="oi-flight" aria-hidden="true">
        <picture>
          {near && <source type="image/avif" srcSet={compact ? smallPaperAvif : paperAvif} />}
          <img
            ref={image}
            src={near ? (compact ? smallPaper : paper) : preview}
            width={2060}
            height={763}
            decoding="async"
            fetchPriority={near ? "auto" : "low"}
            alt=""
            draggable="false"
          />
        </picture>
        <canvas ref={canvas} />
      </div>
      <button type="button" className="oi-trigger" aria-label={zh ? "让雪鸮起飞" : "Launch the owl"} />
      {/* Decode both layers in parallel. Only the canvas displays the photo. */}
      {near && !quiet && (
        <picture hidden>
          <source type="image/avif" srcSet={compact ? smallWildAvif : wildAvif} />
          <img ref={photo} src={compact ? smallWild : wild} decoding="async" alt="" />
        </picture>
      )}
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
