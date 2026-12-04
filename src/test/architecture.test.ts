// The folder rules of docs/web-app/ARCHITECTURE.md §3, checked on every `npm run check`:
// which layer may import which, no slice reaching into another slice's server/ code, no cycles
// between slices, nothing back at the paths tickets 0.1–0.3 emptied, no token in the browser (0.2),
// every route handler built with defineRoute and `server-only` on every server file (0.3).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "..");
const EXTS = [".ts", ".tsx", ".js"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path.endsWith(join("lib", "api", "generated")) ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("~/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  const candidates = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => join(base, "index" + e))];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

const IMPORT_RE = /(?:\bfrom\s+|\bimport\s*\(\s*|^\s*import\s+)["']([^"']+)["']/gm;

/** Every import between two of our own files, as src-relative paths. */
const edges = sourceFiles(SRC).flatMap((file) =>
  [...readFileSync(file, "utf8").matchAll(IMPORT_RE)].flatMap(([, spec]) => {
    const target = spec ? resolveImport(file, spec) : null;
    return target ? [{ from: relative(SRC, file), to: relative(SRC, target) }] : [];
  }),
);

/** app, components, hooks, lib, features/<slice>, test or a root file. */
function layer(path: string): string {
  const [top, second] = path.split("/");
  return top === "features" ? `features/${second}` : (top ?? path);
}

const describeEdges = (list: typeof edges) => list.map((e) => `${e.from} → ${e.to}`);

describe("architecture (docs/web-app/ARCHITECTURE.md §3)", () => {
  it("finds the source files and their imports", () => {
    expect(edges.length).toBeGreaterThan(200);
  });

  it("keeps components/, hooks/ and lib/ free of features/ and app/", () => {
    const bad = edges.filter(
      (e) => ["components", "hooks", "lib"].includes(layer(e.from)) && (layer(e.to).startsWith("features/") || layer(e.to) === "app"),
    );
    expect(describeEdges(bad)).toEqual([]);
  });

  it("keeps lib/ below components/ and hooks/", () => {
    const bad = edges.filter((e) => layer(e.from) === "lib" && ["components", "hooks"].includes(layer(e.to)));
    expect(describeEdges(bad)).toEqual([]);
  });

  it("lets only app/ and the slice itself use a slice's server/ code", () => {
    const bad = edges.filter((e) => {
      const target = /^features\/([^/]+)\/server\//.exec(e.to);
      return target && layer(e.from) !== "app" && layer(e.from) !== `features/${target[1]}`;
    });
    expect(describeEdges(bad)).toEqual([]);
  });

  it("has no cycles between slices", () => {
    const graph = new Map<string, Set<string>>();
    for (const e of edges) {
      const a = layer(e.from);
      const b = layer(e.to);
      if (a !== b && a.startsWith("features/") && b.startsWith("features/")) {
        graph.set(a, (graph.get(a) ?? new Set()).add(b));
      }
    }
    const cycles: string[] = [];
    const walk = (node: string, path: string[]) => {
      for (const next of graph.get(node) ?? []) {
        if (path.includes(next)) cycles.push([...path.slice(path.indexOf(next)), next].join(" → "));
        else walk(next, [...path, next]);
      }
    };
    for (const start of graph.keys()) walk(start, [start]);
    expect([...new Set(cycles)]).toEqual([]);
  });

  it("leaves the paths tickets 0.1, 0.2 and 0.3 emptied empty", () => {
    const old = [
      "app/components",
      "lib/schemas.ts",
      "lib/api-helpers.ts",
      "lib/rate-limit.ts",
      "lib/verify-jwt.ts",
      "lib/cognito-utils.ts",
      "lib/pricing.ts",
      "lib/event-join",
      "lib/club-membership",
      "lib/app-api/index.ts",
      "lib/app-api/types.ts",
      // 0.2: the session is in httpOnly cookies
      "lib/session/AuthContext.tsx",
      "app/auth/callback",
      "app/api/auth/refresh",
      // 0.3: the /api URLs regrouped by domain
      "app/api/auth/me",
      "app/api/auth/profile",
      "app/api/cancel-join",
      "app/api/club-membership",
      "app/api/club-status",
      "app/api/club-subscription",
      "app/api/club-tier-fees",
      "app/api/confirm-arrival",
      "app/api/event-host",
      "app/api/event-status",
      "app/api/event-tickets",
      "app/api/join",
      "app/api/leave",
      "app/api/payment-sheet",
      "app/api/post-fees",
      "app/api/ticket-cart",
      "app/api/upload",
      "lib/app-api/schemas/participation.ts",
    ];
    // Git keeps no empty folders, so only files count.
    const hasFiles = (p: string): boolean =>
      existsSync(p) && (statSync(p).isFile() || readdirSync(p).some((name) => hasFiles(join(p, name))));
    expect(old.filter((p) => hasFiles(join(SRC, p)))).toEqual([]);
  });

  it("keeps tokens out of the browser (0.2: they live in httpOnly cookies)", () => {
    const sources = sourceFiles(SRC)
      .filter((file) => !file.endsWith(".test.ts"))
      .map((file) => ({ path: relative(SRC, file), text: readFileSync(file, "utf8") }));
    // Only SessionProvider names the retired localStorage key, to delete it.
    const oldTokenKey = sources.filter((f) => f.text.includes("togeda_token") && f.path !== "lib/session/SessionProvider.tsx");
    // The browser never sends Authorization: only the server-only backend client does.
    const authHeader = sources.filter(
      (f) => /\bAuthorization\b|\bbearer\(/.test(f.text) && !f.path.startsWith("lib/api/"),
    );
    expect(oldTokenKey.map((f) => f.path)).toEqual([]);
    expect(authHeader.map((f) => f.path)).toEqual([]);
  });

  it("builds every route handler with defineRoute (0.3)", () => {
    const routes = sourceFiles(join(SRC, "app", "api")).filter((file) => file.endsWith("route.ts"));
    expect(routes.length).toBeGreaterThan(0);
    const offenders = routes.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      const handlers = [...text.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b(.*)$/gm)];
      const bad = handlers.filter(([, , rest]) => !/^\s*=\s*defineRoute\(/.test(rest ?? ""));
      const reexports = /^export\s*\{/m.test(text);
      return handlers.length === 0 || bad.length > 0 || reexports ? [relative(SRC, file)] : [];
    });
    expect(offenders).toEqual([]);
  });

  it("starts every server-only file with `import \"server-only\"` (0.3)", () => {
    const server = sourceFiles(SRC)
      .map((file) => relative(SRC, file))
      .filter(
        (path) =>
          !path.endsWith(".test.ts") &&
          (/^lib\/(api|auth|config|http)\//.test(path) || /^features\/[^/]+\/server\//.test(path)) &&
          // Types only, so client components may `import type` them (CLAUDE.md, Backend API rule 1).
          path !== "lib/api/types.ts",
      );
    expect(server.length).toBeGreaterThan(0);
    const missing = server.filter((path) => !/^import "server-only";$/m.test(readFileSync(join(SRC, path), "utf8").split("\n").slice(0, 3).join("\n")));
    expect(missing).toEqual([]);
  });
});
