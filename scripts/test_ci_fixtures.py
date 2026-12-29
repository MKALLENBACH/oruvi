"""Negative checks in the installed, disposable workspace from test_workspace."""
import json
from pathlib import Path


def verify_fixtures(root, run):
    broken = root / "docs" / "broken-link.md"
    broken.write_text("[probe](missing-target.md)", encoding="utf8")
    run(root, "python3", "scripts/check_docs.py", failure=(broken.name, "missing-target.md"))
    broken.unlink()
    print("CT-001-008 OK, broken link identified")

    package = root / "packages/config"
    invalid = package / "src/incompatible.ts"
    invalid.write_text('export const value: number = "invalid";\n', encoding="utf8")
    run(root, "pnpm", "typecheck", failure=(invalid.name, "TS2322"))
    invalid.unlink()
    print("CT-001-020 OK, incompatible.ts TS2322")

    style = root / "style-probe.mjs"
    for script, content, error in [
        ("lint", b"const unused = 1;\n", "no-unused-vars"),
        ("format:check", b"export const value=1\n", "Code style issues"),
    ]:
        style.write_bytes(content)
        run(root, "pnpm", script, failure=(style.name, error))
        if style.read_bytes() != content:
            raise RuntimeError(f"{script} rewrote its input")
        style.unlink()
        print(f"CT-001-023 OK, {script} rejected unchanged fixture")

    for suite in ("supabase", "ci"):
        unused = root / "scripts" / f"{suite}-unused.mjs"
        unused.write_text("".join(f"export const n{i} = {i};\n" for i in range(200)),
                          encoding="utf8")
        run(root, "pnpm", f"test:{suite}", failure=("Coverage for lines", "global threshold"))
        summary = root / "coverage" / suite / "coverage-summary.json"
        files = json.loads(summary.read_text(encoding="utf8"))
        lines = next(entry["lines"] for name, entry in files.items() if Path(name) == unused)
        if lines["covered"] or lines["total"] < 200:
            raise RuntimeError(f"Unimported module missing from {suite} coverage")
        unused.unlink()
        print(f"CT-001-021 OK, {suite} counted unimported module")

    # Keep the package's real Vitest settings and replace only disposable inputs.
    for folder in ("src", "test"):
        (package / folder).rename(root / f"original-{folder}")
        (package / folder).mkdir()
    (package / "src/covered.ts").write_text(
        "export const a = 1;\nexport const b = 2;\nexport const c = 3;\nexport const total = a+b+c;\n",
        encoding="utf8",
    )
    probe = package / "test/probe.test.ts"
    test = ('import { expect, test } from "vitest";\n'
            'import { total } from "../src/covered.ts";\n'
            'test("addition", () => expect(total).toBe(6));\n')
    probe.write_text(test.replace("toBe(6)", "toBe(7)"), encoding="utf8")
    run(root, "pnpm", "test:config", failure=("AssertionError", "probe.test.ts"))
    print("CT-001-021 OK, false assertion rejected")
    probe.write_text(test, encoding="utf8")
    for untested in (2, 1):
        (package / "src/unimported.ts").write_text(
            "".join(f"export const n{i} = {i};\n" for i in range(untested)), encoding="utf8"
        )
        summary = package / "coverage/coverage-summary.json"
        summary.unlink(missing_ok=True)
        run(root, "pnpm", "test:config", failure="global threshold" if untested == 2 else None)
        lines = json.loads(summary.read_text(encoding="utf8"))["total"]["lines"]
        if (lines["covered"], lines["total"]) != (4, 4 + untested):
            raise RuntimeError("Unimported lines missing from coverage")
        print(f"CT-001-021 OK, {lines['pct']}% with {untested} unimported lines")
