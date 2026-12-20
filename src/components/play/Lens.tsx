import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { useEffect, useRef } from "react";
import { setLens } from "./events";
import "./lens.css";

const names: Record<string, string> = {
  nav: "Navbar",
  work: "Experience",
  projects: "Works",
  contact: "ContactAdvanced",
  openinvest: "OpenInvest",
};

function nameOf(section: Element) {
  const id = section.getAttribute("data-component") || section.id || section.tagName.toLowerCase();
  return (names[id] || id[0].toUpperCase() + id.slice(1)) + ".tsx";
}

const rect = (n: number) => Math.round(n);
function place(node: HTMLElement, left: number, top: number, width: number, height: number) {
  node.style.transform = "translate3d(" + rect(left) + "px," + rect(top) + "px,0)";
  node.style.width = rect(width) + "px";
  node.style.height = rect(height) + "px";
}

export default function Lens({ zh, close }: { zh: boolean; close: () => void }) {
  const overlay = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLSpanElement>(null);
  const calls = useRef<HTMLSpanElement>(null);
  const memory = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const layer = overlay.current!;
    const box = layer.querySelector<HTMLElement>(".lens-box")!;
    const label = layer.querySelector<HTMLElement>(".lens-tag")!;
    const info = layer.querySelector<HTMLElement>(".lens-selection")!;
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("section[data-component],#openinvest,footer"),
    );
    const labels = sections.map((section) => {
      const tag = document.createElement("span");
      tag.className = "lens-section";
      tag.textContent = nameOf(section);
      layer.append(tag);
      return tag;
    });
    let x = innerWidth * 0.5,
      y = innerHeight * 0.38;
    let animation = 0,
      frames = 0,
      since = performance.now(),
      dirty = true;
    let selected: Element | null = null;
    const invalidate = () => {
      dirty = true;
    };
    const pointer = (e: PointerEvent) => {
      if ((e.target as Element)?.closest("[data-play-ui]")) {
        return;
      }
      x = e.clientX;
      y = e.clientY;
      invalidate();
    };
    const onClick = (e: MouseEvent) => {
      // Touch users can inspect a link without accidentally leaving the page.
      if (e.detail && !(e.target as Element)?.closest("[data-play-ui],nav,form")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    function measure() {
      dirty = false;
      const width = innerWidth,
        height = innerHeight;
      const px = Math.min(x, width - 1),
        py = Math.min(y, height - 1);
      const hit = document.elementFromPoint(px, py);
      const section = hit?.closest("section[data-component], #openinvest, footer, nav");
      let target =
        hit?.closest("a,button,h1,h2,h3,p,img,canvas,li,label,input,textarea,[data-github-stats]") ?? section;
      if (section?.id === "openinvest" && !target?.closest(".oi-story")) {
        target = section.querySelector(".oi-flight:not([data-follow])") ?? section;
      }
      if (section && target && !hit?.closest("[data-play-ui]")) {
        selected = target;
      }
      const areas = sections.map((s) => s.getBoundingClientRect());
      if (!section && !hit?.closest("[data-play-ui]")) {
        selected = null;
      }
      const bounds = selected?.getBoundingClientRect();
      const style = selected && getComputedStyle(selected);
      const edges = ["Top", "Right", "Bottom", "Left"];
      const spacing = (kind: string) =>
        edges.map(
          (edge) => Number.parseFloat(style?.getPropertyValue(kind + "-" + edge.toLowerCase()) || "") || 0,
        );
      const pads = spacing("padding"),
        margins = spacing("margin");
      labels.forEach((tag, i) => {
        const r = areas[i];
        tag.hidden = r.bottom < 64 || r.top > height;
        if (!tag.hidden) {
          tag.style.transform =
            "translate3d(" + rect(Math.max(8, r.left + 7)) + "px," + rect(Math.max(75, r.top + 8)) + "px,0)";
        }
      });
      if (!bounds || !selected || bounds.top > height || bounds.bottom < 0) {
        box.hidden = label.hidden = true;
        return;
      }
      const owner = selected.closest("section[data-component],#openinvest,footer,nav") ?? selected;
      const file = nameOf(owner);
      const tag = selected.matches(".oi-flight") ? "wing.js" : selected.tagName.toLowerCase();
      const size = rect(bounds.width) + " × " + rect(bounds.height);
      const component = file + "  /  " + tag;
      box.hidden = label.hidden = false;
      place(box, bounds.left, bounds.top, bounds.width, bounds.height);
      box.style.borderWidth = pads.map((v) => v + "px").join(" ");
      const compact = (values: number[]) => {
        const [t, r, b, l] = values.map(rect);
        if (t === b && r === l) {
          return t === r ? String(t) : t + " " + r;
        }
        return [t, r, b, l].join(" ");
      };
      const pad = compact(pads),
        margin = compact(margins);
      label.textContent = component + "   " + size;
      label.style.left = Math.max(5, Math.min(bounds.left, width - 265)) + "px";
      label.style.top = Math.max(96, Math.min(height - 146, bounds.top - 27)) + "px";
      info.textContent =
        component +
        "   " +
        size +
        "\n" +
        (zh ? "内边距" : "padding") +
        " " +
        pad +
        "   " +
        (zh ? "外边距" : "margin") +
        " " +
        margin;
    }

    function sample(now: number) {
      animation = 0;
      if (document.hidden) {
        return;
      }
      if (dirty) {
        measure();
      }
      frames++;
      if (now - since >= 500) {
        fps.current!.textContent = String(Math.round((frames * 1000) / (now - since)));
        const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
          ?.usedJSHeapSize;
        memory.current!.textContent = heap ? String(Math.round(heap / 1048576)) : "—";
        let draws = 0;
        for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas[data-draws]")) {
          const r = c.getBoundingClientRect();
          if (r.width && r.bottom > 0 && r.top < innerHeight) {
            draws += Number(c.dataset.draws);
          }
        }
        calls.current!.textContent = String(draws);
        frames = 0;
        since = now;
        invalidate();
      }
      animation = requestAnimationFrame(sample);
    }
    const visibility = () => {
      cancelAnimationFrame(animation);
      frames = 0;
      since = performance.now();
      if (!document.hidden) {
        animation = requestAnimationFrame(sample);
      }
    };
    const resize = new ResizeObserver(invalidate);
    resize.observe(document.body);
    setLens(true);
    visibility();
    window.addEventListener("pointermove", pointer, { passive: true });
    window.addEventListener("pointerdown", pointer, { passive: true });
    window.addEventListener("scroll", invalidate, true);
    window.addEventListener("resize", invalidate);
    window.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      setLens(false);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("pointerdown", pointer);
      window.removeEventListener("scroll", invalidate, true);
      window.removeEventListener("resize", invalidate);
      window.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", visibility);
      resize.disconnect();
      cancelAnimationFrame(animation);
      labels.forEach((n) => n.remove());
    };
  }, [zh]);

  return (
    <div ref={overlay} className="lens" data-play-ui="">
      <div className="lens-box" hidden>
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="lens-tag" hidden />
      <AppBar
        component="aside"
        position="fixed"
        color="default"
        sx={{ top: "auto", bottom: 0, pointerEvents: "auto", pb: "env(safe-area-inset-bottom)" }}
      >
        <Toolbar variant="dense" className="lens-tools" sx={{ flexWrap: "wrap" }}>
          <Stack direction="row" spacing={{ xs: 1, sm: 3 }} sx={{ flexGrow: 1 }}>
            <Typography variant="caption" className="lens-col" title={zh ? "每秒帧数" : "Frames per second"}>
              <span ref={fps}>—</span> FPS
            </Typography>
            <Typography
              variant="caption"
              className="lens-col"
              title={zh ? "可见场景的 WebGL 绘制次数" : "WebGL draws for visible scenes"}
            >
              <span ref={calls}>—</span> Draws
            </Typography>
            <Typography
              variant="caption"
              className="lens-col"
              title={zh ? "浏览器提供的 JS 堆内存" : "JS heap, if available"}
            >
              <span ref={memory}>—</span> MB
            </Typography>
          </Stack>
          <Typography
            className="lens-selection"
            variant="caption"
            color="text.secondary"
            sx={{
              flexGrow: 1,
              flexBasis: { xs: "100%", md: "auto" },
              order: { xs: 1, md: 0 },
              pb: { xs: 1, md: 0 },
              whiteSpace: { xs: "pre-line", md: "normal" },
            }}
          />
          <Button color="inherit" onClick={close}>
            {zh ? "退出透视" : "Exit"}
          </Button>
        </Toolbar>
      </AppBar>
    </div>
  );
}
