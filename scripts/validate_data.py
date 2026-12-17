#!/usr/bin/env python3
"""Validate the archive's folder-split JSON dataset and manifest."""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = ROOT / "data" / "manifest.json"
REQUIRED_FIELDS = {"id", "code", "folder", "date", "title", "summary", "body"}


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def main() -> None:
    try:
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        fail(f"cannot read manifest: {exc}")

    if not isinstance(manifest.get("total"), int) or not isinstance(manifest.get("files"), list):
        fail("manifest must include an integer total and a files list")

    records: list[dict] = []
    seen_paths: set[str] = set()
    for item in manifest["files"]:
        if not isinstance(item, dict):
            fail("manifest file entries must be objects")
        relative_path = item.get("path")
        folder = item.get("folder")
        expected_count = item.get("count")
        if not isinstance(relative_path, str) or not relative_path.startswith("events/"):
            fail(f"invalid data path: {relative_path!r}")
        if ".." in Path(relative_path).parts or relative_path in seen_paths:
            fail(f"unsafe or repeated data path: {relative_path}")
        seen_paths.add(relative_path)
        if not isinstance(folder, str) or not isinstance(expected_count, int):
            fail(f"invalid folder/count metadata for {relative_path}")
        path = ROOT / "data" / relative_path
        try:
            entries = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            fail(f"cannot read {relative_path}: {exc}")
        if not isinstance(entries, list) or len(entries) != expected_count:
            fail(f"{relative_path}: expected {expected_count} records")
        for index, entry in enumerate(entries, start=1):
            if not isinstance(entry, dict):
                fail(f"{relative_path} record {index} is not an object")
            missing = REQUIRED_FIELDS - entry.keys()
            if missing:
                fail(f"{relative_path} record {index} is missing {', '.join(sorted(missing))}")
            if entry["folder"] != folder:
                fail(f"{entry['id']}: folder does not match manifest group {folder}")
            sources = entry.get("sources", [])
            if not isinstance(sources, list):
                fail(f"{entry['id']}: sources must be a list when present")
            for source in sources:
                if not isinstance(source, dict):
                    fail(f"{entry['id']}: source entry must be an object")
                url = source.get("url", "")
                parsed = urlparse(url) if isinstance(url, str) else None
                if not parsed or parsed.scheme not in {"http", "https"} or not parsed.netloc:
                    fail(f"{entry['id']}: source URL must be HTTP(S): {url!r}")
        records.extend(entries)

    if len(records) != manifest["total"]:
        fail(f"manifest total is {manifest['total']}, loaded {len(records)} records")

    ids = Counter(entry["id"] for entry in records)
    duplicate_ids = [key for key, count in ids.items() if count > 1]
    if duplicate_ids:
        fail(f"duplicate record IDs: {', '.join(duplicate_ids[:10])}")

    duplicate_codes = sum(count - 1 for count in Counter(entry["code"] for entry in records).values() if count > 1)
    duplicate_titles = sum(count - 1 for count in Counter(entry["title"] for entry in records).values() if count > 1)
    missing_sources = sum(not entry.get("sources") for entry in records)
    print(f"OK: {len(records):,} records across {len(manifest['files'])} data groups; all IDs are unique and source URLs are HTTP(S).")
    if duplicate_codes or duplicate_titles or missing_sources:
        print(f"Review note: {duplicate_codes} repeated display codes, {duplicate_titles} repeated titles, {missing_sources} entries without structured sources; retained as supplied.")


if __name__ == "__main__":
    main()
