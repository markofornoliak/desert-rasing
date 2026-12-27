"""Optional rebake of the CC0 maps in public/ultra (Python 3 + Pillow)."""
import hashlib
import io
import json
from pathlib import Path
from subprocess import check_output

from PIL import Image

out = Path(__file__).resolve().parents[1] / "public" / "ultra"
out.mkdir(parents=True, exist_ok=True)


def fetch(url):
    return check_output(["curl", "-fsSL", "--retry", "3", url])


def asset(name):
    maps = json.loads(fetch(f"https://api.polyhaven.com/files/{name}"))

    def download(channel, ext="jpg"):
        entry = maps[channel]["2k"][ext]
        data = fetch(entry["url"])
        if hashlib.md5(data).hexdigest() != entry["md5"]:
            raise ValueError(f"Bad checksum for {name} {channel}")
        return data if ext == "hdr" else Image.open(io.BytesIO(data))

    return download


for prefix, source in (
    ("earth", "mud_cracked_dry_riverbed_002"),
    ("sand", "red_sand"),
    ("rock", "sandstone_cracks"),
    ("face", "rock_face_03"),
    ("mud", "brown_mud_02"),
):
    read = asset(source)
    read("Diffuse").save(out / f"{prefix}-color.jpg", quality=94)
    read("nor_gl").save(out / f"{prefix}-normal.jpg", quality=94, subsampling=0)
    # Nonmetals. Replace the empty B channel with the scan's height.
    ao, roughness, _ = read("arm").split()
    props = Image.merge("RGB", (ao, roughness, read("Displacement").convert("L")))
    props.save(out / f"{prefix}-surface.jpg", quality=93, subsampling=0)

(out / "sunset.hdr").write_bytes(asset("qwantani_sunset_puresky")("hdri", "hdr"))
