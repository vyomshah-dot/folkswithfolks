// The printed-cloth background on every page. Block-print motifs shy away from the cursor and take colour,
// and a click stamps a print. The mouse pointer is a marigold. It sleeps when nothing moves.
(() => {
  const root = document.documentElement, css = getComputedStyle(root), col = n => css.getPropertyValue("--" + n).trim();
  const INK = col("ink"), DYE = ["terracotta", "marigold", "indigo", "neem", "maroon"].map(col);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const petals = (n, r, l, w) => Array.from({length: n}, (_, i) => { const a = i / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return `M${c * r} ${s * r}Q${c * (r + l / 2) - s * w} ${s * (r + l / 2) + c * w} ${c * (r + l)} ${s * (r + l)}Q${c * (r + l / 2) + s * w} ${s * (r + l / 2) - c * w} ${c * r} ${s * r}Z`; }).join("");
  const dot = r => `M${r} 0A${r} ${r} 0 1 1 ${-r} 0A${r} ${r} 0 1 1 ${r} 0Z`;
  const SHAPE = [dot(3) + petals(8, 5, 8, 3), petals(4, 2, 11, 6), "M0 -12Q11 0 0 12Q-11 0 0 -12Z", "M0 -11L11 0L0 11L-11 0Z", dot(4) + petals(6, 6, 5, 3)].map(d => new Path2D(d));

  const FLOWER = new Path2D(petals(8, 3, 10, 4)), HEART = new Path2D(dot(4));

  const sheet = z => { const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); c.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:${z};pointer-events:none`; document.body.append(c); return c; };
  const cv = sheet(-1), g = cv.getContext("2d"), over = sheet(2147483647), o = over.getContext("2d");   // the pointer rides above the page

  const GAP = 68, REACH = 170;
  const CLICKS = "a,button,select,summary,label,input[type=range],input[type=checkbox],[role=button],.open-stage", TYPES = "textarea,input:not([type=range],[type=checkbox])";
  let W, H, prints, stamps = [], awake = false, last = 0;
  const hand = {x: -999, y: -999, speed: 0, on: false, down: false, over: ""};
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    for (const c of [cv, over]) { c.width = W * d; c.height = H * d; c.getContext("2d").setTransform(d, 0, 0, d, 0, 0); } prints = [];
    for (let r = 0; r * GAP < H + GAP * 2; r++) for (let c = 0; c * GAP < W + GAP; c++)
      prints.push({x: c * GAP + (r % 2 ? GAP / 2 : 0), y: r * GAP, k: (c + r * 2) % 5, dx: 0, dy: 0, a: 0, dye: 0});
    wake();
  }
  function frame(now) {
    const t = Math.min(2.5, Math.max(0, now - last) / 16.7 || 1); last = now; let busy = false;
    g.clearRect(0, 0, W, H); o.clearRect(0, 0, W, H);
    // the cloth slides a little slower than the page
    const span = GAP * Math.ceil((H + GAP * 2) / GAP / 2) * 2, slide = scrollY * .35;
    hand.speed *= .9 ** t;
    for (const p of prints) {
      const y = ((p.y - slide) % span + span) % span - GAP, ox = p.x - hand.x, oy = y - hand.y, far = Math.hypot(ox, oy) || 1;
      const pull = calm.matches ? 0 : Math.max(0, 1 - far / REACH) * Math.min(1, hand.speed / 8), ease = .14 * t;
      p.dx += (ox / far * pull * 30 - p.dx) * ease; p.dy += (oy / far * pull * 30 - p.dy) * ease;
      p.a += (pull * 2.6 * (ox < 0 ? -1 : 1) - p.a) * ease; p.dye = Math.max(pull, p.dye * .975 ** t);
      if (p.dye > .01 || Math.abs(p.dx) + Math.abs(p.dy) > .2) busy = true; else p.dye = 0;
      print(p.x + p.dx, y + p.dy, 1 + p.dye * .5, p.a, SHAPE[p.k], INK, .07 * (1 - p.dye));
      if (p.dye) print(p.x + p.dx, y + p.dy, 1 + p.dye * .5, p.a, SHAPE[p.k], DYE[p.k], p.dye * .6);
    }
    stamps = stamps.filter(s => (s.life -= .012 * t) > 0);
    for (const s of stamps) { busy = true; const pop = 3.4 + 1.6 * Math.max(0, s.life - .85) / .15; print(s.x, s.y - (scrollY - s.top), pop, s.a, SHAPE[s.k], DYE[s.k], Math.min(.55, s.life)); }
    if (hand.on && hand.over !== "types") pointer();
    if (busy || hand.speed > .1) requestAnimationFrame(frame); else awake = false;
  }
  function print(x, y, s, a, path, ink, alpha) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.globalAlpha = alpha; g.fillStyle = ink; g.fill(path, "evenodd"); g.restore(); }
  function pointer() {
    const s = (hand.over === "clicks" ? 1.3 : .9) * (hand.down ? .8 : 1);
    o.save(); o.translate(hand.x, hand.y); o.scale(s, s); o.lineWidth = 1.5; o.strokeStyle = INK;
    o.fillStyle = DYE[1]; o.fill(FLOWER); o.stroke(FLOWER); o.fillStyle = DYE[0]; o.fill(HEART); o.stroke(HEART); o.restore();
  }
  function wake() { if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(frame); } }

  addEventListener("pointermove", e => {
    if (calm.matches) return;
    hand.speed = Math.min(40, hand.speed + Math.hypot(e.movementX, e.movementY) * .5); hand.x = e.clientX; hand.y = e.clientY;
    // framed means the site editor, which needs its own pointers
    if (e.pointerType !== "mouse" || self !== top) leave();
    else {
      hand.on = true; root.classList.add("own-pointer");
      const at = e.target instanceof Element ? e.target : root; hand.over = at.closest(TYPES) ? "types" : at.closest(CLICKS) ? "clicks" : "";
    }
    wake();
  }, {passive: true});
  function leave() { if (!hand.on) return; hand.on = hand.down = false; root.classList.remove("own-pointer"); wake(); }
  root.addEventListener("mouseleave", leave); addEventListener("pointercancel", leave); calm.addEventListener("change", leave);
  addEventListener("pointerdown", () => { hand.down = true; wake(); }); addEventListener("pointerup", () => { hand.down = false; wake(); });
  addEventListener("click", e => {
    if (calm.matches || !e.clientX) return;   // a keyboard "click" has no place on the page
    stamps.push({x: e.clientX, y: e.clientY, top: scrollY, a: Math.random() - .5, k: Math.floor(Math.random() * 5), life: 1}); wake();
  });
  addEventListener("scroll", wake, {passive: true});
  addEventListener("resize", size);
  size();
})();
