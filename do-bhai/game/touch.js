/* =====================================================================
   DO BHAI — mobile / touch layer
   Floating virtual joystick (left), action + sprint buttons (right),
   context buttons (swap / wait / work / retry), pause, pinch-zoom,
   tap-to-advance dialogue, tap menus, rotate-to-landscape prompt.
   Shares globals with game.js (classic scripts share the global scope).
   ===================================================================== */
'use strict';
window.TOUCHV = { x:0, y:0 };
(() => {
  if(!IS_TOUCH) return;
  const cvs = document.getElementById('c');
  cvs.style.touchAction = 'none';
  const ptrs = new Map();          // pointerId -> {role, x0,y0,x,y}
  let joy = null, pinch = null;
  const BTN = () => {
    const r = Math.max(34, Math.min(46, RVH*.085)), pad = 18;
    const ax = RVW - r - pad - 6, ay = RVH - r - pad - 6;
    const list = [
      { id:'act',    x:ax,            y:ay,            r,          label:'ACT',    key:'PadA0' },
      { id:'sprint', x:ax - r*2.25,   y:ay + r*.25,    r:r*.78,    label:'RUN',    hold:'PadX0' },
    ];
    const sr = r*.56; let sy = ay - r*2.1;
    if(G.mode === 'solo'){ list.push({ id:'swap', x:ax, y:sy, r:sr, label:'SWAP', key:'KeyQ' }); list.push({ id:'wait', x:ax - sr*2.4, y:sy, r:sr, label:G.waitBro ? 'COME' : 'WAIT', key:'KeyT' }); list.push({ id:'drive', x:ax - r*2.25, y:ay - r*1.15, r:sr*1.15, label:bros[0].ride ? 'EXIT' : 'DRIVE', key:'KeyF' }); if(bros[0].ride) list.push({ id:'horn', x:ax - r*4.2, y:ay + r*.3, r:r*.62, label:'HORN', hold:'KeyH' }); list.push({ id:'work', x:ax - sr*4.8, y:sy, r:sr, label:G.aiWork ? 'CALL' : 'WORK', key:'KeyG' }); }
    if(G.banner && G.banner.kind === 'fail' && G.retryDef) list.push({ id:'retry', x:RVW/2, y:RVH*.42/1 + 110*UIS, r:r*1.1, label:'RETRY', key:'KeyR' });
    list.push({ id:'pause', x:RVW/2 + 175*UIS, y:46*UIS, r:20, label:'❚❚', key:'Escape' });
    list.push({ id:'cam', x:RVW/2 + 222*UIS, y:46*UIS, r:20, label:'CAM', fn:() => cycleCamera() });
    list.push({ id:'map', x:RVW/2 + 269*UIS, y:46*UIS, r:20, label:'MAP', key:'KeyM' });
    return list;
  };
  const inPlay = () => G.scene === 'play' && !G.card && !G.menu;
  const hitBtn = (x,y) => inPlay() ? BTN().find(b => Math.hypot(b.x-x, b.y-y) < b.r*1.15) : null;
  const press = k => { pressed[k] = true; keys[k] = true; setTimeout(() => { keys[k] = false; }, 90); };

  function onDown(e){
    e.preventDefault(); AUD.init();
    const x = e.clientX, y = e.clientY;
    if(VH > VW) return;
    // menus: tap an item (left/right halves adjust sliders)
    if(G.menu && G.menu.id === 'map'){ if(y < 90*UIS) G.menu = null; else CITY.mapClick(x,y); return; }
    if(G.menu || G.scene === 'title'){
      const m = G.menu, rects = G.menuRects || [];
      const hit = rects.find(r2 => x >= r2.x && x <= r2.x + r2.w && y >= r2.y && y <= r2.y + r2.h);
      if(hit && m){ const items = menuItems(m.id), it = items[hit.i]; m.sel = hit.i; AUD.sfx('ui');
        if(it && it[2] && !it[1]) it[2](x < hit.x + hit.w*.55 ? -1 : 1); else if(it && it[1]){ goFull(); it[1](); } }
      else if(m && m.id !== 'main' && !hit && x > RVW*.75 && y < RVH*.2) press('Escape');
      return;
    }
    if(G.scene === 'vote'){ const v = G.vote; if(!v.a) v.a = x < RVW/2 ? 'T' : 'E'; return; }
    if(G.card){ const q = G.card.choices && G.card.t*55 >= G.card.text.length && !G.card.roll && (G.choiceRects||[]).find(r2 => x>=r2.x && x<=r2.x+r2.w && y>=r2.y && y<=r2.y+r2.h); if(q) press('Digit'+(q.i+1)); else if(!G.card.choices || G.card.roll || G.card.t*55 < G.card.text.length) press('Enter'); return; }
    const b = hitBtn(x,y);
    if(b){ ptrs.set(e.pointerId, { role:'btn', b }); if(b.fn) b.fn(); else if(b.hold) keys[b.hold] = true; else press(b.key); b.flash = 1; AUD.sfx('tick'); return; }
    if(ptrs.size >= 1 && [...ptrs.values()].some(p => p.role === 'joy' || p.role === 'world')){
      // second finger on the world → pinch
      const other = [...ptrs.entries()].find(([,p]) => p.role === 'world' || p.role === 'joy');
      if(other && other[1].role === 'world'){ pinch = { a:other[0], b:e.pointerId, d0:Math.hypot(other[1].x-x, other[1].y-y), z0:G.zoomUser||1.35 }; }
    }
    if(x < RVW*.5 && !joy){ joy = { id:e.pointerId, x0:x, y0:y, x, y }; ptrs.set(e.pointerId, { role:'joy', x, y }); return; }
    ptrs.set(e.pointerId, { role:'world', x, y });
  }
  function onMove(e){
    const p = ptrs.get(e.pointerId); if(!p) return; e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    if(joy && joy.id === e.pointerId){
      joy.x = p.x; joy.y = p.y; const dx = joy.x-joy.x0, dy = joy.y-joy.y0, d = Math.hypot(dx,dy), R = 62;
      if(d > R){ joy.x0 = joy.x - dx/d*R; joy.y0 = joy.y - dy/d*R; }               // floating base follows the thumb
      const m = Math.min(1, d/R); TOUCHV.x = d > 8 ? dx/Math.max(d,1)*m : 0; TOUCHV.y = d > 8 ? dy/Math.max(d,1)*m : 0;
      keys.PadX0 = keys.PadX0 || false;
    }
    if(p.role === 'world' && !pinch && window.CAM && CAM.mode !== 'iso'){ CAM.touched = performance.now(); const dx = e.movementX || (p.x - (p.lx ?? p.x)), dy = e.movementY || (p.y - (p.ly ?? p.y)); CAM.yaw += dx*.006; if(CAM.mode==='first') CAM.fpPitch = clamp(CAM.fpPitch - dy*.006, -1.2, 1.2); else CAM.pitch = clamp(CAM.pitch + dy*.006, .06, 1.25); }
    p.lx = p.x; p.ly = p.y;
    if(pinch){ const A = ptrs.get(pinch.a), B = ptrs.get(pinch.b); if(A && B){ const d = Math.hypot(A.x-B.x, A.y-B.y); G.zoomUser = Math.max(.6, Math.min(2.2, pinch.z0 * d / Math.max(30, pinch.d0))); } }
  }
  function onUp(e){
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if(joy && joy.id === e.pointerId){ joy = null; TOUCHV.x = 0; TOUCHV.y = 0; }
    if(p && p.role === 'btn' && p.b.hold) keys[p.b.hold] = false;
    if(pinch && (pinch.a === e.pointerId || pinch.b === e.pointerId)) pinch = null;
  }
  cvs.addEventListener('pointerdown', onDown, { passive:false });
  cvs.addEventListener('pointermove', onMove, { passive:false });
  cvs.addEventListener('pointerup', onUp); cvs.addEventListener('pointercancel', onUp);
  document.addEventListener('contextmenu', e => e.preventDefault());
  function goFull(){ const el = document.documentElement;
    if(!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI:'hide' }).then(() => { try{ screen.orientation.lock('landscape'); }catch(_){} }).catch(()=>{}); }

  window.drawTouchUI = function(t){
    setScreen();
    if(RVH > RVW){   // portrait: ask to rotate
      cx.fillStyle = 'rgba(8,5,3,.94)'; cx.fillRect(0,0,RVW,RVH);
      cx.save(); cx.translate(RVW/2, RVH/2 - 40); cx.rotate(Math.sin(t*2)*.5 - .3); cx.strokeStyle = '#ffc83a'; cx.lineWidth = 4; rr(-28,-48,56,96,10); cx.stroke(); cx.restore();
      txt('Rotate your phone', RVW/2, RVH/2 + 60, 22, '#fff3da', 'center', 700, FD);
      txt('Do Bhai plays in landscape', RVW/2, RVH/2 + 88, 14, 'rgba(246,234,210,.7)', 'center', 500);
      return;
    }
    if(!inPlay()) return;
    // joystick
    if(joy){ cx.globalAlpha = .9; cx.fillStyle = 'rgba(14,10,8,.35)'; cx.beginPath(); cx.arc(joy.x0, joy.y0, 62, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(255,214,150,.45)'; cx.lineWidth = 2; cx.stroke();
      cx.fillStyle = 'rgba(246,234,210,.85)'; cx.beginPath(); cx.arc(joy.x, joy.y, 26, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    else { cx.globalAlpha = .35 + .15*Math.sin(t*2); cx.strokeStyle = 'rgba(255,214,150,.6)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(110, RVH-110, 54, 0, 7); cx.stroke();
      txt('MOVE', 110, RVH-106, 11, 'rgba(246,234,210,.8)', 'center', 800); cx.globalAlpha = 1; }
    // buttons
    const act = bros[G.mode==='solo' ? G.active : 0], hasPrompt = act.prompts && act.prompts[0];
    for(const b of BTN()){
      const down = [...ptrs.values()].some(p => p.role==='btn' && p.b.id===b.id);
      const glow = b.id==='act' && hasPrompt;
      cx.fillStyle = down ? 'rgba(255,200,58,.55)' : glow ? 'rgba(120,70,0,.78)' : 'rgba(14,10,8,.55)';
      cx.beginPath(); cx.arc(b.x, b.y, b.r*(down?.94:1), 0, 7); cx.fill();
      cx.strokeStyle = glow ? `rgba(255,200,58,${.7+.3*Math.sin(t*6)})` : 'rgba(255,214,150,.4)'; cx.lineWidth = glow ? 3 : 1.5; cx.stroke();
      txt(b.label, b.x, b.y + b.r*.14, Math.max(10, b.r*.34), '#fff3da', 'center', 800, FU);
      if(b.id === 'sprint'){ const st = act.stam/100; cx.strokeStyle = st < .25 ? '#ff6a4a' : '#f6ead2'; cx.lineWidth = 3; cx.beginPath(); cx.arc(b.x, b.y, b.r+4, -Math.PI/2, -Math.PI/2 + Math.PI*2*st); cx.stroke(); }
    }
    if(hasPrompt){ const l = act.prompts[0].label.replace(/^\[\w\] /,''); const bb = BTN()[0]; cx.font = `700 12px ${FU}`; const w = cx.measureText(l).width + 20;
      cx.fillStyle = 'rgba(14,10,8,.8)'; rr(bb.x - w + bb.r, bb.y - bb.r - 34, w, 24, 12); cx.fill(); txt(l, bb.x + bb.r - w/2, bb.y - bb.r - 17.5, 12, '#ffc83a', 'center', 700); }
  };
})();
