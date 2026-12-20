import type snapshot from "./github.json";
export function validProfile(data: unknown): data is typeof snapshot;
