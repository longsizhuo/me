import { useSyncExternalStore } from "react";
import fallback from "./github.json";
import { validProfile } from "./validateGithub.js";

export type PinnedRepo = (typeof fallback.repos)[number];

// About and Projects share the same snapshot, including across language switches.
let current = fallback;
const listeners = new Set<() => void>();
const hour = 60 * 60 * 1000;
let lastCheck = 0;
let timer: number;

async function refresh() {
  if (document.hidden || Date.now() - lastCheck < hour) {return;}
  lastCheck = Date.now();
  try {
    const response = await fetch("/github-profile.json", {
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {return;}
    const next: unknown = await response.json();
    if (validProfile(next) && Date.parse(next.updatedAt) > Date.parse(current.updatedAt)) {
      current = next;
      listeners.forEach((notify) => notify());
    }
  } catch {
    // Keep the last good data on timeout, a missing file or an HTML fallback.
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    void refresh();
    timer = window.setInterval(refresh, hour);
    document.addEventListener("visibilitychange", refresh);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    }
  };
}

export function useGithubProfile() {
  return useSyncExternalStore(subscribe, () => current, () => fallback);
}
