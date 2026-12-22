"""Folk with Folks site editor: a local server for the visual editor.

Run from anywhere:   python tools/site-editor/server.py          (opens the editor in your browser)
                     python tools/site-editor/server.py --no-browser --port 8010

What it does, only for this PC (it listens on 127.0.0.1, nothing outside can reach it):
  - serves site/ so the editor can show the real pages
  - saves edited pages back into site/, keeping every saved version in tools/site-editor/versions/
  - lists your drive's pictures and videos for the editor's Library, and copies chosen ones into site/assets/library/
  - "Go live": git add site/, commit, pull --rebase, push to main. GitHub Pages then deploys in about a minute.
Standard library only. Needs git (and gh, optionally, for the deploy status light).
"""
import argparse
import datetime as dt
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent                 # 06_WEB/folkswithfolks
SITE = REPO / "site"
PROJECT = REPO.parent.parent              # E:/Folk with Folks
VERSIONS = HERE / "versions"
LIB_ROOTS = [
    ("Website assets", "06_WEB/folkswithfolks/site/assets"),
    ("Kit renders (Blender)", "02_PRODUCTS/Katha_01_Kit-of-Wit/05_Production/2026-11-18_Blender/renders"),
    ("Kit photos & turnarounds", "02_PRODUCTS/Katha_01_Kit-of-Wit/03_Assets"),
    ("Kit exports", "02_PRODUCTS/Katha_01_Kit-of-Wit/04_Exports"),
    ("Kit drawings (v3)", "02_PRODUCTS/Katha_01_Kit-of-Wit/05_Production/2026-11-16_Kits_design-v3/kits"),
    ("Kit marketing", "02_PRODUCTS/Katha_01_Kit-of-Wit/06_Marketing"),
    ("Brand assets", "01_BRAND"),
    ("3D models", "04_LIBRARY/3D-Models"),
    ("Build footage", "04_LIBRARY/Puppet-Making-Process-Footage"),
]
MEDIA = re.compile(r"\.(jpe?g|png|webp|gif|svg|avif|mp4|webm|mov)$", re.I)
PAGE_NAME = re.compile(r"^[A-Za-z0-9_\-]+(/[A-Za-z0-9_\-]+)*\.html$")
LIB_CAP = 2000
GIT_LOCK = threading.Lock()


def git(*args, timeout=120):
    r = subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)
    return r.returncode, (r.stdout + r.stderr).rstrip()   # rstrip only: `git status --porcelain` lines start with a meaningful space


def inside(child: Path, parent: Path) -> bool:
    try:
        child.resolve().relative_to(parent.resolve())
        return True
    except ValueError:
        return False


def safe_page(p: str) -> Path:
    p = (p or "").strip().lstrip("/")
    if not PAGE_NAME.match(p) or ".." in p:
        raise ValueError("Page names are letters, numbers, - and _, ending in .html")
    path = SITE / p
    if not inside(path, SITE):
        raise ValueError("That page is outside the site folder")
    return path


def safe_lib(rel: str) -> Path:
    path = (PROJECT / unquote(rel)).resolve()
    if not inside(path, PROJECT) or not any(inside(path, PROJECT / r) for _, r in LIB_ROOTS) or not path.is_file():
        raise ValueError("Not a library file")
    return path


def vdir(page: str) -> Path:
    return VERSIONS / page.replace("/", "__")


def read_index(page: str) -> list:
    f = vdir(page) / "index.json"
    return json.loads(f.read_text("utf-8")) if f.exists() else []


def snapshot(page: str, html: str, label: str) -> dict:
    d = vdir(page)
    d.mkdir(parents=True, exist_ok=True)
    vid = dt.datetime.now().strftime("%Y%m%d-%H%M%S-%f")[:-3]
    (d / f"{vid}.html").write_text(html, "utf-8", newline="")
    idx = read_index(page)
    entry = {"id": vid, "time": dt.datetime.now().isoformat(timespec="seconds"), "label": label or "Saved", "published": None}
    idx.append(entry)
    (d / "index.json").write_text(json.dumps(idx, indent=1), "utf-8")
    return entry


