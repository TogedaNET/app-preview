// The design rules of docs/web-app/ARCHITECTURE.md §8, checked on every `npm run check` (from 0.6):
// colours come from the tokens in src/styles/globals.css, never raw greys, white or black, and
// icons come from Icon, BrandIcon or Spinner, never an inline <svg>.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path.endsWith(join("lib", "api", "generated")) ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles(SRC).filter((f) => !f.endsWith(".test.ts"));

/** Lines (path:line: match) where `re` matches, in the given files. */
function hits(list: string[], re: RegExp): string[] {
  return list.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) => [...line.matchAll(re)].map((m) => `${relative(SRC, file)}:${i + 1}: ${m[0]}`)),
  );
}

// A colour utility (any variant prefix) on a raw neutral: bg-stone-900, hover:text-white, border-white/10, …
const RAW_NEUTRAL =
  /(?<![\w-])(?:bg|text|border(?:-[trblxy])?|ring(?:-offset)?|divide|from|via|to|fill|stroke|placeholder|accent|outline|decoration|caret|shadow)-(?:stone|white|black|gray|zinc|neutral|slate)(?:-\d{2,3})?(?:\/[\w.[\]]+)?(?![\w-])/g;

const ICON_FILES = ["components/ui/Icon.tsx", "components/ui/BrandIcon.tsx", "components/ui/Spinner.tsx"];

describe("design system (docs/web-app/ARCHITECTURE.md §8)", () => {
  it("finds the source files", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("uses colour tokens, never raw stone, white or black utilities", () => {
    expect(hits(files, RAW_NEUTRAL)).toEqual([]);
  });

  it("draws icons only in Icon, BrandIcon and Spinner", () => {
    const others = files.filter((f) => !ICON_FILES.includes(relative(SRC, f)));
    expect(hits(others, /<svg\b/g)).toEqual([]);
  });
});
