import hashlib
import json
from pathlib import Path, PurePosixPath
from hmac import compare_digest


def valid_frontend_build(directory: Path) -> bool:
    """Check the exact frontend files before returning the SPA entry point."""
    try:
        files = json.loads((directory / "asset-integrity.json").read_text(encoding="utf-8"))
        if not isinstance(files, dict) or "index.html" not in files:
            return False
        if not any(name.startswith("assets/") and name.endswith(".js") for name in files):
            return False
        for name, expected in files.items():
            path = PurePosixPath(name)
            if name != "index.html" and (len(path.parts) != 2 or path.parts[0] != "assets" or "\\" in name):
                return False
            if not isinstance(expected, str):
                return False
            actual = hashlib.sha256((directory / path).read_bytes()).hexdigest()
            if not compare_digest(actual, expected):
                return False
        return True
    except (OSError, ValueError, TypeError):
        return False
