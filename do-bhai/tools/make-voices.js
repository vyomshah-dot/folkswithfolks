// Records missing lines into audio/voice through Besura (https://besura.capllio.com, Kokoro voices, Apache 2.0).
// 1) python3 tools/voice-lines.py > jobs.json   2) node tools/make-voices.js jobs.json   3) python3 tools/pack-audio.py
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../audio/voice/'), jobs = JSON.parse(fs.readFileSync(process.argv[2])).filter(j => !fs.existsSync(OUT + j.id + '.wav') && !fs.existsSync(OUT + j.id + '.flac'));
(async () => {
  const c = await chromium.launchPersistentContext(path.join(require('os').tmpdir(), 'besura'), { acceptDownloads: true }), p = await c.newPage();
  for (const j of jobs) {
    await p.goto(`https://besura.capllio.com/studio?voice=${j.voice}&text=${encodeURIComponent(j.text)}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => (document.querySelector('textarea') || {}).value); await p.waitForTimeout(400);
    await p.$eval('input[type=range]', (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); }, String(j.speed));
    await p.click('text=Generate speech');
    await p.waitForFunction(() => { const b = [...document.querySelectorAll('button')], d = b.find(x => /Download/.test(x.innerText + x.ariaLabel)), g = b.find(x => /Generate speech/.test(x.innerText)); return d && !d.disabled && g && !g.disabled; }, null, { timeout: 200000 });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Download"),button[aria-label*="Download"]')]);
    await d.saveAs(OUT + j.id + '.wav'); console.log(j.id);
  }
  await c.close();
})();
