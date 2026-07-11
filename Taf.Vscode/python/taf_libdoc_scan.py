"""Scan Robot Framework libraries via libdoc CLI and emit JSON for TAF KeywordRegistry."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def scan_library(spec: str, project_root: Path) -> dict | None:
    try:
        target = spec
        if spec.endswith((".py", ".robot", ".resource")):
            p = Path(spec)
            if not p.is_absolute():
                p = project_root / spec
            if not p.exists():
                return None
            target = str(p)

        proc = subprocess.run(
            [sys.executable, "-m", "robot.libdoc", "--format", "JSON", target],
            capture_output=True,
            text=True,
            cwd=str(project_root),
        )
        if proc.returncode != 0:
            return {"name": spec, "keywords": [], "error": proc.stderr.strip()}
        data = json.loads(proc.stdout)
        name = data.get("name") or data.get("spec") or spec
        keywords = []
        for kw in data.get("keywords", []):
            args = kw.get("args", [])
            default_args = []
            for a in args:
                if isinstance(a, dict):
                    default_args.append(a.get("defaultValue") or a.get("name", ""))
                else:
                    default_args.append(str(a))
            keywords.append(
                {
                    "name": kw.get("name", ""),
                    "summary": (kw.get("doc", "") or "").split("\n")[0][:120],
                    "documentation": kw.get("doc", ""),
                    "defaultArgs": [a for a in default_args if a],
                }
            )
        return {"name": name, "keywords": keywords, "documentation": data.get("doc", "")}
    except Exception as ex:
        return {"name": spec, "keywords": [], "error": str(ex)}


def main() -> None:
    payload = json.loads(sys.stdin.read())
    project_root = Path(payload.get("projectRoot", "."))
    libraries: list[str] = payload.get("libraries", [])
    result = []
    for spec in libraries:
        entry = scan_library(spec, project_root)
        if entry:
            result.append(entry)
    print(json.dumps({"libraries": result}))


if __name__ == "__main__":
    main()
