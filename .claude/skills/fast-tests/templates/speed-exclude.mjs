import { readFileSync } from "node:fs";

export function slowFiles(speedFile, env = process.env) {
  if (env.FAST_TESTS_ALL) return [];
  return JSON.parse(readFileSync(speedFile, "utf8")).slow_files ?? [];
}
