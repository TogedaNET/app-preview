#!/usr/bin/env python3
"""Map the backend calls in iOS files to spec operations, and check each one
against app-preview's spec, prod's live spec and app-preview's services.

Usage:
  python3 -I api_map.py [--no-prod] <ios file or folder>...

<ios file or folder> is relative to the iOS repo root, to its TogedaTest3/
source folder, or absolute. Folders are scanned for *.swift.

iOS wrapper names often differ from operationIds (getEvent -> getPostById),
so every APIClient.shared.X( / AuthService.shared.X( call is resolved through
the client.<operationId>( call inside the wrapper's body.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime

IOS_ROOT = os.environ.get("TOGEDA_IOS_ROOT", "/Users/borislavl/Documents/SwiftUI/TogedaTest3")
IOS_SRC = os.path.join(IOS_ROOT, "TogedaTest3")
WRAPPER_FILES = {
    "APIClient": os.path.join(IOS_SRC, "Services/APIClient.swift"),
    "AuthService": os.path.join(IOS_SRC, "Services/AuthService.swift"),
}
PROD_URL = "https://api.togeda.net/v3/api-docs.yaml"
METHODS = ("get", "post", "put", "patch", "delete")

FUNC_RE = re.compile(r"^\s*(?:@\w+(?:\([^)]*\))?\s+)*(?:(?:public|private|fileprivate|internal|static|class|final|override|nonisolated|mutating)\s+)*func\s+(\w+)")
CLIENT_RE = re.compile(r"\bclient\.(\w+)\(")
CALL_RE = re.compile(r"\b(APIClient|AuthService)\.shared\.(\w+)\(")


def die(msg):
    print(f"error: {msg}", file=sys.stderr)
    sys.exit(1)


def git(root, *args):
    r = subprocess.run(["git", "-C", root, *args], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ""


def web_root():
    root = git(os.path.dirname(os.path.abspath(__file__)), "rev-parse", "--show-toplevel")
    return root or die("run this from inside the app-preview repo")


def resolve_inputs(paths):
    files, missing = [], []
    for p in paths:
        p = p.rstrip("/")
        cands = [p] if os.path.isabs(p) else [os.path.join(IOS_ROOT, p), os.path.join(IOS_SRC, p)]
        hit = next((c for c in cands if os.path.exists(c)), None)
        if not hit:
            missing.append(p)
        elif os.path.isdir(hit):
            for d, _, names in os.walk(hit):
                files += [os.path.join(d, n) for n in sorted(names) if n.endswith(".swift")]
        else:
            files.append(hit)
    if missing:
        die("not found (checked the iOS repo root and TogedaTest3/): " + ", ".join(missing))
    return sorted(set(files))


def index_wrappers():
    """{"APIClient": {"getEvent": {"getPostById"}}, "AuthService": {...}}"""
    index = {}
    for svc, path in WRAPPER_FILES.items():
        funcs, current = {}, None
        with open(path, encoding="utf-8") as f:
            for line in f:
                m = FUNC_RE.match(line)
                if m:
                    current = m.group(1)
                    funcs.setdefault(current, set())
                if current:
                    funcs[current].update(CLIENT_RE.findall(line))
        index[svc] = funcs
    return index


def find_calls(files):
    """{(svc, name): ["Core/X.swift:L12", ...]}"""
    calls = {}
    for path in files:
        rel = os.path.relpath(path, IOS_SRC) if path.startswith(IOS_SRC + "/") else os.path.relpath(path, IOS_ROOT)
        with open(path, encoding="utf-8", errors="replace") as f:
            for n, line in enumerate(f, 1):
                for svc, name in CALL_RE.findall(line):
                    calls.setdefault((svc, name), []).append(f"{rel}:L{n}")
    return calls


def load_spec(path):
    ruby = "/usr/bin/ruby" if os.path.exists("/usr/bin/ruby") else "ruby"
    code = ("src = File.read(ARGV[0]); "
            "puts JSON.generate(YAML.safe_load(src, permitted_classes: [Date, Time], aliases: true))")
    r = subprocess.run([ruby, "--disable-gems", "-ryaml", "-rjson", "-rdate", "-e", code, path],
                       capture_output=True, text=True)
    if r.returncode != 0:
        die(f"couldn't parse {path}: {r.stderr.strip()[:300]}")
    return json.loads(r.stdout)


def spec_ops(spec):
    ops = {}
    for p, item in (spec.get("paths") or {}).items():
        for m, op in (item or {}).items():
            if m in METHODS and isinstance(op, dict) and op.get("operationId"):
                ops[op["operationId"]] = {"method": m.upper(), "path": p, "op": op}
    return ops


def refs(node, out):
    if isinstance(node, dict):
        r = node.get("$ref")
        if isinstance(r, str) and r.startswith("#/components/schemas/"):
            out.add(r.rsplit("/", 1)[1])
        for v in node.values():
            refs(v, out)
    elif isinstance(node, list):
        for v in node:
            refs(v, out)
    return out


def op_schemas(op, schemas):
    """Schemas an operation sends or receives (2xx), plus the ones they reference directly."""
    direct = refs(op.get("requestBody"), set())
    for code, resp in (op.get("responses") or {}).items():
        if str(code).startswith("2"):
            refs(resp, direct)
    nested = set()
    for name in direct:
        refs(schemas.get(name), nested)
    return direct | nested


def fetch_prod(tmp):
    dest = os.path.join(tmp, "prod.yaml")
    r = subprocess.run(["curl", "-sS", "-L", "--max-time", "60", "-o", dest, "-w", "%{http_code}", PROD_URL],
                       capture_output=True, text=True)
    if r.returncode != 0 or r.stdout.strip() != "200":
        return None, f"download failed (HTTP {r.stdout.strip() or '?'}: {r.stderr.strip()[:120]})"
    with open(dest, encoding="utf-8", errors="replace") as f:
        if not f.readline().startswith("openapi:"):
            return None, "response is not an OpenAPI YAML document"
    return load_spec(dest), None


def web_services(root):
    """({operationId: "posts.ts"}, {tag: "posts.ts"})"""
    wrapped, tags = {}, {}
    sdir = os.path.join(root, "src/lib/api/services")
    for name in sorted(os.listdir(sdir)):
        if not name.endswith(".ts"):
            continue
        text = open(os.path.join(sdir, name), encoding="utf-8").read()
        for op in re.findall(r'unwrap\(\s*"(\w+)"', text):
            wrapped[op] = name
        for tag in re.findall(r"Spec tag ([\w-]+)", text):
            tags[tag] = name
    return wrapped, tags


def web_callers(root, ops):
    """{operationId: ["src/app/api/join/route.ts", ...]} for wrapped operations."""
    hits = {op: [] for op in ops}
    pats = {op: re.compile(r"\." + re.escape(op) + r"\(") for op in ops}
    base = os.path.join(root, "src/app")
    for d, _, names in os.walk(base):
        for n in sorted(names):
            if n.endswith((".ts", ".tsx")):
                path = os.path.join(d, n)
                text = open(path, encoding="utf-8").read()
                for op, pat in pats.items():
                    if pat.search(text):
                        hits[op].append(os.path.relpath(path, root))
    return hits


def main(argv):
    no_prod = "--no-prod" in argv
    args = [a for a in argv if a != "--no-prod"]
    if not args or any(a.startswith("-") for a in args):
        print(__doc__.strip())
        sys.exit(2)
    root = web_root()
    files = resolve_inputs(args)
    index = index_wrappers()
    calls = find_calls(files)

    web_spec = load_spec(os.path.join(root, "openapi/openapi.yaml"))
    ios_path = os.path.join(IOS_SRC, "openapi.yaml")
    with open(ios_path, "rb") as a, open(os.path.join(root, "openapi/openapi.yaml"), "rb") as b:
        ios_spec = web_spec if a.read() == b.read() else load_spec(ios_path)
    prod_spec, prod_note = None, "skipped with --no-prod"
    if not no_prod:
        tmp = tempfile.mkdtemp(prefix="api_map_")
        try:
            prod_spec, err = fetch_prod(tmp)
            prod_note = err or f"downloaded {datetime.now():%Y-%m-%d %H:%M}"
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    web_ops, ios_ops = spec_ops(web_spec), spec_ops(ios_spec)
    prod_ops = spec_ops(prod_spec) if prod_spec else None
    wrapped, tag_files = web_services(root)

    rows, unresolved, helpers, op_names = [], [], [], set()
    for (svc, name), where in sorted(calls.items()):
        ops = sorted(index[svc].get(name, set()))
        if name not in index[svc]:
            unresolved.append((svc, name, where))
        elif not ops:
            helpers.append(f"`{svc}.{name}`")
        for op in ops:
            rows.append((svc, name, op, where))
            op_names.add(op)
    callers = web_callers(root, sorted(o for o in op_names if o in wrapped))

    sha = git(IOS_ROOT, "rev-parse", "--short", "HEAD") or "?"
    branch = git(IOS_ROOT, "branch", "--show-current") or "?"
    print("# API map\n")
    print(f"- iOS: `{sha}` on `{branch}`; scanned {len(files)} Swift file(s), {len(calls)} distinct call(s)")
    print("- Web spec: `openapi/openapi.yaml`" + (" (identical to the iOS spec)" if ios_spec is web_spec else " (differs from the iOS spec)"))
    print(f"- Prod spec ({PROD_URL}): {prod_note}\n")

    if rows:
        print("| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |")
        print("|---|---|---|---|---|---|---|")
    missing_web, not_prod, not_wrapped = [], [], []
    for svc, name, op, where in rows:
        info = web_ops.get(op) or ios_ops.get(op)
        mp = f"`{info['method']} {info['path']}`" if info else "?"
        in_web = "yes" if op in web_ops else ("**no** (iOS spec only)" if op in ios_ops else "**no** (in neither spec)")
        if op not in web_ops:
            missing_web.append(op)
        if prod_ops is None:
            prod = "?"
        elif op in prod_ops:
            prod = "yes"
        else:
            prod = "**no**"
            not_prod.append(op)
        svc_file = f"`{wrapped[op]}`" if op in wrapped else "—"
        if op not in wrapped and info:
            tag = (info["op"].get("tags") or ["?"])[0]
            not_wrapped.append((op, tag, tag_files.get(tag)))
        used = ", ".join(f"`{c}`" for c in callers.get(op, [])) or "—"
        print(f"| `{svc}.{name}` ({len(where)}×) | `{op}` | {mp} | {in_web} | {prod} | {svc_file} | {used} |")

    if prod_ops is not None and op_names:
        prod_schemas = (prod_spec.get("components") or {}).get("schemas") or {}
        web_schemas = (web_spec.get("components") or {}).get("schemas") or {}
        touched = set()
        for op in op_names:
            if op in web_ops:
                touched |= op_schemas(web_ops[op]["op"], web_schemas)
        diffs = []
        for name in sorted(touched):
            w, p = web_schemas.get(name), prod_schemas.get(name)
            if w is None:
                continue
            if p is None:
                diffs.append(f"- `{name}`: not on prod at all")
                continue
            wp, pp = set((w.get("properties") or {})), set((p.get("properties") or {}))
            bits = []
            if wp - pp:
                bits.append("only in the web spec (dev-only): " + ", ".join(f"`{k}`" for k in sorted(wp - pp)))
            if pp - wp:
                bits.append("only on prod: " + ", ".join(f"`{k}`" for k in sorted(pp - wp)))
            if w.get("enum") != p.get("enum"):
                bits.append(f"enum differs: web {w.get('enum')} vs prod {p.get('enum')}")
            if sorted(w.get("required") or []) != sorted(p.get("required") or []):
                bits.append("required list differs")
            if bits:
                diffs.append(f"- `{name}`: " + "; ".join(bits))
        print("\n## Schemas these operations use that differ on prod\n")
        print("\n".join(diffs) if diffs else "None: every schema they send or receive matches prod.")

    if helpers:
        print(f"\nHelpers without a backend call (not operations): {', '.join(helpers)}. "
              "If one wraps other wrappers, read it by hand.")
    if unresolved:
        print("\n## Not resolved\n")
        for svc, name, where in unresolved:
            print(f"- `{svc}.shared.{name}`: no `func {name}` in {os.path.basename(WRAPPER_FILES[svc])}; "
                  f"read it by hand. Called at {', '.join(where[:3])}")

    print("\n## Next steps\n")
    if not rows and not unresolved:
        print("- No `APIClient.shared` / `AuthService.shared` calls in these files. Pass the view models too.")
    if missing_web:
        print(f"- Missing from the web spec ({len(set(missing_web))}): {', '.join(f'`{o}`' for o in sorted(set(missing_web)))}. "
              "Run `/update-openapi` (CLAUDE.md rule 5 says which environment) before wrapping them.")
    if not_prod:
        print(f"- Not on prod ({len(set(not_prod))}): {', '.join(f'`{o}`' for o in sorted(set(not_prod)))}. "
              "The feature must stay dormant on prod (CLAUDE.md rule 5): gate it on data only dev sends.")
    if not_wrapped:
        seen = {}
        for op, tag, f in not_wrapped:
            seen.setdefault(op, (tag, f))
        lines = [f"`{op}` → `src/lib/api/services/{f}`" if f else f"`{op}` → new service file for tag `{tag}`"
                 for op, (tag, f) in sorted(seen.items())]
        print(f"- Not wrapped yet ({len(seen)}): " + "; ".join(lines))
    if rows and prod_ops is None:
        print(f"- Prod was not checked ({prod_note}), so dev-only operations and fields are unknown. "
              "Rerun without `--no-prod` before planning.")
    if rows and not (missing_web or not_prod or not_wrapped):
        print("- Every operation is in the web spec and already wrapped"
              + (", and all are on prod." if prod_ops is not None else "."))


if __name__ == "__main__":
    main(sys.argv[1:])
