import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ErrorBoundary } from "../ErrorBoundary";
import type { Mode } from "./events";
import IconButton from "@mui/material/IconButton";
import SportsEsportsOutlined from "@mui/icons-material/SportsEsportsOutlined";
import Button from "@mui/material/Button";

const Playground = lazy(() => import("./Playground"));

export default function Launcher({ closeMenu }: { closeMenu: () => void }) {
  const { i18n } = useTranslation();
  const zh = i18n.language === "zh";
  const [mode, setMode] = useState<Mode>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      ) {
        return;
      }
      if ((event.target as HTMLElement)?.closest("textarea,input,select,[contenteditable=true]")) {
        return;
      }
      if (event.key === "Escape" && mode === "lens") {
        event.preventDefault();
        setMode(null);
        button.current?.focus({ preventScroll: true });
        return;
      }
      if (!event.shiftKey || (mode && mode !== "lens") || document.querySelector("dialog[open]")) {
        return;
      }
      const next = event.code === "KeyD" ? "lens" : event.code === "KeyG" ? "gravity" : null;
      if (next) {
        event.preventDefault();
        setMode(mode === next ? null : next);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [mode]);

  useEffect(() => {
    if (mode) {
      document.documentElement.setAttribute("data-play", mode);
    }
    window.dispatchEvent(new Event("play:mode"));
    return () => {
      document.documentElement.removeAttribute("data-play");
      window.dispatchEvent(new Event("play:mode"));
    };
  }, [mode]);

  const title = zh ? "游乐场" : "Playground";
  return (
    <>
      <IconButton
        ref={button}
        className="play-trigger"
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={mode === "menu"}
        sx={{ color: "var(--color-secondary)", my: -1 }}
        data-play-ui=""
        onClick={() => {
          closeMenu();
          setMode("menu");
        }}
      >
        <SportsEsportsOutlined />
      </IconButton>
      {mode &&
        createPortal(
          <ErrorBoundary
            key={mode}
            label="playground"
            fallback={
              <Button
                variant="contained"
                sx={{ position: "fixed", top: 80, right: 16, zIndex: 1500 }}
                onClick={() => {
                  setMode(null);
                }}
              >
                {zh ? "加载失败，关闭" : "Unavailable · Close"}
              </Button>
            }
          >
            <Suspense fallback={null}>
              <Playground mode={mode} change={setMode} zh={zh} anchor={button.current} />
            </Suspense>
          </ErrorBoundary>,
          document.body,
        )}
    </>
  );
}
