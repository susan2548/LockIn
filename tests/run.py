"""Run the non-device checks against a disposable offline build, without touching outputs/."""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run_all(temp):
    def run(*args):
        print(">", *args, flush=True)
        subprocess.run(args, cwd=temp, check=True)

    for folder in ("app/src", "preview", "tests"):
        shutil.copytree(ROOT / folder, temp / folder, ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copy2(ROOT / "build_preview.py", temp)
    run("javac", "-encoding", "UTF-8", "-d", "classes",
        "app/src/main/java/th/studypace/app/GateTiming.java", "tests/GateTimingTest.java")
    run("java", "-cp", "classes", "th.studypace.app.GateTimingTest")
    run("node", "--test", "tests/shadow-engine.test.cjs")
    run(sys.executable, "build_preview.py")
    suites = [f for f in sorted((temp / "tests").glob("*.cjs")) if f.name != "shadow-engine.test.cjs"]
    failed = []
    for test in suites:
        args = ["outputs/LockIn-Preview.html"] if test.name == "collection-ui.cjs" else []
        try:
            run("node", "tests/" + test.name, *args)
        except subprocess.CalledProcessError:
            failed.append(test.name)
    if failed:
        sys.exit("Failed browser suites: " + ", ".join(failed))
    print(f"PASS GateTiming, Shadow engine and all {len(suites)} browser suites")


if __name__ == "__main__":
    work = ROOT / "work"
    work.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work, prefix="verify-") as directory:
        run_all(Path(directory))
