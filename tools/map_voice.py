"""Story map narration. Reads site/map-data.js, writes site/audio/map/<id>.mp3 (free Microsoft neural voice via edge-tts).

Run: /e/AI/video-stack/tools-venv/Scripts/python.exe -I tools/map_voice.py
Only topics whose words changed are recorded again. To use a human recording, save it over the mp3 and delete that
topic's line from tools/map_voice.json: a file with no line there is never overwritten.
"""
import asyncio, hashlib, json, pathlib, re, ssl
import certifi
# This PC has a corrupt root certificate in the Windows store; fall back to certifi (still verified).
_orig = ssl.SSLContext._load_windows_store_certs
def _safe(self, name, purpose):
    try: _orig(self, name, purpose)
    except OSError: self.load_verify_locations(certifi.where())
ssl.SSLContext._load_windows_store_certs = _safe
import edge_tts

VOICE, RATE = "en-IN-NeerjaExpressiveNeural", "-10%"
SAY = {"NITI": "Neeti", "Rani ki Vav": "Raani kee Vaav"}  # spelled for the ear only

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "audio" / "map"
LOG = ROOT / "tools" / "map_voice.json"
src = (ROOT / "site" / "map-data.js").read_text(encoding="utf-8")
topics = json.loads(src.split("window.MAP = ", 1)[1].rstrip().rstrip(";"))["topics"]

async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    done = json.loads(LOG.read_text()) if LOG.exists() else {}
    gate = asyncio.Semaphore(4)
    async def one(t):
        words = f'{t["title"]}. {t["text"]}'
        for a, b in SAY.items(): words = re.sub(rf"\b{re.escape(a)}\b", b, words)
        key, f = hashlib.sha1(f"{VOICE}{RATE}{words}".encode()).hexdigest()[:12], OUT / f'{t["id"]}.mp3'
        if f.exists() and done.get(t["id"], key) == key: return
        async with gate:
            for n in range(4):
                try:
                    await edge_tts.Communicate(words, VOICE, rate=RATE).save(str(f) + ".part"); break
                except Exception:
                    if n == 3: raise
                    await asyncio.sleep(3 * (n + 1))
        pathlib.Path(str(f) + ".part").replace(f); done[t["id"]] = key; print("recorded", t["id"], flush=True)
    try: await asyncio.gather(*map(one, topics))
    finally: LOG.write_text(json.dumps(done, indent=0, sort_keys=True))
    missing = [t["id"] for t in topics if not (OUT / f'{t["id"]}.mp3').exists()]
    assert not missing, missing
    print("all", len(topics), "topics have a voice")
asyncio.run(main())
