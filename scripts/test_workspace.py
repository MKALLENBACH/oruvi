"""Exercise workspace setup in a disposable snapshot of Git-tracked paths."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from test_ci_fixtures import verify_fixtures

ROOT = Path(__file__).resolve().parents[1]


def run(path, *args, failure=None, **env):
    proc = subprocess.run(
        args, cwd=path, text=True, capture_output=True,
        env={**os.environ, "TURBO_TELEMETRY_DISABLED": "1", **env},
    )
    output = proc.stdout + proc.stderr
    if failure is None:
        ok = proc.returncode == 0
    else:
        reasons = (failure,) if isinstance(failure, str) else failure
        ok = proc.returncode != 0 and all(reason in output for reason in reasons)
    if not ok:
        raise RuntimeError(f"{args} ({proc.returncode})\n{output}")
    return proc.stdout


def verify(path):
    for name in run(ROOT, "git", "ls-files", "-z").split("\0"):
        if name:
            target = path / name
            target.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / name, target)
    run(path, "git", "init", "-q")
    run(path, "git", "add", ".")
    run(path, "git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
        "-c", "commit.gpgsign=false", "commit", "-qm", "Workspace snapshot")
    install = ("pnpm", "install", "--frozen-lockfile")
    run(path, *install)
    run(path, "pnpm", "list", "-r", "--depth", "-1")
    run(path, "git", "diff", "--exit-code")
    print("CT-001-001 OK")
    run(path, "python3", "scripts/check_docs.py")
    if run(path, "git", "status", "--porcelain", "--untracked-files=all", "--", "docs", "README.md", "AGENTS.md").strip():
        raise RuntimeError("Documentation changed")
    print("CT-001-011 OK")

    manifest = path / "package.json"
    lock = path / "pnpm-lock.yaml"
    original, frozen = manifest.read_bytes(), lock.read_bytes()
    package = json.loads(original)
    package["devDependencies"]["workspace-test-missing"] = "1.0.0"
    manifest.write_text(json.dumps(package))
    run(path, *install, failure="ERR_PNPM_OUTDATED_LOCKFILE")
    if lock.read_bytes() != frozen:
        raise RuntimeError("Lockfile rewritten")
    manifest.write_bytes(original)
    print("CT-001-002 / CT-001-022 OK, outdated lockfile rejected and unchanged")

    node22 = Path(os.environ["NODE22_BIN"]).resolve()
    if not run(path, str(node22), "--version").startswith("v22."):
        raise ValueError("NODE22_BIN must point to Node 22")
    run(path, *install, PATH=str(node22.parent) + os.pathsep + os.environ["PATH"],
        failure="ERR_PNPM_UNSUPPORTED_ENGINE")
    print("CT-001-009 OK")

    fixture = path / "packages" / "probe"
    fixture.mkdir(parents=True)
    name = "@oruvi/probe"
    (fixture / "package.json").write_text(json.dumps({
        "name": name, "private": True, "scripts": {"build": "echo probe"}
    }))
    run(path, "pnpm", "install", "--offline", "--no-frozen-lockfile")
    packages = json.loads(run(path, "pnpm", "list", "-r", "--depth", "-1", "--json"))
    plan = json.loads(run(path, "pnpm", "exec", "turbo", "run", "build", "--dry=json"))
    if sum(p.get("name") == name for p in packages) != 1 or plan["packages"].count(name) != 1:
        raise RuntimeError("Unexpected workspace discovery")
    print("CT-001-010 OK")
    verify_fixtures(path, run)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        verify(Path(tmp))