def place_in_library(name: str, size: int, write) -> str:
    """Copy into site/assets/library/. An identical-size file of the same name is reused; a different one gets -2, -3…"""
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-") or "file"
    stem, ext = os.path.splitext(name)
    lib = SITE / "assets" / "library"
    lib.mkdir(parents=True, exist_ok=True)
    cand, i = lib / name, 1
    while cand.exists() and cand.stat().st_size != size:
        i += 1
        cand = lib / f"{stem}-{i}{ext}"
    if not cand.exists():
        write(cand)
    return cand.relative_to(SITE).as_posix()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(SITE), **kw)

    # ---------------------------------------------------------------- plumbing
    def log_message(self, fmt, *args):
        if "/__api/" in (args[0] if args else ""):
            sys.stderr.write("%s\n" % (fmt % args))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def host_ok(self):
        # blocks DNS-rebinding: only answer requests addressed to this machine by name
        host = (self.headers.get("Host") or "").split(":")[0]
        return host in ("localhost", "127.0.0.1")

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body_bytes(self, limit):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise ValueError("Too large")
        return self.rfile.read(n)

    # ---------------------------------------------------------------- GET
    def do_GET(self):
        if not self.host_ok():
            return self.send_error(403)
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path in ("/__editor", "/__editor/", "/__editor/editor-tools.js"):
                is_js = u.path.endswith(".js")
                body = (HERE / ("editor-tools.js" if is_js else "editor.html")).read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "text/javascript; charset=utf-8" if is_js else "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                return self.wfile.write(body)
            if u.path.startswith("/__lib/"):
                path = safe_lib(u.path[len("/__lib/"):])
                self.send_response(200)
                self.send_header("Content-Type", mimetypes.guess_type(path.name)[0] or "application/octet-stream")
                self.send_header("Content-Length", str(path.stat().st_size))
                self.end_headers()
                with open(path, "rb") as f:
                    shutil.copyfileobj(f, self.wfile)
                return
            if u.path == "/__api/pages":
                pages = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*.html") if "library" not in p.parts)
                return self.send_json({"pages": pages})
            if u.path == "/__api/roots":
                return self.send_json({"roots": [label for label, _ in LIB_ROOTS]})
            if u.path == "/__api/library":
                label, rel = LIB_ROOTS[int(q.get("root", 0))]
                base = PROJECT / rel
                out = []
                for dirpath, dirnames, files in os.walk(base):
                    dirnames[:] = [d for d in dirnames if not d.startswith((".", "_"))]
                    for fn in files:
                        if MEDIA.search(fn):
                            p = Path(dirpath) / fn
                            st = p.stat()
                            out.append({"rel": p.relative_to(PROJECT).as_posix(), "name": fn, "mtime": st.st_mtime, "size": st.st_size})
                            if len(out) >= LIB_CAP:
                                break
                    if len(out) >= LIB_CAP:
                        break
                out.sort(key=lambda x: -x["mtime"])
                return self.send_json({"files": out, "capped": len(out) >= LIB_CAP})
            if u.path == "/__api/versions":
                page = q.get("page", "")
                safe_page(page)
                return self.send_json({"versions": list(reversed(read_index(page)))})
            if u.path == "/__api/version":
                page, vid = q.get("page", ""), q.get("id", "")
                safe_page(page)
                if not re.fullmatch(r"[0-9\-]+", vid):
                    raise ValueError("Bad version id")
                return self.send_json({"html": (vdir(page) / f"{vid}.html").read_text("utf-8")})
            if u.path == "/__api/history":
                page = q.get("page", "")
                safe_page(page)
                code, out = git("log", "-30", "--format=%h|%cI|%s", "--", f"site/{page}")
                rows = [dict(zip(("sha", "time", "message"), line.split("|", 2))) for line in out.splitlines() if line.count("|") >= 2] if code == 0 else []
                return self.send_json({"history": rows})
            if u.path == "/__api/history-file":
                page, sha = q.get("page", ""), q.get("sha", "")
                safe_page(page)
                if not re.fullmatch(r"[0-9a-f]{4,40}", sha):
                    raise ValueError("Bad commit id")
                code, out = git("show", f"{sha}:site/{page}")
                if code:
                    raise ValueError("That version isn't in git")
                return self.send_json({"html": out})
            if u.path == "/__api/status":
                code, branch = git("rev-parse", "--abbrev-ref", "HEAD")
                _, porcelain = git("status", "--porcelain", "--", "site")
                files = [line[3:] for line in porcelain.splitlines() if line.strip()]
                return self.send_json({"branch": branch, "files": files})
            if u.path == "/__api/deploy":
                try:
                    r = subprocess.run(["gh", "run", "list", "--workflow", "pages.yml", "--limit", "1", "--json", "status,conclusion,headSha,url,createdAt"],
                                       cwd=REPO, capture_output=True, text=True, timeout=30)
                    runs = json.loads(r.stdout or "[]")
                    return self.send_json({"run": runs[0] if runs else None})
                except (OSError, ValueError, subprocess.TimeoutExpired):
                    return self.send_json({"run": None})
        except (ValueError, IndexError, OSError) as e:
            return self.send_json({"error": str(e)}, 400)
        return super().do_GET()

    # ---------------------------------------------------------------- POST
    def do_POST(self):
        # The custom header can't be sent cross-site without a CORS preflight, which this server never approves.
        if not self.host_ok() or self.headers.get("X-FWF-Editor") != "1":
            return self.send_error(403)
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path == "/__api/upload":
                name = q.get("name", "")
                if not MEDIA.search(name):
                    raise ValueError("Only pictures and videos")
                data = self.body_bytes(400 * 1024 * 1024)
                site_path = place_in_library(name, len(data), lambda p: p.write_bytes(data))
                return self.send_json({"path": site_path, "size": len(data)})

            data = json.loads(self.body_bytes(20 * 1024 * 1024) or b"{}")
            if u.path == "/__api/save":
                path = safe_page(data.get("page"))
                html = data.get("html") or ""
                if "<html" not in html.lower() or "</body>" not in html.lower():
                    raise ValueError("That doesn't look like a whole page, so it wasn't saved")
                page = path.relative_to(SITE).as_posix()
                if not read_index(page) and path.exists():
                    snapshot(page, path.read_text("utf-8"), "Before the editor")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(html, "utf-8", newline="")
                return self.send_json({"ok": True, "version": snapshot(page, html, data.get("label") or "Saved")})
            if u.path == "/__api/import":
                src = safe_lib(data.get("rel", ""))
                if inside(src, SITE):
                    return self.send_json({"path": src.relative_to(SITE).as_posix(), "size": src.stat().st_size})
                site_path = place_in_library(src.name, src.stat().st_size, lambda p: shutil.copy2(src, p))
                return self.send_json({"path": site_path, "size": src.stat().st_size})
            if u.path == "/__api/save-asset":
                rel = (data.get("path") or "").strip().lstrip("/")
                path = SITE / rel
                if not rel.lower().endswith(".svg") or ".." in rel or not inside(path, SITE / "assets"):
                    raise ValueError("Drawings are saved as .svg files inside site/assets/")
                text = data.get("text") or ""
                if "<svg" not in text[:2000].lower():
                    raise ValueError("That isn't an SVG drawing, so it wasn't saved")
                if not read_index(rel) and path.exists():
                    snapshot(rel, path.read_text("utf-8"), "Before the editor")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, "utf-8", newline="")
                return self.send_json({"ok": True, "version": snapshot(rel, text, "Saved")})
            if u.path == "/__api/video":
                return self.send_json(make_video(data))
            if u.path == "/__api/publish":
                return self.send_json(publish((data.get("message") or "").strip()))
        except (ValueError, OSError, json.JSONDecodeError) as e:
            return self.send_json({"error": str(e)}, 400)
        return self.send_error(404)


