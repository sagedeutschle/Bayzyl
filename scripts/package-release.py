#!/usr/bin/env python3
"""Package three already-built Bayzyl editions for the same Minecraft release."""
import argparse
import hashlib
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]


def pack(destination, edition, jar):
    with ZipFile(destination, "w") as archive:
        files = [("INSTALL.md", ROOT / "docs/install" / f"{edition}.md"),
                 ("BUILDER-GUIDE.md", ROOT / "docs/builder-guide.md"),
                 ("LICENSE", ROOT / "LICENSE"), (jar.name, jar)]
        if edition != "Fabric":
            files.append(("COMMANDS.md", ROOT / "docs/plugin-commands.md"))
        for name, path in files:
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    version = re.search(r"^version = '([^']+)'$", (ROOT / "build.gradle").read_text(), re.M)[1]
    editions = {
        "Paper": ROOT / "build/libs" / f"bayzyl-{version}.jar",
        "Bukkit": ROOT / "platforms/bukkit/build/libs" / f"bayzyl-bukkit-{version}.jar",
        "Fabric": ROOT / "platforms/fabric/build/libs" / f"bayzyl-fabric-mc26.3-{version}.jar",
    }
    for edition, jar in editions.items():
        if not jar.is_file():
            parser.error(f"Build {edition} first. Missing {jar}")
    output.mkdir(parents=True, exist_ok=True)
    checksums = []
    for edition, jar in editions.items():
        archive = output / f"Bayzyl-{version}-MC26.3-{edition}.zip"
        pack(archive, edition, jar)
        checksums.append(f"{hashlib.sha256(archive.read_bytes()).hexdigest()}  {archive.name}")
    (output / "SHA256SUMS.txt").write_text("\n".join(checksums) + "\n")


if __name__ == "__main__":
    main()
