"""Generate data/songs.json, path images and cover art from local Stage Tour charts.

Usage:  py tools/build.py [--src DIR] [--chopt EXE] [--jobs N]

Only JSON, WebP/PNG images and cover art are written into the repo. Chart files
(notes.mid, chart.bin, audio) never leave --src; check_no_charts() enforces that.
"""
import argparse, configparser, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = r"C:\Users\Pangoro\Documents\choptsrccccc\build_st\_StageTour"
DEFAULT_CHOPT = r"C:\Users\Pangoro\Documents\choptsrccccc\build_st\chopt.exe"
DLL_DIR = r"C:\msys64\ucrt64\bin"

INSTRUMENTS = {"guitar": "diff_guitar", "bass": "diff_bass", "4lpad": "diff_four_lane_pad", "5lpad": "diff_five_lane_pad"}
DIFFS = ["expert", "hard", "medium", "easy"]
FORBIDDEN = {".mid", ".midi", ".chart", ".bin", ".ogg", ".mogg", ".fsb", ".stsg", ".opus", ".mp3", ".wav"}

ACT_RE = re.compile(
    r"^(?P<label>[^:]+):\s+(?P<cue>.+?)(?:\s+\[beat=(?P<beat>[-0-9.]+),\s*"
    r"ms=(?P<ms>-?\d+),\s*note_ms=(?P<note_ms>-?\d+),\s*nn=(?P<nn>true|false),\s*"
    r"end_ms=(?P<end_ms>-?\d+),\s*end_note_ms=(?P<end_note_ms>-?\d+),\s*"
    r"can_connect=(?P<can_connect>true|false),\s*margin_ms=(?P<margin_ms>-?\d+)\])?$"
)


def parse_output(text):
    out = {"path": None, "noSp": None, "total": None, "acts": []}
    for line in text.splitlines():
        line = line.strip()
        if line.startswith("Path: "):
            out["path"] = line[6:]
        elif line.startswith("No SP score: "):
            out["noSp"] = int(line.split(": ")[1])
        elif line.startswith("Total score: "):
            out["total"] = int(line.split(": ")[1])
        elif out["total"] is not None and (m := ACT_RE.match(line)):
            a = {"label": m["label"], "cue": m["cue"]}
            if m["ms"] is not None:
                a |= {"ms": int(m["ms"]), "endMs": int(m["end_ms"]), "nn": m["nn"] == "true"}
            out["acts"].append(a)
    if out["path"] is None or out["total"] is None or out["noSp"] is None:
        raise ValueError("unexpected chopt output:\n" + text)
    return out


def read_ini(folder):
    cp = configparser.ConfigParser(interpolation=None, strict=False)
    cp.read(folder / "song.ini", encoding="utf-8-sig")
    return cp["song"] if cp.has_section("song") else {}


def to_int(v, default=-1):
    try:
        return int(str(v).strip())
    except (TypeError, ValueError):
        return default


def save_image(png, dest_noext):
    """Lossless WebP (~3x smaller than PNG); PNG if WebP can't hold the height."""
    im = Image.open(png)
    try:
        im.save(dest_noext.with_suffix(".webp"), lossless=True, method=4)
        return dest_noext.with_suffix(".webp")
    except Exception:
        shutil.copyfile(png, dest_noext.with_suffix(".png"))
        return dest_noext.with_suffix(".png")


def run_chart(args, tmp, song_id, inst, diff):
    folder = Path(args.src) / song_id
    png = Path(tmp) / f"{song_id}_{inst}_{diff}.png"
    r = subprocess.run(
        [args.chopt, "-f", str(folder / "notes.mid"), "--engine", "st", "-i", inst, "-d", diff,
         "--sqz", str(args.sqz), "-o", str(png)],
        capture_output=True, text=True, env=args.env,
    )
    if r.returncode != 0:
        return None  # instrument/difficulty not in this chart
    res = parse_output(r.stdout)
    dest = ROOT / "paths" / song_id
    dest.mkdir(parents=True, exist_ok=True)
    img = save_image(png, dest / f"{inst}_{diff}")
    png.unlink()
    return {
        "path": res["path"], "noSp": res["noSp"], "total": res["total"], "acts": res["acts"],
        "img": img.relative_to(ROOT).as_posix(),
    }


def check_no_charts():
    bad = [p for p in ROOT.rglob("*") if p.suffix.lower() in FORBIDDEN and ".git" not in p.parts]
    if bad:
        sys.exit("Refusing to continue, chart/audio files found in repo:\n" + "\n".join(map(str, bad)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=DEFAULT_SRC)
    ap.add_argument("--chopt", default=DEFAULT_CHOPT)
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--sqz", type=int, default=20, help="squeeze %% (0-100)")
    args = ap.parse_args()
    args.env = dict(os.environ, PATH=DLL_DIR + os.pathsep + os.environ.get("PATH", ""))

    songs = sorted(
        d.name for d in Path(args.src).iterdir()
        if (d / "notes.mid").is_file() and not d.name.lower().startswith("tut") and d.name != "calibration_track"
    )
    print(f"{len(songs)} songs")

    shutil.rmtree(ROOT / "paths", ignore_errors=True)
    (ROOT / "assets" / "covers").mkdir(parents=True, exist_ok=True)
    catalog = []
    jobs = []
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(args.jobs) as pool:
        for sid in songs:
            folder = Path(args.src) / sid
            ini = read_ini(folder)
            cover = None
            if (folder / "album.png").is_file():
                im = Image.open(folder / "album.png").convert("RGB")
                im.thumbnail((256, 256))
                im.save(ROOT / "assets" / "covers" / f"{sid}.webp", quality=82)
                cover = f"assets/covers/{sid}.webp"
            song = {
                "id": sid, "name": ini.get("name", sid), "artist": ini.get("artist", ""),
                "album": ini.get("album", ""), "year": ini.get("year", ""), "genre": ini.get("genre", ""),
                "charter": ini.get("charter", ""), "length": to_int(ini.get("song_length"), 0),
                "cover": cover, "parts": {},
            }
            catalog.append(song)
            for inst, key in INSTRUMENTS.items():
                for diff in DIFFS:
                    jobs.append((song, inst, to_int(ini.get(key)), diff,
                                 pool.submit(run_chart, args, tmp, sid, inst, diff)))
        for song, inst, tier, diff, fut in jobs:
            res = fut.result()
            if res:
                part = song["parts"].setdefault(inst, {"tier": tier, "diffs": {}})
                part["diffs"][diff] = res
    catalog = [s for s in catalog if s["parts"]]

    (ROOT / "data").mkdir(exist_ok=True)
    with open(ROOT / "data" / "songs.json", "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, separators=(",", ":"))
    n = sum(len(p["diffs"]) for s in catalog for p in s["parts"].values())
    print(f"wrote {len(catalog)} songs, {n} paths")
    check_no_charts()


if __name__ == "__main__":
    main()