def find_ffmpeg():
    found = shutil.which("ffmpeg")
    if found:
        return found
    # winget installs it here without always putting it on PATH for other programs
    base = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Packages"
    hits = sorted(base.glob("Gyan.FFmpeg*/**/bin/ffmpeg.exe")) if base.exists() else []
    return str(hits[-1]) if hits else None


ASPECTS = {"9:16": 9 / 16, "4:5": 4 / 5, "1:1": 1.0, "16:9": 16 / 9}


def video_args(d: dict, src: Path, out: Path, ff: str) -> list:
    """The ffmpeg command for one edit. Every number is checked, so nothing from the page reaches ffmpeg unparsed."""
    start, end = float(d.get("start") or 0), float(d.get("end") or 0)
    speed, crf = float(d.get("speed") or 1), int(d.get("crf") or 23)
    width, height = int(d.get("width") or 0), int(d.get("height") or 0)
    aspect = d.get("aspect")
    if not (0 <= start < end) or end - start > 3600:
        raise ValueError("Start and end don't make a clip")
    if not (0.25 <= speed <= 4) or not (14 <= crf <= 40) or not (0 <= width <= 4096) or not (0 <= height <= 4096):
        raise ValueError("A setting is out of range")
    if aspect is not None and aspect not in ASPECTS:
        raise ValueError("Unknown shape")
    vf = []
    if aspect:
        a = ASPECTS[aspect]
        vf.append(f"crop='min(iw,ih*{a:.6f})':'min(ih,iw/{a:.6f})'")   # centre crop to the shape
    if width and height:
        vf.append(f"scale={width}:{height}")
    elif width:
        vf.append(f"scale={width}:-2")
    if speed != 1:
        vf.append(f"setpts=PTS/{speed}")
    vf.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")   # H.264 needs even sizes
    args = [ff, "-v", "error", "-y", "-ss", f"{start:.3f}", "-i", str(src), "-t", f"{end - start:.3f}", "-vf", ",".join(vf)]
    if d.get("mute"):
        args += ["-an"]
    else:
        if speed != 1:
            args += ["-af", f"atempo={speed}"]
        args += ["-c:a", "aac", "-b:a", "128k"]
    return args + ["-c:v", "libx264", "-crf", str(crf), "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)]


def make_video(d: dict) -> dict:
    ff = find_ffmpeg()
    if not ff:
        raise ValueError("ffmpeg isn't installed on this PC, so videos can't be edited here")
    rel = (d.get("src") or "").strip().lstrip("/")
    src = SITE / rel
    if ".." in rel or not inside(src, SITE) or not src.is_file():
        raise ValueError("That video isn't inside the site folder")
    stem = re.sub(r"[^A-Za-z0-9._-]+", "-", src.stem)
    lib = SITE / "assets" / "library"
    lib.mkdir(parents=True, exist_ok=True)
    tmp = lib / f".{stem}-working.mp4"
    try:
        r = subprocess.run(video_args(d, src, tmp, ff), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=1800)
        if r.returncode or not tmp.exists():
            raise ValueError("ffmpeg couldn't make the video:\n" + (r.stderr or "")[-600:])
        size = tmp.stat().st_size
        path = place_in_library(f"{stem}-edit.mp4", size, lambda p: shutil.move(str(tmp), p))
        return {"path": path, "size": size}
    finally:
        if tmp.exists():
            tmp.unlink()


def publish(message: str) -> dict:
    with GIT_LOCK:
        code, branch = git("rev-parse", "--abbrev-ref", "HEAD")
        if branch != "main":
            return {"ok": False, "error": f"The repo is on branch '{branch}', not main. Switch to main before going live."}
        git("add", "-A", "--", "site")
        code, staged = git("diff", "--cached", "--name-only")
        if staged.strip():
            code, out = git("commit", "-m", message or f"Site edits {dt.date.today().isoformat()}")
            if code:
                return {"ok": False, "error": "Commit failed:\n" + out}
        code, out = git("pull", "--rebase", "--autostash", "origin", "main")
        if code:
            git("rebase", "--abort")
            return {"ok": False, "error": "GitHub has changes that clash with yours. Nothing was pushed.\n" + out}
        code, ahead = git("rev-list", "--count", "origin/main..HEAD")
        if code == 0 and ahead.strip() == "0":
            return {"ok": True, "nothing": True}
        code, out = git("push", "origin", "main", timeout=180)
        if code:
            return {"ok": False, "error": "Push failed:\n" + out}
        _, sha = git("rev-parse", "--short", "HEAD")
        mark_published(sha)
        return {"ok": True, "sha": sha, "files": staged.split()}


def mark_published(sha: str):
    """Tag each page's newest saved version as live, if it matches what's on disk now."""
    if not VERSIONS.exists():
        return
    for d in VERSIONS.iterdir():
        idx_file = d / "index.json"
        if not idx_file.exists():
            continue
        idx = json.loads(idx_file.read_text("utf-8"))
        page = SITE / d.name.replace("__", "/")
        if idx and page.exists() and (d / f"{idx[-1]['id']}.html").read_text("utf-8") == page.read_text("utf-8"):
            idx[-1]["published"] = sha
            idx_file.write_text(json.dumps(idx, indent=1), "utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8010)
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    assert SITE.is_dir() and (SITE / "index.html").exists(), f"site folder not found at {SITE}"
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    url = f"http://localhost:{a.port}/__editor/"
    print(f"Folk with Folks site editor: {url}  (Ctrl+C to stop)")
    if not a.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
