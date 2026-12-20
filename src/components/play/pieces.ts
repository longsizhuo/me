// Pick only public, visible page fragments. Never clone an interactive DOM
// subtree or a form. The live page stays in place underneath the top layer.
type Piece = { view: HTMLElement; x: number; y: number; width: number; height: number };

export function collect(stage: HTMLElement, width: number, height: number) {
  const compact = width < 640 || height < 470;
  const max = compact ? 19 : 26;
  const chosen: Piece[] = [];
  const zone = stage.getBoundingClientRect();
  const used = new Set<Element>();
  const cards = new Set<Element>();
  const hits = (rect: DOMRect) =>
    rect.width > 2 &&
    rect.height > 2 &&
    rect.bottom > zone.top + 6 &&
    rect.y < zone.bottom - 4 &&
    rect.right > 0 &&
    rect.left < width;
  function make(view: HTMLElement, box: DOMRect, kind: string) {
    if (chosen.length >= max) {
      return;
    }
    view.classList.add("fall-piece", kind);
    stage.append(view);
    chosen.push({
      view,
      width: 0,
      height: 0,
      x: box.left + box.width / 2,
      y: box.top + box.height / 2 - zone.top,
    });
  }
  function text(label: string, box: DOMRect, kind = "word", size = 0) {
    const view = document.createElement("span");
    view.textContent = label;
    if (size) {
      view.style.fontSize = size + "px";
    }
    make(view, box, kind);
  }
  function letters(value: string, box: DOMRect, accent = false) {
    const glyphs = Array.from(value.trim()).slice(0, compact ? 10 : 14);
    const step = box.width / Math.max(1, glyphs.length);
    const size = Math.min(compact ? 49 : 76, Math.max(36, box.height * 0.85), Math.max(37, step * 1.55));
    glyphs.forEach((letter, i) => {
      if (!letter.trim()) {
        return;
      }
      text(
        letter,
        new DOMRect(box.x + step * i, box.y, step, box.height),
        accent ? "accent" : "letter",
        size,
      );
    });
  }
  const seen = (e: Element) =>
    !e.closest("nav,dialog,form,[data-play-ui],.oi-flight[data-follow],.site-mascot,.site-scroll-top");
  const cardSelector =
    "[data-github-pins] > a, [data-github-stats] > a, [data-fall-card], section[data-component=writing] a[href]:has(h3)";
  const tileCount = compact ? 3 : 7;
  for (const el of document.querySelectorAll<HTMLElement>(cardSelector)) {
    const box = el.getBoundingClientRect();
    const overlap = Math.min(box.bottom, zone.bottom) - Math.max(box.top, zone.top);
    if (!hits(box) || overlap < Math.min(84, box.height * 0.4)) {
      continue;
    }
    const mini = document.createElement("div");
    const cover = el.querySelector("img");
    if (cover?.naturalWidth) {
      const icon = new Image();
      icon.src = cover.currentSrc;
      icon.alt = "";
      mini.append(icon);
    }
    const label = document.createElement("strong");
    label.textContent = el.querySelector("h3")?.textContent || el.innerText.split("\n")[0];
    const subtitle = document.createElement("small");
    subtitle.textContent =
      el.querySelector("p:last-child")?.textContent || el.querySelector("p")?.textContent || "";
    mini.append(label, subtitle);
    cards.add(el);
    make(mini, box, "tile");
    if (cards.size === tileCount) {
      break;
    }
  }
  const candidates = document.querySelectorAll<HTMLElement>(
    "section img, section h1, section h2, section h3, section a, section p, footer a",
  );
  const items = Array.from(candidates).filter((e) => {
    if (!seen(e) || e.closest(cardSelector)) {
      return false;
    }
    const r = e.getBoundingClientRect();
    return (
      hits(r) && Math.min(zone.bottom, r.bottom) - Math.max(zone.top, r.top) >= Math.min(60, r.height * 0.64)
    );
  });
  for (const el of items) {
    if (!(el instanceof HTMLImageElement) || !el.complete || !el.naturalWidth) {
      continue;
    }
    const box = el.getBoundingClientRect();
    const wordmark = el.closest("h2");
    if (wordmark) {
      letters(el.alt, box, true);
      used.add(wordmark);
      continue;
    }
    const view = document.createElement("div");
    const owl = el.closest(".oi-flight");
    const scaleLimit = owl ? (compact ? 0.56 : 0.31) : compact ? 0.36 : 0.24;
    const ratio = Math.min(1, (scaleLimit * width) / box.width, (height * 0.36) / box.height);
    const w = Math.max(38, box.width * ratio),
      h = Math.max(36, box.height * ratio);
    view.style.width = w + "px";
    view.style.height = h + "px";
    const frame = owl?.querySelector("canvas");
    if (frame && frame.width > 0 && el.style.visibility === "hidden") {
      const copy = document.createElement("canvas");
      copy.width = Math.round(w * 2);
      copy.height = Math.round(h * 2);
      copy.getContext("2d")?.drawImage(frame, 0, 0, copy.width, copy.height);
      view.append(copy);
    } else {
      const img = new Image();
      img.alt = "";
      img.src = el.currentSrc || el.src;
      view.append(img);
    }
    make(view, box, owl ? "paper" : "photo");
    if (el.parentElement?.tagName === "A") {
      used.add(el.parentElement);
    }
    if (chosen.length >= (compact ? 5 : 9)) {
      break;
    }
  }

  for (const el of items) {
    if (!el.matches("h1,h2") || used.has(el)) {
      continue;
    }
    const box = el.getBoundingClientRect();
    const name = el.querySelector(".play-name");
    if (name) {
      letters(name.textContent || "", name.getBoundingClientRect(), true);
      const range = document.createRange();
      range.selectNodeContents(el.firstChild!);
      letters(el.firstChild?.textContent || "", range.getBoundingClientRect());
    } else {
      const range = document.createRange();
      range.selectNodeContents(el);
      letters(el.innerText, range.getBoundingClientRect().width ? range.getBoundingClientRect() : box);
    }
  }
  for (const el of items) {
    if (used.has(el) || !el.matches("h3,p,a") || (el.closest("a") !== null && el.tagName !== "A")) {
      continue;
    }
    const value = el.innerText.trim();
    if (!value || (value.length > 47 && el.tagName !== "A")) {
      continue;
    }
    const label =
      el.tagName === "A" && el.previousElementSibling?.tagName === "STRONG"
        ? el.previousElementSibling.textContent?.replace(/:$/, "")
        : value;
    if (label) {
      text(label, el.getBoundingClientRect(), el.matches("a") ? "key" : "word");
    }
  }
  for (const el of items) {
    if (!el.matches("section p") || el.innerText.length <= 47) {
      continue;
    }
    const box = el.getBoundingClientRect();
    const phrases = el.innerText
      .split(/[，。,.!?、·。！\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (let j = 0; j < Math.min(5, phrases.length); j++) {
      const line = phrases[j].slice(0, compact ? 16 : 26);
      const left = box.left + Math.min(box.width - 125, (j % 2) * box.width * 0.5);
      text(line, new DOMRect(left, box.y + 24 * j, Math.min(170, box.width), 28), "sentence");
    }
  }
  const extras = ["{ }", "</>", "✦", "TS", "@", "✧", "⌘", "JS", "↗", "⚡︎", "01"];
  for (let i = 0; chosen.length < (compact ? 10 : 15) && i < extras.length; i++) {
    text(
      extras[i],
      new DOMRect(
        (0.1 + 0.8 * ((i * 0.382 + 0.3) % 1)) * width,
        height * (0.13 + 0.46 * ((i * 0.618 + 0.45) % 1)),
        40,
        36,
      ),
      i % 2 ? "key" : "accent",
      i % 2 ? 0 : 36,
    );
  }
  // One style flush after all writes. Keep a free lane for a dragged object.
  const areaLimit = width * height * (compact ? 0.38 : 0.42);
  let area = 0;
  for (const item of chosen) {
    item.width = item.view.offsetWidth;
    item.height = item.view.offsetHeight;
  }
  return chosen.filter((item) => {
    if (area > 0 && area + item.width * item.height > areaLimit) {
      item.view.remove();
      return false;
    }
    area += item.width * item.height;
    return item.width > 0 && item.height > 0;
  });
}
