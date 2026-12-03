"""Package the offline tool from checked-in public artifacts (Python stdlib only)."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "downloads/IB-PortMap-Portable.html": "IB-PortMap-Portable.html",
    "examples/iblinkinfo.txt": "sample-iblinkinfo.txt",
    "downloads/all-ports.csv": "all-ports.csv",
    "downloads/devices.csv": "devices.csv",
    "downloads/inventory-template.csv": "inventory-template.csv",
    "downloads/review.md": "review.md",
    "docs/offline-guide.txt": "사용설명서.txt",
}


def package():
    destination = ROOT / "downloads/IB-PortMap-Portable.zip"
    # Stable metadata makes unchanged source files produce the same archive.
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as archive:
        for source, target in FILES.items():
            entry = ZipInfo("IB-PortMap-Portable/" + target, (2020, 1, 1, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, (ROOT / source).read_bytes())
    print(destination.name, destination.stat().st_size, "bytes")


if __name__ == "__main__":
    package()
