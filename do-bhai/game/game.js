/* =====================================================================
   DO BHAI — The Invisible City  |  prototype v0.2
   Isometric co-op story game. Sprites are rendered from Blender (see /blender).
   P1 Arjun : WASD + E      P2 Kabir : Arrows + / (or Enter)
   Solo     : WASD/Arrows + E,  Q swap brother,  F tell brother to wait/follow
   ===================================================================== */
'use strict';
const cv = document.getElementById('c'), cx = cv.getContext('2d');
let VW, VH, DPR;
function resize(){ DPR = Math.min(2, devicePixelRatio||1); VW = innerWidth; VH = innerHeight; cv.width = VW*DPR; cv.height = VH*DPR; }
addEventListener('resize', resize); resize();

/* ------------------------------------------------------------ ASSETS */
const MAN = window.ASSET_MANIFEST || {};
const IMG = {}; let loaded = 0, total = 0;
for(const k in MAN){
  total++; const im = new Image(); im.onload = im.onerror = () => loaded++; im.src = 'assets/'+k+'.png'; IMG[k] = im;
  if(MAN[k].night){ total++; const n = new Image(); n.onload = n.onerror = () => loaded++; n.src = 'assets/'+k+'_n.png'; IMG[k+'_n'] = n; }
}
const ready = () => loaded >= total;

/* ------------------------------------------------------------ ISO */
const TW = 64, TH = 32, ZH = 39.2;
const iso = (x,y,z=0) => [ (x-y)*TW/2, (x+y)*TH/2 - z*ZH ];
function spr(name, x, y, z=0, alpha=1, suffix=''){
  const m = MAN[name], im = IMG[name+suffix]; if(!m || !im || !im.complete || !im.naturalWidth) return false;
  const [sx,sy] = iso(x,y,z); if(alpha !== 1) cx.globalAlpha = alpha;
  cx.drawImage(im, sx - m.ax/2, sy - m.ay/2, m.w/2, m.h/2); if(alpha !== 1) cx.globalAlpha = 1; return true;
}

/* ------------------------------------------------------------ MAP */
const W = 56, H = 48;
const tile = [...Array(H)].map(() => Array(W).fill('t_foot'));
const block = [...Array(H)].map(() => Array(W).fill(false));
const fill = (x0,y0,x1,y1,t) => { for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) tile[y][x] = t; };
fill(0,0,W,3,'t_water'); fill(0,1,14,5,'t_sand'); fill(14,3,W,5,'t_prom'); fill(0,0,14,1,'t_water');
fill(0,5,W,7,'t_road'); fill(0,24,W,26,'t_road');
fill(20,5,22,H,'t_road'); fill(38,5,40,H,'t_road');
for(const jx of [20,38]){ for(const y of [7,23,26]) { tile[y][jx]='t_zebra_x'; tile[y][jx+1]='t_zebra_x'; }
  for(const jy of [5,24]){ tile[jy][jx-1]='t_zebra_y'; tile[jy+1][jx-1]='t_zebra_y'; tile[jy][jx+2]='t_zebra_y'; tile[jy+1][jx+2]='t_zebra_y'; } }
// station
fill(46,12,W,13,'t_track'); fill(46,17,W,18,'t_track'); fill(46,13,W,17,'t_plat'); fill(46,13,W,14,'t_plat_edge');
fill(41,27,W,41,'t_dirt'); fill(9,28,18,37,'t_court'); fill(23,40,37,47,'t_grass');
const isRoad = (x,y) => { const t = tile[y]?.[x]; return t && (t.startsWith('t_road') || t.startsWith('t_zebra')); };
const isWalkTile = (x,y) => { const t = tile[y]?.[x]; return t && t !== 't_water' && t !== 't_track'; };

const STATICS = [];
function place(s, x, y, w, d, solid=true, extra={}){
  const o = Object.assign({ s, x, y, w, d, x0:x, y0:y, x1:x+w, y1:y+d }, extra); STATICS.push(o);
  if(solid) for(let ty=Math.floor(y); ty<Math.ceil(y+d); ty++) for(let tx=Math.floor(x); tx<Math.ceil(x+w); tx++) if(block[ty]) block[ty][tx] = true;
  return o;
}
// NW — Marine Lines art-deco
place('b_deco_a',1,8,4,3); place('b_deco_b',6,8,3.5,3.5); place('b_deco_c',11,8,4,3); place('b_deco_a',15,8,3.6,3);
place('s_vada',3,13,1,1); place('s_chai',8,13,1,1.3); place('p_gulmohar',12,14,1,1); place('p_bench',14,13,1,1,false);
place('b_shops',1,17,4,2.4); place('b_office',6,17,3,2.5); place('b_deco_c',11,17,4,3.4); place('p_busstop',15.5,21,2,.8,false);
// mid — Fort / Nariman
place('b_tower',23,8,3,3.6); place('b_office',28,8,3,2.5); place('b_deco_b',33,8,3.5,3.5);
place('p_palm',27,13,1,1); place('s_panipuri',30,13,1,1); place('p_palm',35,14,1,1);
place('b_office',23,16,3,2.5); place('b_shops',28,17,4,2.4); place('b_deco_a',33,17,3.6,3.4);
// NE — Churchgate station
place('b_station',40,7,5,5); place('b_canopy',47,14,6,1,false); place('b_canopy',47,15.6,6,1,false);
place('s_dabba',46,15,1,1); place('p_bench',43,19,1,1,false); place('p_busstop',41,21,2,.8,false);
// SW — Girgaon chawls
place('b_chawl_a',1,27,6.5,3); place('b_chawl_b',1,33,6.5,3); place('b_chawl_a',1,39,6.5,3);
place('s_chai',10,37,1,1.3); place('p_tap',16,37,1,1,false); place('p_stumps',13,31,1,1,false);
place('b_temple',15,42,2,2); place('p_gulmohar',9,45,1,1); place('p_bin',12,41,1,1,false);
const HOME = place('b_tarp',9,42,2,2);
// S-mid — Crawford market + maidan
place('b_shops',23,27,4,2.4); place('b_shops',28,27,4,2.4); place('b_deco_a',33,27,3.6,3.4);
place('s_flower',24,31,1,1); place('s_flower',25,31,1,1); place('s_panipuri',28,32,1,1); place('s_kabadi',31,32,2,1);
place('p_handcart',34,32,2,1); place('p_ganpati',29,35,2,2); place('p_gulmohar',23,38,1,1); place('p_gulmohar',35,38,1,1);
place('p_stumps',29,43,1,1,false); place('p_gulmohar',23,46,1,1);
// SE — Sawant Infra site + Pakya's corner
place('b_site',45,29,4.8,3.4); place('p_bricks',42,33,1,1); place('p_bricks',43,33,1,1); place('p_handcart',51,35,2,1);
place('b_tower',50,41,3,3.6); place('p_bench',46,44,1,1,false); place('p_cycle',47,45,1,1,false);
// beach + promenade
place('s_balloon',5,2,1,1); place('p_palm',1,1,1,1); place('p_palm',9,3,1,1); place('p_palm',12,1,1,1);
for(let x=15;x<W;x+=4) place('p_tetrapod',x,2,1,1,false);
for(let x=16;x<W;x+=6){ place('p_lamp',x,3.6,1,1,false,{lamp:true}); }
for(let x=24;x<W;x+=12) place('p_bench',x,3.2,1,1,false);
for(const [x,y] of [[3,7],[9,7],[16,7],[25,7],[31,7],[45,23],[51,23],[3,23],[11,23],[27,23],[33,23],[12,26],[30,26],[43,26],[2,46],[17,46],[25,39],[33,39],[42,42]])
  place('p_lamp',x-.5,y-.5,1,1,false,{lamp:true});
// signals at junction corners: pole A shows the x-road state, pole B the y-road state
const JUNCS = [[20,5],[38,5],[20,24],[38,24]];
JUNCS.forEach(([jx,jy]) => { place('p_signal_g',jx-1.5,jy-1.5,1,1,false,{sig:'x'}); place('p_signal_g',jx+1.6,jy+1.6,1,1,false,{sig:'y'}); });

const blocked = (x,y) => { const tx = Math.floor(x), ty = Math.floor(y); return tx<0||ty<0||tx>=W||ty>=H || block[ty][tx] || !isWalkTile(tx,ty); };

/* ------------------------------------------------------------ POINTS OF INTEREST */
const P = {
  home:{x:10,y:44.4}, vada:{x:3.5,y:14.4}, chai:{x:8.5,y:15.1}, chai2:{x:10.5,y:39.2}, pani:{x:30.5,y:14.4}, pani2:{x:28.5,y:33.4},
  kabadi:{x:32,y:33.5}, polish:{x:49.5,y:15.2}, taxi:{x:43.5,y:20.6}, dabba:{x:46.5,y:16.4}, flower:{x:24.5,y:32.4},
  bricks:{x:43,y:34.4}, hoist:{x:50.4,y:30.8}, siteDoor:{x:47.2,y:33.3}, langar:{x:16,y:44.5}, balloon:{x:5.5,y:3.6},
  cricket:{x:29.5,y:44.5}, den:{x:46.5,y:43.4}, marine:{x:30.5,y:3.9}, market:{x:26.5,y:34.5},
  dalal:{x:24.5,y:19}, nariman:{x:24.5,y:12.1}, office2:{x:29.5,y:11}, kitchen:{x:4,y:36.6}, platform:{x:51,y:14.6},
};

/* ------------------------------------------------------------ STATE */
const G = {
  scene:'title', mode:'coop', day:1, minute:7*60, savings:0, bond:50, heat:0, heatT:0, hasRoom:false, school:false,
  card:null, cards:[], toasts:[], floats:[], bottles:[], bags:[], cars:[], peds:[], cops:[], train:null, trainT:30,
  sigT:0, phase:'x', amber:false, paused:false, active:0, zoom:1, rain:false, bricks:0, tookPacket:false, missionIdx:0,
  mission:null, flags:{}, waitBro:false, vote:null, ending:null, langarDay:{}, cricketDay:0, tiffinJob:null,
};
function mkBro(o){ return Object.assign({ x:0,y:0, pocket:0, hunger:85, energy:95, carry:null, bottles:0, balloons:0, polish:null,
  moving:false, anim:0, fx:0, fy:1, knock:0, cd:0, visible:0 }, o); }
const bros = [
  mkBro({ id:0, name:'Arjun', tag:'P1', sp:'arjun', h:1.25, col:'#ff8a6a', x:12.5, y:44.5 }),
  mkBro({ id:1, name:'Kabir', tag:'P2', sp:'kabir', h:.95, col:'#ffd35a', x:13.2, y:45.2 }),
];
const other = b => bros[1-b.id];

/* ------------------------------------------------------------ INPUT */
const keys = {}, pressed = {};
addEventListener('keydown', e => { if(!keys[e.code]) pressed[e.code] = true; keys[e.code] = true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Slash','Tab'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('wheel', e => { G.zoomUser = Math.max(.45, Math.min(1.6, (G.zoomUser||1) * (e.deltaY>0 ? .9 : 1.1))); }, { passive:true });
const take = c => { const p = pressed[c]; pressed[c] = false; return p; };

/* ------------------------------------------------------------ HELPERS */
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const rnd = (a,b) => a + Math.random()*(b-a);
const pick = a => a[Math.floor(Math.random()*a.length)];
const hour = () => G.minute/60;
const isNight = () => hour() >= 19.5 || hour() < 6;
const fmtTime = m => { const h = Math.floor(m/60)%24, mm = Math.floor(m%60); return `${((h+11)%12)+1}:${String(mm).padStart(2,'0')} ${h<12?'AM':'PM'}`; };
function toast(text, who){ G.toasts.push({ text, who, t:5 }); if(G.toasts.length > 4) G.toasts.shift(); }
function float(e, text, col='#ffe08a'){ G.floats.push({ x:e.x, y:e.y, z:1.8, text, col, t:1.6 }); }
function earn(b, amt, why){ b.pocket += amt; float(b, `+₹${amt}`, '#9ff07a'); if(why) toast(why, b.name); }
function spend(b, amt){ if(b.pocket < amt){ float(b, 'Paisa nahi!', '#ff8a7a'); return false; } b.pocket -= amt; float(b, `-₹${amt}`, '#ffb37a'); return true; }
function tire(b, e){ b.energy = Math.max(0, b.energy - e); }
function dirName(fx,fy){ return Math.abs(fx) >= Math.abs(fy) ? (fx>0?'px':'nx') : (fy>0?'py':'ny'); }
function say(cards, then){ // cards: [{who,title,text}]
  G.cards.push(...cards.map((c,i) => Object.assign({}, c, i === cards.length-1 ? { then } : {})));
  if(!G.card) G.card = G.cards.shift();
}
function free(x,y,r=.22){ return !blocked(x-r,y-r) && !blocked(x+r,y-r) && !blocked(x-r,y+r) && !blocked(x+r,y+r); }
function tryMove(e, wx, wy){ let m = false; if(free(e.x+wx, e.y)){ e.x += wx; m = true; } if(free(e.x, e.y+wy)){ e.y += wy; m = true; } return m; }
function moveToward(e, t, sp, dt){ const d = Math.hypot(t.x-e.x, t.y-e.y); if(d < .05) return true;
  const s = Math.min(d, sp*dt); const ok = tryMove(e, (t.x-e.x)/d*s, (t.y-e.y)/d*s); e.fx = (t.x-e.x)/d; e.fy = (t.y-e.y)/d; e.moving = true; e.anim = (e.anim||0) + dt*9; if(!ok) e.stuck = (e.stuck||0)+dt; return false; }
function randomWalkable(filter){ for(let i=0;i<200;i++){ const x = Math.floor(rnd(0,W)), y = Math.floor(rnd(0,H)); if(!blocked(x+.5,y+.5) && !isRoad(x,y) && (!filter || filter(tile[y][x],x,y))) return { x:x+.5, y:y+.5 }; } return { x:12.5, y:44.5 }; }

/* ------------------------------------------------------------ NPC: pedestrians, police, specials */
const PED_TYPES = ['office','saree','dabbawala','kid','office','saree','tourist'];
function spawnPeds(){
  G.peds = [];
  for(let i=0;i<34;i++){ const sp = PED_TYPES[i % PED_TYPES.length]; const beach = sp==='tourist' || (sp==='kid' && i%2);
    const p = randomWalkable(beach ? (t => t==='t_sand' || t==='t_prom') : (t => t!=='t_sand'));
    G.peds.push({ sp, x:p.x, y:p.y, tgt:null, fx:0, fy:1, beach, wait:rnd(0,3), bought:0 }); }
}
function updatePeds(dt){
  for(const p of G.peds){
    p.moving = false;
    if(p.wait > 0){ p.wait -= dt; continue; }
    if(!p.tgt || (p.stuck||0) > .6){ p.stuck = 0; const c = randomWalkable(p.beach ? (t => t==='t_sand' || t==='t_prom') : (t => t!=='t_sand'));
      if(Math.hypot(c.x-p.x, c.y-p.y) < 14) p.tgt = c; else p.tgt = null; continue; }
    if(moveToward(p, p.tgt, 1.2, dt)){ p.tgt = null; p.wait = rnd(1,5); }
  }
}
const COP_ROUTES = [
  [[19.5,8],[19.5,22.6],[22.5,22.6],[22.5,8]],
  [[22.5,26.6],[37.4,26.6],[37.4,39.3],[22.5,39.3]],
  [[15,4.2],[54,4.2]],
  [[40.5,22.6],[54,22.6],[54,19.5],[40.5,19.5]],
];
function spawnCops(){ G.cops = COP_ROUTES.map((r,i) => ({ sp:'havaldar', name:'Havaldar', x:r[0][0], y:r[0][1], route:r, wp:1, fx:1, fy:0, chase:null, cd:0, look:0 })); }
function copSees(c, b){
  const range = isNight() ? 4.5 : 6.5; const d = dist(c,b); if(d > range) return false; if(d < 1.2) return true;
  const dot = ((b.x-c.x)*c.fx + (b.y-c.y)*c.fy)/d; return dot > Math.cos(.75);
}
function updateCops(dt){
  for(const c of G.cops){
    c.cd = Math.max(0, c.cd-dt); c.moving = false;
    const vis = bros.filter(b => (b.visible > 0 || G.heat > 0) && copSees(c,b));
    if(G.heat > 0 && vis.length){ c.chase = vis[0]; c.lost = 0; }
    if(c.chase){
      const b = c.chase; c.lost = (c.lost||0) + (copSees(c,b) ? -c.lost : dt);
      moveToward(c, b, 2.3 + G.heat*.12, dt);
      if(dist(c,b) < .65 && c.cd <= 0){ caught(b, c); c.chase = null; c.cd = 6; }
      if(c.lost > 4 || G.heat === 0) c.chase = null;
    } else {
      const [tx,ty] = c.route[c.wp]; if(moveToward(c, {x:tx,y:ty}, 1.05, dt)) c.wp = (c.wp+1) % c.route.length;
      if((c.stuck||0) > 1.5){ c.stuck = 0; c.x = c.route[c.wp][0]; c.y = c.route[c.wp][1]; }
    }
  }
}
function addHeat(n, why){ G.heat = clamp(G.heat+n, 0, 3); G.heatT = 0; if(why) toast(why, '★'.repeat(G.heat)); }
function caught(b, c){
  const fine = Math.min(b.pocket, Math.max(30, Math.floor(b.pocket*.5)));
  b.pocket -= fine; float(b, `-₹${fine}`, '#ff6a5a'); b.knock = 1.5;
  toast(`${c.name} grabbed ${b.name} by the collar. "Fine" of ₹${fine}.${b.carry && b.carry.kind==='ledger' ? ' The ledger is gone!' : ''}`, 'Pakda gaya');
  if(b.carry && (b.carry.kind === 'ledger' || b.carry.kind === 'packet')){ b.carry = null; if(G.mission) G.mission.failNow = 'Caught with it.'; }
  G.heat = Math.max(0, G.heat-2);
}

/* ------------------------------------------------------------ TRAFFIC */
const LANES = [ {ax:'x',p:5.5,d:-1},{ax:'x',p:6.5,d:1},{ax:'x',p:24.5,d:-1},{ax:'x',p:25.5,d:1},
                {ax:'y',p:20.5,d:1},{ax:'y',p:21.5,d:-1},{ax:'y',p:38.5,d:1},{ax:'y',p:39.5,d:-1} ];
const VKINDS = [ {s:'v_taxi',len:1.75,w:1},{s:'v_taxi',len:1.75,w:1},{s:'v_auto',len:1.2,w:1},{s:'v_auto',len:1.2,w:1},{s:'v_car',len:1.65,w:.8},{s:'v_bus',len:3.05,w:.5} ];
function spawnCar(L, at){
  const k = (() => { let r = Math.random()*VKINDS.reduce((s,v)=>s+v.w,0); for(const v of VKINDS){ r -= v.w; if(r<=0) return v; } return VKINDS[0]; })();
  const max = L.ax==='x' ? W : H; const pos = at !== undefined ? at : (L.d>0 ? -2 : max+2);
  if(G.cars.some(c => c.L===L && Math.abs(c.pos-pos) < 3.5)) return;
  G.cars.push({ L, k, pos, v: at!==undefined ? 2 : 3.5, max: rnd(3.2,4.4)*(k.s==='v_bus'?.8:1), len:k.len, sold:false });
}
function carXY(c){ return c.L.ax==='x' ? { x:c.pos, y:c.L.p } : { x:c.L.p, y:c.pos }; }
function sigState(ax){ return G.phase === ax ? (G.amber ? 'a' : 'g') : 'r'; }
function updateTraffic(dt){
  G.sigT += dt; const cyc = G.sigT % 32; G.phase = cyc < 16 ? 'x' : 'y'; G.amber = (cyc % 16) > 13;
  G.spawnT = (G.spawnT||0) - dt; if(G.spawnT <= 0){ G.spawnT = rnd(.35,.9); spawnCar(pick(LANES)); }
  for(const c of G.cars){
    const L = c.L; let limit = Infinity;
    for(const o of G.cars){ if(o===c || o.L!==L) continue; const ahead = (o.pos-c.pos)*L.d; if(ahead > 0) limit = Math.min(limit, ahead - (o.len+c.len)/2 - .45); }
    if(sigState(L.ax) !== 'g'){
      const front = c.pos + L.d*c.len/2;
      const jr = L.ax==='x' ? [20,38] : [5,24];
      for(const j of jr){ const near = L.d>0 ? j - front : front - (j+2); if(near >= -.15 && near < 4) limit = Math.min(limit, near - .25); }
    }
    // brothers/peds/cops standing in the lane make cars brake a little (they still hit you if fast)
    const target = limit < .5 ? 0 : c.max;
    c.v += clamp(target - c.v, -12*dt, 2.6*dt); if(c.v < 0) c.v = 0;
    c.pos += L.d * Math.min(c.v*dt, Math.max(0, limit));
    c.stopped = c.v < .3; if(!c.stopped) c.sold = false;
    const p = carXY(c);
    for(const b of bros){
      const along = L.ax==='x' ? b.x - p.x : b.y - p.y, across = L.ax==='x' ? b.y - p.y : b.x - p.x;
      if(Math.abs(across) < .5 && Math.abs(along) < c.len/2 + .15 && c.v > 1.2 && b.knock <= 0){
        b.knock = 1.3; tire(b, 22); if(L.ax==='x') b.y += across < 0 ? -.9 : .9; else b.x += across < 0 ? -.9 : .9;
        if(b.carry && !['ledger','packet'].includes(b.carry.kind)) dropCarry(b);
        float(b, 'DHAKKA!', '#ff6a5a'); toast(`${b.name} got hit by ${c.k.s.slice(2)}. Watch the signal!`, 'Ouch');
      }
    }
  }
  G.cars = G.cars.filter(c => c.pos > -4 && c.pos < (c.L.ax==='x'?W:H)+4);
}
function dropCarry(b){ const c = b.carry; b.carry = null; if(c && c.kind === 'bag'){ c.x = b.x; c.y = b.y; c.holder = null; } }

/* ------------------------------------------------------------ TRAINS */
function updateTrain(dt){
  if(!G.train){ G.trainT -= dt*4; if(G.trainT <= 0 && hour() > 6 && hour() < 23.2){ G.train = { track: pick([12.5,17.5]), x:62, state:'in', t:0 }; } return; }
  const T = G.train;
  if(T.state==='in'){ T.x += (46.8 - T.x)*Math.min(1, dt*1.2); if(Math.abs(T.x-46.8) < .05){ T.state='halt'; T.t = 0; trainBags(T); } }
  else if(T.state==='halt'){ T.t += dt*4; if(T.t > (G.mission && G.mission.id==='ledger' && G.mission.phase===2 ? 999 : 30)) T.state = 'out'; }
  else { T.x -= dt*(2 + (T.v = (T.v||0) + dt*3)); if(T.x < 34){ G.train = null; G.trainT = rnd(50,80); } }
}
function trainBags(T){
  const y0 = T.track < 15 ? 13.4 : 16.4;
  for(let i=0;i<3;i++) G.bags.push({ kind:'bag', x:rnd(47,55), y:y0+rnd(-.2,.3), heavy: i===0 && Math.random()<.65 });
  toast('Local aa gayi! Passengers want coolies. Bags on the platform.', 'Churchgate');
}

/* ------------------------------------------------------------ INTERACTABLES (side jobs) */
const near = (b, p, r=1.3) => Math.hypot(b.x-p.x, b.y-p.y) < r;
const ACTS = [
  { at:P.polish, r:1.1, label:b => b.polish ? '[E] Stop brush in the gold!' : b.cd>0 ? null : '[E] Boot polish', act:polishAct },
  { at:P.vada, label:() => '[E] Vada pav ₹15', act:b => { if(spend(b,15)){ b.hunger = Math.min(100,b.hunger+35); toast('Salim Chacha: "Garam hai, phook ke kha."', b.name); } } },
  { at:P.chai, label:() => '[E] Cutting chai ₹10', act:chaiAct }, { at:P.chai2, label:() => '[E] Cutting chai ₹10', act:chaiAct },
  { at:P.pani, label:() => '[E] Pani puri ₹20', act:paniAct }, { at:P.pani2, label:() => '[E] Pani puri ₹20', act:paniAct },
  { at:P.kabadi, r:1.6, label:b => b.bottles ? `[E] Sell ${b.bottles} bottles` : null, act:b => { const a = b.bottles*3; b.bottles = 0; earn(b, a, 'Gafoor Bhai weighs them: ₹3 each. (Watch his thumb on the scale.)'); } },
  { at:P.home, r:1.8, label:() => isNight() || hour() >= 20 ? '[E] Deposit & sleep' : '[E] Put money in the dabba', act:atHome },
  { at:P.langar, r:1.5, label:b => hour()>=12 && hour()<14.5 && G.langarDay[b.id]!==G.day ? '[E] Langar (free meal)' : null,
    act:b => { G.langarDay[b.id] = G.day; b.hunger = Math.min(100, b.hunger+45); toast('Dal, rice, a sweet. Nobody asks your name at a langar.', b.name); } },
  { at:P.balloon, r:1.4, label:b => b.balloons ? null : '[E] Buy 5 balloons ₹30', act:b => { if(spend(b,30)){ b.balloons = 5; b.carry = { kind:'balloons' }; toast('Sell them to tourists and kids on the beach (walk up + E).', b.name); } } },
  { at:P.bricks, r:1.5, label:b => b.carry ? null : '[E] Lift bricks (₹10/load)', act:b => { b.carry = { kind:'bricks' }; tire(b,3); toast('Carry them to the hoist. Every brick raises SAWANT INFRA\'s tower…', b.name); } },
  { at:P.hoist, r:1.4, label:b => b.carry && b.carry.kind==='bricks' ? '[E] Load the hoist' : null,
    act:b => { b.carry = null; G.bricks++; tire(b,4); earn(b, 10, G.bricks % 5 === 0 ? `Supervisor: "Shabaash." ${G.bricks} loads. The tower grows.` : null); } },
  { at:P.dabba, r:1.4, label:b => G.flags.tiffin && !G.tiffinJob && !b.carry && !G.mission ? '[E] Tiffin run (₹40)' : null, act:startTiffinJob },
  { at:P.cricket, r:2, label:() => hour()>=16 && hour()<19.5 && G.cricketDay!==G.day && !G.cricket ? '[E] Gully cricket (bet ₹20)' : null, act:startCricket },
  { at:P.taxi, r:1.7, label:b => b.carry && b.carry.kind==='bag' ? '[E] Hand bag to taxi' : null, act:deliverBag },
];
function chaiAct(b){ if(spend(b,10)){ b.energy = Math.min(100,b.energy+30); toast(pick(['Rekha Tai: "Hero, aaj kitna kamaaya?"','Cutting chai. The tapri radio is playing old Rafi.','Chai. ₹10. Worth every paisa.']), b.name); } }
function paniAct(b){ if(spend(b,20)){ b.hunger = Math.min(100,b.hunger+20); b.energy = Math.min(100,b.energy+15); toast('Teekha! Eyes watering, both brothers laughing.', b.name); G.bond = clamp(G.bond+1,0,100); } }
function polishAct(b){
  if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2; b.polish = null; const good = p > .38 && p < .62;
    const team = near(other(b), P.polish, 1.9); let amt = (good ? 15 : 5) + (team ? 5 : 0); b.cd = 2.2; tire(b,3);
    earn(b, amt, good ? (team ? 'Chamak gaya! Two brothers, two shoes, customer tips extra.' : 'Chamak gaya! Saab is happy.') : 'Thoda kachcha… customer pays less.'); return; }
  b.polish = { t:rnd(0,2) };
}
function deliverBag(b){
  const bag = b.carry; b.carry = null; G.bags.splice(G.bags.indexOf(bag),1);
  if(bag.heavy){ earn(b,35); earn(other(b),35,'Heavy trunk delivered together. ₹70 split.'); tire(other(b),8); G.bond = clamp(G.bond+3,0,100); }
  else earn(b, 30, 'Bag to the taxi. The passenger doesn\'t look at your face. They never do.');
  tire(b, bag.heavy ? 10 : 6);
}
function atHome(b){
  const tot = bros.reduce((s,x)=>s+x.pocket,0);
  bros.forEach(x => { if(x===b || near(x,P.home,3)){ G.savings += x.pocket; x.pocket = 0; } });
  if(tot) { toast(`Money in the dabba. Savings ₹${G.savings}.`, 'Home'); checkGoals(); }
  if(hour() >= 20 || hour() < 5){
    if(!bros.every(x => near(x,P.home,3.2))){ toast('Wait for your brother. Nobody sleeps alone on the footpath.', 'Home'); return; }
    sleep(false);
  } else if(!tot) toast('Too early to sleep. The city is still paying (a little).', 'Home');
}

/* ------------------------------------------------------------ BOTTLES, BAGS, BALLOONS */
function spawnBottles(){ let n = 0; while(G.bottles.length < 14 && n++ < 80){ const p = randomWalkable(t => t==='t_foot' || t==='t_prom' || t==='t_sand' || t==='t_court'); G.bottles.push({ x:p.x+rnd(-.3,.3), y:p.y+rnd(-.3,.3) }); } }

/* ------------------------------------------------------------ BROTHERS */
function controls(i){
  if(G.mode === 'solo'){
    if(i !== G.active) return null;
    return { dx:(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0), dy:(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0),
             act: take('KeyE') || take('Space') || take('Slash') || take('Enter') };
  }
  if(i === 0) return { dx:(keys.KeyD?1:0)-(keys.KeyA?1:0), dy:(keys.KeyS?1:0)-(keys.KeyW?1:0), act: take('KeyE') || take('Space') };
  return { dx:(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0), dy:(keys.ArrowDown?1:0)-(keys.ArrowUp?1:0), act: take('Slash') || take('Enter') || take('NumpadEnter') };
}
function prompts(b){
  const out = [];
  if(G.mission && G.mission.prompt){ const p = G.mission.prompt(b); if(p) out.push(p); }
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver && near(b, m.giver, 1.6)) out.push({ label:`[E] ${m.title}`, act:() => startMission(m), mission:true });
  for(const a of ACTS){ if(near(b, a.at, a.r||1.3)){ const l = a.label(b); if(l) out.push({ label:l, act:() => a.act(b) }); } }
  // bags on platform
  if(!b.carry){ const bag = G.bags.find(g => !g.holder && Math.hypot(g.x-b.x,g.y-b.y) < 1); if(bag) out.push({ label: bag.heavy ? '[E] Lift trunk (needs both)' : '[E] Pick up bag', act:() => { bag.holder = b; b.carry = bag; } }); }
  else if(b.carry.kind === 'bag' && !near(b,P.taxi,1.7)) out.push({ label:'[E] Put bag down', act:() => dropCarry(b) });
  // balloons to tourists
  if(b.balloons){ const p = G.peds.find(p => (p.sp==='tourist'||p.sp==='kid') && dist(p,b) < 1.3 && !p.bought); if(p) out.push({ label:'[E] "Balloon le lo!"', act:() => { p.bought = 1; b.balloons--; if(!b.balloons) b.carry = null; if(Math.random() < .75) earn(b,12,'A kid tugs at a parent\'s sleeve. Sold!'); else float(b,'Nahi chahiye','#ffb37a'); } }); }
  // gajra at red light
  const car = G.cars.find(c => c.stopped && !c.sold && sigState(c.L.ax)==='r' && (() => { const p = carXY(c); return Math.hypot(p.x-b.x,p.y-b.y) < c.len/2+.9; })());
  if(car) out.push({ label:'[E] "Gajra le lo, saab!"', act:() => sellGajra(b, car) });
  return out;
}
function sellGajra(b, car){
  car.sold = true; tire(b,2); b.visible = 4;
  const seen = G.cops.find(c => copSees(c,b));
  if(seen){ addHeat(1, `${seen.name} saw ${b.name} selling at the signal! Run or get fined.`); seen.chase = b; return; }
  if(Math.random() < (G.flags.signalKing ? .75 : .55)){ earn(b, Math.floor(rnd(10,26)), pick(['Window rolls down. "Ek gajra." Sold!','An aunty buys two, for her daughters.','The driver haggles, then pays full.'])); if(G.mission && G.mission.onSell) G.mission.onSell(b); }
  else float(b, pick(['Chal hat!','Window stays up.','"Nahi chahiye!"']), '#ffb37a');
}
function updateBro(b, dt){
  b.cd = Math.max(0, b.cd-dt); b.visible = Math.max(0, b.visible-dt);
  if(b.carry && ['ledger','packet'].includes(b.carry.kind)) b.visible = 1;
  if(b.knock > 0){ b.knock -= dt; b.moving = false; return; }
  const ctl = controls(b.id);
  b.prompts = prompts(b);
  if(!ctl){ b.moving = false; aiBrother(b, dt); return; }
  let { dx, dy, act } = ctl;
  if(dx || dy){
    if(b.polish){ b.polish = null; float(b,'Customer chala gaya','#ffb37a'); }
    let wx = dx+dy, wy = dy-dx; const l = Math.hypot(wx,wy); wx/=l; wy/=l;
    let sp = 3.0;
    if(b.carry){ sp = b.carry.heavy ? 1.5 : b.carry.kind==='bricks' ? 1.9 : 2.5; }
    if(b.carry && b.carry.heavy && dist(b,other(b)) > 1.8){ sp = 0; if(b.cd <= 0){ float(b,'Bhai, haath laga!','#ffd27a'); b.cd = 1.5; } }
    if(b.hunger <= 0) sp *= .55; if(b.energy <= 10) sp *= .7; if(G.rain) sp *= .9;
    tryMove(b, wx*sp*dt, wy*sp*dt);
    b.moving = sp > 0; b.anim += dt*11; b.fx = wx; b.fy = wy;
    tire(b, dt*.2*(b.carry?1.8:1)*(G.rain?1.3:1));
  } else b.moving = false;
  for(let k=G.bottles.length-1;k>=0;k--){ const t = G.bottles[k]; if(Math.hypot(t.x-b.x,t.y-b.y) < .5 && b.bottles < 15){ G.bottles.splice(k,1); b.bottles++; float(b,'+bottle','#9fd8ff'); } }
  if(b.polish) b.polish.t += dt;
  if(act){ const p = b.prompts[0]; if(p) p.act(); else float(b,'…','#ccc'); }
}



function bfsPath(from, to){
  const fx = Math.floor(from.x), fy = Math.floor(from.y), tx = Math.floor(to.x), ty = Math.floor(to.y);
  const ok = (x,y) => x>=0 && y>=0 && x<W && y<H && !block[y][x] && isWalkTile(x,y);
  const prev = new Int32Array(W*H).fill(-1); const q = [fy*W+fx]; prev[fy*W+fx] = fy*W+fx; let found = false;
  for(let qi=0; qi<q.length; qi++){ const c = q[qi], cx_ = c%W, cy_ = (c/W)|0; if(cx_===tx && cy_===ty){ found = true; break; }
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = cx_+dx, ny = cy_+dy; if(!ok(nx,ny) && !(nx===tx&&ny===ty)) continue; const n = ny*W+nx; if(prev[n] !== -1) continue; prev[n] = c; q.push(n); } }
  if(!found) return null; const out = []; let c = ty*W+tx; while(c !== fy*W+fx){ out.push({ x:c%W+.5, y:((c/W)|0)+.5 }); c = prev[c]; } return out.reverse();
}
function navTo(e, t, sp, dt){ // straight line when close/clear, BFS path otherwise
  if(dist(e,t) < 2.5) return moveToward(e, t, sp, dt);
  const key = Math.floor(t.x)+','+Math.floor(t.y);
  if(!e.nav || e.nav.key !== key || (e.nav.age += dt) > 1.5){ e.nav = { key, age:0, path: bfsPath(e,t) || [] }; }
  const P_ = e.nav.path; while(P_.length > 1 && dist(e,P_[0]) < .45) P_.shift();
  if(!P_.length) return moveToward(e, t, sp, dt);
  moveToward(e, P_.length > 1 ? P_[0] : t, sp, dt); return false;
}
/* ------------------------------------------------------------ SINGLE PLAYER: the AI brother */
function aiStatus(){ const M = G.mission; if(M && ['chor','tiffin','ledger'].includes(M.id)) return 'helping with mission';
  return G.waitBro ? 'waiting' : G.aiWork ? 'working (bottles)' : 'following'; }
function aiBrother(b, dt){
  const lead = bros[G.active], M = G.mission, go = (t, sp=2.9) => navTo(b, t, sp, dt);
  const follow = (gap=1.5) => { if(dist(b,lead) > gap){ go(lead, dist(b,lead) > 6 ? 3.2 : 2.7); if((b.stuck||0) > 2){ b.x = lead.x-.4; b.y = lead.y+.4; b.stuck = 0; } } };
  b.prompts = [];
  // --- mission assists
  if(M && M.phase >= 1){
    if(M.id === 'chor' && M.thief){ const T = M.thief, d = Math.max(.1, dist(T,lead));
      const cut = { x:T.x + (T.x-lead.x)/d*2.5, y:T.y + (T.y-lead.y)/d*2.5 }; go(free(cut.x,cut.y) && dist(b,T) > 2 ? cut : T, 3.25);
      if(b.aiT === undefined || (b.aiT -= dt) < 0){ b.aiT = 6; float(b, pick(['Idhar se, Bhaiya!','Main aage se gherta hoon!','Rok usko!']), '#ffd35a'); } return; }
    if(M.id === 'tiffin' && M.stops){ let best = null, bd = -1;
      M.stops.forEach((s2,i) => { if(!M.done[i]){ const dl = dist(s2,lead); if(dl > bd){ bd = dl; best = s2; } } });
      if(best && M.stops.filter((s2,i) => !M.done[i]).length > 1){ go(best, 3.0); return; } }
    if(M.id === 'packet'){ return; }
    if(M.id === 'ledger'){
      if(M.phase === 1){
        if(b.id === 1){ // AI Kabir runs the distraction once Arjun is close to the site
          const g = M.guard; if(dist(b,g) > 2.2) go({ x:g.x-1.6, y:g.y+1.4 }, 2.8);
          else if(M.distract <= 0 && dist(lead, P.siteDoor) < 9.5){ M.distract = 7; float(b, '"Dekho dekho! Bandar ka naach!"', '#ffe08a'); }
        } else { // AI Arjun sneaks in while the player's Kabir distracts
          if(M.distract > 1.5){ if(go(P.siteDoor, 3.0) || near(b,P.siteDoor,1.2)){ const pr = M.prompt(b); if(pr && /ledger/.test(pr.label)) pr.act(); } }
          else if(dist(b,P.siteDoor) < 6) go({ x:43, y:36 }, 2.5);
          else follow(2.5);
        }
        return; }
      if(M.phase === 2){ go(P.platform, 3.1); return; }
    }
  }
  if(G.waitBro) return;
  // --- protect: heavy trunk, night gang, police heat
  if(lead.carry && lead.carry.heavy){ follow(1.0); return; }
  if((hour() >= 20 && !G.hasRoom) || G.heat > 0){ follow(1.3); return; }
  // --- feed himself
  if(b.hunger < 25 && b.pocket >= 15){ const f = [P.vada,P.pani,P.pani2].reduce((a,c) => dist(c,b) < dist(a,b) ? c : a);
    if(near(b,f,1.2)){ const fee = f===P.vada ? 15 : 20; b.pocket -= fee; b.hunger = Math.min(100, b.hunger + (fee===15?35:20)); float(b,`-₹${fee} 😋`,'#ffb37a'); } else go(f); return; }
  // --- work mode: scavenge bottles, sell at the kabadiwala
  if(G.aiWork){
    if(b.bottles >= 8){ if(near(b,P.kabadi,1.5)){ const a = b.bottles*3; b.bottles = 0; earn(b, a, `${b.name} sold bottles on his own.`); } else go(P.kabadi, 2.6); return; }
    let bt = null, bd = 16; for(const x of G.bottles){ const d = dist(x,b); if(d < bd){ bd = d; bt = x; } }
    if(bt){ go(bt, 2.6); for(let k=G.bottles.length-1;k>=0;k--){ const t = G.bottles[k]; if(Math.hypot(t.x-b.x,t.y-b.y) < .5){ G.bottles.splice(k,1); b.bottles++; } } return; }
  }
  follow();
}

/* ------------------------------------------------------------ PAKYA (night gang) */
const pakya = { sp:'pakya', name:'Pakya', x:46.5, y:44.2, fx:0, fy:1, cd:0, flee:0 };
function updatePakya(dt){
  pakya.moving = false; pakya.cd = Math.max(0,pakya.cd-dt); pakya.flee = Math.max(0,pakya.flee-dt);
  const night = !G.hasRoom && hour() >= 20.5 && !(G.mission && G.mission.id==='ledger');
  if(!night){ moveToward(pakya, P.den, 2, dt); return; }
  let tgt = null, best = 99; bros.forEach(b => { if(b.pocket >= 25){ const d = dist(b,pakya); if(d < best){ best = d; tgt = b; } } });
  if(!tgt || pakya.cd > 0) return;
  if(pakya.flee > 0){ moveToward(pakya, P.den, 2.2, dt); return; }
  moveToward(pakya, tgt, 2.1, dt);
  if(best < .7){
    if(dist(tgt, other(tgt)) < 2){ pakya.flee = 4; pakya.cd = 8; float(pakya,'Do bhai saath hai… chhod.','#ff9a9a'); toast('Pakya sizes up both brothers standing together, and walks away.','Pakya'); G.bond = clamp(G.bond+2,0,100); }
    else { const t = Math.floor(tgt.pocket/2); tgt.pocket -= t; pakya.cd = 14; pakya.flee = 5; float(tgt,`-₹${t}`,'#ff6a5a'); toast(`Pakya caught ${tgt.name} alone: ₹${t} gone. "Raat ko akele mat ghoomna, chhote."`,'Pakya'); }
  }
}

/* ------------------------------------------------------------ GOALS / SLEEP */
const GOALS = [
  { amt:400, key:'school', title:'Kitaab', intro:'Meera Didi\'s platform school will take Kabir — uniform, books, slate: ₹400. Save it in the dabba.' },
  { amt:1000, key:'room', title:'Apni Kholi', intro:'Monsoon is coming; the tarp won\'t survive it. A kholi in Shanti Niwas: ₹1000 deposit.' },
];
function goal(){ return GOALS.find(g => !G.flags[g.key] && (g.key==='school' ? G.flags.chor : G.flags.gaana)); }
function checkGoals(){
  const g = goal(); if(!g || G.savings < g.amt) return;
  G.savings -= g.amt; G.flags[g.key] = true;
  if(g.key === 'school'){ G.school = true;
    say([{ who:'saree', title:'Kitaab — complete', text:'Kabir walks into Meera Didi\'s platform school in a shirt two sizes too big. Arjun watches from behind a pillar until the first train leaves. Then he goes back to work.\n\nThat evening Kabir writes his first word on a slate: "AAI".' },
         { who:'kabir', title:'Kabir', text:'"Bhaiya, Meera Didi says I learn fast. I\'m going to teach you too. Don\'t make that face."' }]); }
  if(g.key === 'room'){ G.hasRoom = true; HOME.s = 'b_kholi';
    say([{ who:'arjun', title:'Apni Kholi — complete', text:'A tin door. A bulb. A lock with two keys. Kabir sleeps the whole night without waking.\n\nNo more hafta to Pakya. Shanti Niwas has its own rules now.' }]); }
}
function sleep(forced){
  const lines = [];
  if(forced){ lines.push('Midnight. Too far from home. The brothers sleep on a bench at the station.');
    bros.forEach(b => { const l = Math.floor(b.pocket*.4); if(l){ b.pocket -= l; lines.push(`Someone went through ${b.name}'s pockets: −₹${l}.`); } b.energy = 60; }); }
  else { bros.forEach(b => b.energy = 100); lines.push(pick(['Under the tarp, Kabir talks about Aai until he falls asleep mid-sentence.','Arjun counts the dabba twice. Kabir pretends to be asleep and counts with him.','Rain on the tarp. Two brothers, back to back.'])); }
  if(!G.hasRoom){ const h = Math.min(G.savings, 20); G.savings -= h; if(h) lines.push(`Pakya's boys came for "footpath rent": −₹${h} from the dabba.`); }
  bros.forEach(b => { b.hunger = Math.max(0, b.hunger-15); b.polish = null; if(b.carry && !['ledger'].includes(b.carry.kind)) b.carry = null; b.balloons = 0; });
  G.bags = []; G.day++; G.minute = 6.5*60; G.heat = 0; G.tiffinJob = null;
  bros[0].x = 12.5; bros[0].y = 44.5; bros[1].x = 13.2; bros[1].y = 45.2;
  G.rain = G.flags.school && Math.random() < .4;
  if(G.rain) lines.push('Monsoon. The sky over Marine Drive is the colour of a bruise. Everything is slower in the rain.');
  if(G.day > 2 && Math.random() < .15){
    if(G.savings >= 40){ G.savings -= 40; lines.push('Kabir woke up burning with fever. Medicine from the chemist: −₹40.'); }
    else { bros[1].energy = 45; lines.push('Kabir has a fever and there isn\'t ₹40 for medicine. He insists on working anyway.'); }
  }
  spawnBottles(); save();
  say([{ who:'arjun', title:`Day ${G.day}`, text:lines.join('\n\n') }]);
}

/* ------------------------------------------------------------ SIDE: tiffin job & cricket */
function startTiffinJob(b){
  const t = pick([P.dalal, P.nariman, P.office2]);
  G.tiffinJob = { b, t, time:55 }; b.carry = { kind:'tiffin' };
  toast('Tukaram Kaka: "Dalal Chambers ya Nariman House: code dekh, time pe pahuncha!"', b.name);
}
function updateTiffinJob(dt){
  const J = G.tiffinJob; if(!J) return; J.time -= dt;
  if(near(J.b, J.t, 1.4)){ J.b.carry = null; const bonus = J.time > 20 ? 20 : 0; earn(J.b, 40+bonus, bonus ? 'Delivered early, tip from the babu!' : 'Tiffin delivered.'); G.tiffinJob = null; return; }
  if(J.time <= 0){ J.b.carry = null; toast('Too late. The babu ate canteen food and is furious. No pay.', J.b.name); G.tiffinJob = null; }
}
function startCricket(b){
  if(!spend(b,20)) return;
  G.cricketDay = G.day; G.cricket = { b, ball:0, balls:6, runs:0, t:0, phase:'run' };
  toast('Gully cricket! Bowler runs in… press interact when the ball is in the GOLD zone.', 'Maidan');
}
function updateCricket(dt){
  const C = G.cricket; if(!C) return; C.t += dt;
  const ctl = controls(C.b.id); const act = ctl && ctl.act;
  const p = C.t / 1.25; // ball travel 0..1
  if(act || p > 1.25){
    let r = 0; if(p > .72 && p < .86) r = pick([4,6,6]); else if(p > .6 && p < .95) r = pick([1,2,2,0]); else r = -1;
    if(r < 0){ float(C.b,'OUT!','#ff6a5a'); C.balls = Math.min(C.balls, C.ball+1); } else { C.runs += r; float(C.b, r===6?'SIXER!':r===4?'FOUR!':`${r}`, '#ffe08a'); }
    C.ball++; C.t = -.6;
    if(C.ball >= C.balls){ const win = C.runs >= 12; G.cricket = null;
      if(win){ earn(C.b, 20 + C.runs*3, `${C.runs} runs! The chawl boys pay up. Kabir is shouting commentary.`); G.bond = clamp(G.bond+5,0,100); }
      else toast(`${C.runs} runs. Lost the bet. Tomorrow, Bhaiya.`, C.b.name); }
  }
}

/* ------------------------------------------------------------ MISSIONS */
const NPCS = []; // mission-spawned actors
function actor(o){ const a = Object.assign({ fx:0, fy:1, moving:false, anim:0 }, o); NPCS.push(a); return a; }
const MISSIONS = [
  { id:'chor', title:'Chor! (Mission 1)', giver:Object.assign({ sp:'dabbawala', name:'Salim Chacha' }, P.vada, { x:4.5, y:14.6 }), need:() => true,
    start(M){ say([{ who:'kabir', title:'Chor!', text:'Kabir is showing Salim Chacha the only photo of Aai when a boy on the run snatches it, along with Kabir\'s ₹ tin, and bolts into the lanes.\n\n"BHAIYA! AAI KA PHOTO!"' }], () => {
        M.thief = actor({ sp:'kid', name:'Chikna', x:6, y:15.5 }); M.time = 80; M.phase = 1; }); },
    update(M,dt){ if(M.phase!==1) return; M.time -= dt; const T = M.thief;
      // flee: pick the reachable step that maximises distance from the nearest brother
      const nb = bros.reduce((a,b) => dist(b,T) < dist(a,T) ? b : a);
      if(!M.goal || dist(T,M.goal) < .4 || (T.stuck||0) > .4){ T.stuck = 0; let best = null, bs = -1;
        for(let i=0;i<14;i++){ const c = randomWalkable(); if(dist(c,T) > 8) continue; const s = dist(c,nb) - dist(c,T)*.3; if(s > bs){ bs = s; best = c; } } M.goal = best || randomWalkable(); }
      moveToward(T, M.goal, dist(nb,T) < 4 ? 3.05 : 2.2, dt);
      for(const b of bros) if(dist(b,T) < .75) return 'win';
      if(M.time <= 0) return 'fail'; },
    target:M => M.thief, objective:M => `Catch Chikna! ${Math.ceil(M.time||0)}s. Cut him off together.`,
    win(M){ say([{ who:'arjun', title:'Pakad liya!', text:'Arjun pins the boy to the wall. Chikna is maybe ten, all ribs and fear. He hands back the photo and the tin.\n\nArjun gives him ₹10 from it anyway. Kabir doesn\'t say anything. He just takes his brother\'s hand.' },
        { who:'kabir', title:'The photo', text:'On the back of Aai\'s photo, in her handwriting: a small sun, drawn the way she drew it on every letter home.\n\nKabir: "Bhaiya… I saw this same sun yesterday. On a dabbawala\'s tiffin."' }]); G.bond = clamp(G.bond+5,0,100); },
    reward:50 },
  { id:'tiffin', title:'Dabba Code (Mission 2)', giver:{ sp:'dabbawala', name:'Tukaram Kaka', x:45.6, y:16.2 }, need:() => G.flags.chor,
    start(M){ say([{ who:'dabbawala', title:'Tukaram Kaka', text:'"Forty years, two lakh tiffins, zero mistakes. You want to know what the colours mean? Then run like a dabbawala."\n\nDeliver 3 tiffins before the lunch hour ends: Dalal Chambers, Nariman House, and one going BACK to a chawl kitchen in Shanti Niwas.' }], () => {
        M.stops = [P.dalal, P.nariman, P.kitchen]; M.done = []; M.time = 150; M.phase = 1; bros.forEach(b => b.carry = { kind:'tiffin' }); }); },
    update(M,dt){ if(M.phase!==1) return; M.time -= dt;
      M.stops.forEach((s,i) => { if(!M.done[i] && bros.some(b => near(b,s,1.5))){ M.done[i] = true; toast(i===2 ? 'The chawl-kitchen tiffin. On its lid, in chalk: a small SUN.' : 'Tiffin delivered!', 'Dabba'); } });
      if(M.done.filter(Boolean).length === 3) return 'win'; if(M.time <= 0) return 'fail'; },
    target:M => M.stops && M.stops.find((s,i) => !M.done[i]), objective:M => `Deliver tiffins: ${M.done ? M.done.filter(Boolean).length : 0}/3 · ${Math.ceil(M.time||0)}s. Split up to be faster!`,
    win(){ bros.forEach(b => b.carry = null); G.flags.tiffin = true;
      say([{ who:'dabbawala', title:'Dabba Code', text:'"Not bad, chhote." Tukaram shows Kabir the code: colour for the station, number for the building, letter for the floor.\n\nThe sun isn\'t part of any code. "That one? Some cook in Shanti Niwas draws it. Shanta, she calls herself. Been doing it eight months."' },
           { who:'arjun', title:'Arjun', text:'"Lakhon log suraj banate hain, Chhotu." (Millions of people draw suns.)\n\nBut Arjun keeps looking at the chawl on the way home.\n\n(Tiffin runs unlocked at the station rack.)' },
           { who:'saree', title:'AAI — Interlude I', text:'4 AM. A woman named Shanta slips out of a chawl kitchen with something wrapped in a cloth. She hides it in a temple\'s donation box.\n\nFrom the overbridge, a boy is shouting train numbers at the sky: "Nine-forty-two Dadar Fast!"\n\nShe doesn\'t look back. She never looks back. It\'s how she\'s stayed alive.' }]); },
    reward:120 },
  { id:'signal', title:'Signal King (Mission 3)', giver:{ sp:'saree', name:'Phoolwali Ammi', x:24.5, y:32.6 }, need:() => G.flags.tiffin,
    start(M){ say([{ who:'saree', title:'Phoolwali Ammi', text:'"Mogra gajra, fresh. Sell 5 at the red lights and I\'ll make you my signal boy. But the havaldar\'s new this week, and hungry for fines. Stay out of his eyes (the cone)."' }], () => { M.sold = 0; M.time = 160; M.phase = 1; M.onSell = () => M.sold++; }); },
    update(M,dt){ if(M.phase!==1) return; M.time -= dt; if(M.sold >= 5) return 'win'; if(M.time <= 0) return 'fail'; },
    target:() => { const j = JUNCS.map(([x,y]) => ({x:x+1,y:y+1})); return j.reduce((a,c) => dist(c,bros[0]) < dist(a,bros[0]) ? c : a); },
    objective:M => `Sell gajra to cars at RED lights: ${M.sold||0}/5 · ${Math.ceil(M.time||0)}s · avoid police cones`,
    win(){ G.flags.signalKing = true; say([{ who:'saree', title:'Signal King', text:'"Shabaash. From today you get the good flowers first."\n\n(Gajra sales succeed more often.)\n\nMeera Didi, the teacher from the platform school, has been watching Kabir count change faster than the customers. She has an offer — check the dabba goal.' }]); },
    reward:80 },
  { id:'packet', title:'Pakya ka Kaam (optional)', giver:{ sp:'pakya', name:'Pakya', x:47.5, y:43.6 }, need:() => G.flags.signal && !G.flags.school && !G.flags.packetDone,
    start(M){ say([{ who:'pakya', title:'Pakya', text:'"School ke liye paise chahiye na? ₹300. One packet, to a taxi parked on Marine Drive. Don\'t open it. Don\'t get seen. And don\'t bring the chhota. Some things he shouldn\'t watch."\n\n(Arjun only. Kabir must stay more than 8 steps away. Carrying it makes you VISIBLE to police.)' }], () => {
        bros[0].carry = { kind:'packet' }; M.phase = 1; M.taxi = actor({ sp:'v_taxi_nx', vehicle:true, x:31, y:3.9, name:'' }); G.waitBro = true; }); },
    update(M){ if(M.phase!==1) return; if(M.failNow) return 'fail';
      if(dist(bros[0], bros[1]) < 8 && !M.seenByKabir){ M.seenByKabir = true; G.bond = clamp(G.bond-20,0,100); toast('Kabir saw you take something from Pakya. He doesn\'t ask. That\'s worse.','Bond −20'); }
      if(!bros[0].carry) return 'fail'; if(near(bros[0], M.taxi, 1.6)) return 'win'; },
    target:M => M.taxi, objective:() => 'Deliver the packet to the taxi on Marine Drive. Stay out of police cones.',
    win(M){ bros[0].carry = null; G.tookPacket = true; G.flags.packetDone = true; earn(bros[0], 300); addHeat(1); G.waitBro = false;
      say([{ who:'arjun', title:'₹300', text:'The taxi door opens three inches. A hand takes the packet. The door closes.\n\n₹300. More than a week of polish. Arjun feels sick in a way vada pav won\'t fix.\n\nPakya: "Dekha? Easy. There\'s always more work, Arjun."' }]); },
    fail(){ bros[0].carry = null; G.waitBro = false; }, reward:0 },
  { id:'gaana', title:'Aai ka Gaana (Mission 4)', giver:{ sp:'kabir', name:'Kabir hears a song…', x:26.5, y:34.5 }, need:() => G.flags.school,
    start(M){ say([{ who:'kabir', title:'Aai ka Gaana', text:'From somewhere in the market crowd: a lullaby. "Chanda mama door ke…" in exactly the wrong tune. The way only one person ever sang it.\n\nKabir goes white. "BHAIYA. That\'s AAI\'S song."\n\nA woman in a pink saree with a tiffin bag is walking away. Follow her. Don\'t lose her. Don\'t let her see you.' }], () => {
        M.w = actor({ sp:'saree', name:'?', x:27.5, y:35.5 }); M.path = [[27.5,38.5],[22.6,38.6],[22.6,26.6],[18.6,26.6],[18.6,40.5],[16.2,40.6],[16.2,45]]; M.i = 0; M.phase = 1; M.look = 6; M.lost = 0; }); },
    update(M,dt){ if(M.phase!==1) return; const w = M.w;
      M.look -= dt;
      if(M.look < 0){ w.moving = false; const ang = Math.atan2(w.fy, w.fx) + Math.PI; const lx = Math.cos(ang), ly = Math.sin(ang);
        for(const b of bros){ const d = dist(b,w); if(d < 4.5 && ((b.x-w.x)*lx + (b.y-w.y)*ly)/d > .55) { toast('She turned around and saw you. She vanished into the crowd.','Lost'); return 'fail'; } }
        w.lookDir = [lx,ly]; if(M.look < -2.2){ M.look = rnd(5,8); w.lookDir = null; } return; }
      const [tx,ty] = M.path[M.i]; if(moveToward(w, {x:tx,y:ty}, 1.35, dt)){ M.i++; if(M.i >= M.path.length) return 'win'; }
      const nd = Math.min(...bros.map(b => dist(b,w))); if(nd > 9){ M.lost += dt; if(M.lost > 4) return 'fail'; } else M.lost = 0; },
    target:M => M.w, objective:M => M.look < 0 ? 'She\'s looking back! Stay out of her sight!' : 'Tail the woman. Stay within 9 steps, don\'t let her see you.',
    win(M){ say([{ who:'saree', title:'The temple', text:'She goes into the small temple near Shanti Niwas. When the brothers reach the door, there is only the priest, and the smell of camphor.\n\nOn the donation box, in chalk: a small sun.' },
        { who:'arjun', title:'Arjun', text:'"Woh chor thi, Kabir. The guard said so. She ran. She LEFT us."\n\nKabir: "Then why is she still drawing the sun?"\n\nFor the first time, they walk home on opposite sides of the road.' },
        { who:'saree', title:'AAI — Interlude II', text:'In the chawl kitchen, Shanta stirs dal and sings, badly, the lullaby she sang to her sons.\n\nAcross the lane, a tall boy in a red shirt is polishing shoes. She doesn\'t recognise him. He doesn\'t hear her over the traffic.\n\n(Goal unlocked: Apni Kholi, ₹1000.)' }]); G.bond = clamp(G.bond-10,0,100); },
    reward:0 },
  { id:'ledger', title:'The Ledger (Mission 5 — HEIST)', giver:{ sp:'pakya', name:'Pakya', x:47.5, y:43.6 }, need:() => G.flags.room && hour() >= 19,
    start(M){ say([{ who:'pakya', title:'Pakya', text:'"Listen. I collect for Dada Bhau, Dada Bhau collects for SAWANT. Last night Sawant\'s men took a ledger out of that temple box. Handwritten. They\'re looking for the woman who wrote it. Shanta. Your Aai, na?"\n\n"It\'s in the site office. Tonight. One guard. The chhota distracts, you go in. Then RUN. Last local leaves Churchgate at midnight."' },
        { who:'kabir', title:'Plan', text:'Kabir: walk up to the guard and press interact to start a street act (he\'ll turn to watch you).\nArjun: sneak to the site office door while the guard looks away, and take the ledger.\nThen BOTH run to the train on platform 1.' }], () => {
        M.guard = actor({ sp:'havaldar', name:'Guard', x:46.5, y:34.2, fx:0, fy:-1 }); M.phase = 1; M.distract = 0; G.waitBro = false; }); },
    prompt(b){ const M = G.mission; if(!M || M.phase!==1) return null;
      if(b.id===1 && dist(b,M.guard) < 3) return { label:'[E] Street act! (distract guard)', act:() => { M.distract = 7; float(b,'"Dekho dekho! Bandar ka naach!"','#ffe08a'); } };
      if(b.id===0 && near(b,P.siteDoor,1.3)) return { label:'[E] Take the ledger', act:() => { if(guardSees(M,b)) { M.failNow = 'The guard saw you.'; return; } b.carry = { kind:'ledger' }; M.phase = 2; M.time = 75; addHeat(3, 'The alarm! Sawant\'s men and the police are on you. GET TO THE TRAIN!');
          G.train = { track:12.5, x:46.8, state:'halt', t:0 }; M.goons = [actor({ sp:'pakya', name:'Goon', x:52, y:36, fx:0, fy:1 }), actor({ sp:'boss', name:'Goon', x:43, y:27.5 })]; } };
      return null; },
    update(M,dt){ if(M.failNow) return 'fail';
      const g = M.guard;
      if(M.phase === 1){ M.distract -= dt;
        if(M.distract > 0){ g.fx = bros[1].x-g.x; g.fy = bros[1].y-g.y; const l = Math.hypot(g.fx,g.fy)||1; g.fx/=l; g.fy/=l; }
        else { M.sweep = (M.sweep||0) + dt*.9; g.fx = Math.cos(M.sweep); g.fy = -Math.abs(Math.sin(M.sweep)) - .2; const l = Math.hypot(g.fx,g.fy); g.fx/=l; g.fy/=l; }
        if(guardSees(M, bros[0]) && dist(bros[0],g) < 5){ M.failNow = 'The guard spotted Arjun.'; }
        return; }
      M.time -= dt;
      for(const o of M.goons){ const t = bros.reduce((a,b) => dist(b,o) < dist(a,o) ? b : a); moveToward(o, t, 2.45, dt); if(dist(o,t) < .6){ if(t.carry && t.carry.kind==='ledger'){ return 'fail'; } t.knock = 1; o.x -= 1; } }
      const holder = bros.find(b => b.carry && b.carry.kind==='ledger');
      if(!holder) return 'fail';
      if(bros.every(b => b.y > 12.9 && b.y < 16.9 && b.x > 46)) return 'win';
      if(M.time <= 0) return 'fail'; },
    target:M => M.phase===1 ? (bros[0] && P.siteDoor) : P.platform,
    objective:M => M.phase===1 ? (M.distract>0 ? `Guard distracted: ${Math.ceil(M.distract)}s. Arjun, GO!` : 'Kabir: distract the guard. Arjun: reach the site office unseen.') : `ESCAPE! Both brothers to the platform: ${Math.ceil(M.time)}s`,
    win(M){ G.train.state = 'out'; G.heat = 0; G.flags.ledger = true; bros.forEach(b => { if(b.carry && b.carry.kind==='ledger') b.carry = null; });
      say([{ who:'arjun', title:'Last local', text:'They jump into the moving compartment. Doors don\'t close on Mumbai locals, so the city roars in. Kabir is laughing and crying at the same time.\n\nArjun opens the ledger. Pages of numbers, names, cement grades, payments. Arjun can\'t read it.\n\nKabir can. Slowly. "D-H-A-M-A-N-G-A-O-N… D-A-M."' },
           { who:'saree', title:'AAI — Interlude III', text:'Two compartments down, a woman in a pink saree is also running from Sawant\'s men.\n\nIn the crush, a small boy\'s head rests against her arm for one station. Grant Road. Then the crowd moves.\n\nThe train goes on into the dark.' },
           { who:'boss', title:'A message', text:'At dawn, a message reaches the chawl: "Vikram Sawant would like to meet the brothers. Marine Drive. Alone. He knows where Shanta is."' }]); },
    reward:0 },
  { id:'vote', title:'Do Bhai (FINALE)', giver:{ sp:'boss', name:'Vikram Sawant', x:31.5, y:3.7 }, need:() => G.flags.ledger,
    start(M){ say([{ who:'boss', title:'Vikram Sawant', text:'He is smaller than his billboards. He buys them both cutting chai and doesn\'t drink his.\n\n"₹50 lakh. A flat in my new tower, the one you carried bricks for. Kabir in a real school. Your mother, safe, I promise. All for that little book."\n\n"Or you take it to a newspaper, and we\'ll see whose word this city believes. A builder\'s, or two footpath boys\'."' },
        { who:'arjun', title:'THE SECRET VOTE', text:'Each brother decides ALONE. Don\'t look at each other\'s choice.\n\nP1 (Arjun): press A = TAKE the deal, D = EXPOSE.\nP2 (Kabir): press ← = TAKE, → = EXPOSE.\n\n(Solo: you choose for Arjun. Kabir decides by your bond and choices.)' }], () => { G.scene = 'vote'; G.vote = { a:null, k:null }; }); },
    update(){}, target:() => null, objective:() => 'Decide.', reward:0 },
];
function missionAvailable(m){ return !G.mission && !G.flags[m.id] && m.need() && !G.card; }
function guardSees(M, b){ const g = M.guard, d = dist(g,b); if(d > 5.2) return false; if(d < 1) return true; return ((b.x-g.x)*g.fx + (b.y-g.y)*g.fy)/d > Math.cos(.6); }
function startMission(m){
  const M = { id:m.id, def:m, phase:0, prompt:m.prompt }; G.mission = M; m.start(M);
}
function updateMission(dt){
  const M = G.mission; if(!M || G.card) return;
  const r = M.def.update(M, dt);
  if(r === 'win'){ G.flags[M.id] = true; if(M.def.reward) earn(bros[0], M.def.reward, `Mission complete: +₹${M.def.reward}`); cleanupMission(); M.def.win(M); save(); }
  if(r === 'fail'){ const why = M.failNow || ''; if(M.def.fail) M.def.fail(M); cleanupMission();
    bros.forEach(b => { if(b.carry && ['tiffin','ledger','packet'].includes(b.carry.kind)) b.carry = null; });
    say([{ who:'arjun', title:'Mission failed', text:`${why} ${M.id==='chor' ? 'Chikna disappeared into the lanes.' : ''}\n\nThe city doesn't give second chances, but this prototype does. Find the marker again to retry.` }]); }
}
function cleanupMission(){ NPCS.length = 0; G.mission = null; }

/* ------------------------------------------------------------ ENDINGS */
function resolveVote(){
  const v = G.vote; const a = v.a, k = v.k;
  const E = {
    'EE':['"Do Bhai"', 'Kabir walks the ledger into the Free Press office. Arjun stands behind him the whole time, arms folded, like a wall.\n\nThree weeks later, SAWANT INFRA\'s tower stops at the 14th floor. Forever.\n\nThe journalist finds Shanta through the dabbawalas. At the chawl kitchen door, nobody says anything for a long time. Then Aai looks at Arjun and says, "You got tall," and Kabir starts the lullaby in the wrong tune, and all three of them are laughing.\n\nThat night Kabir teaches Arjun the first letter of his name.\n\n— TRUE ENDING —'],
    'TT':['"Malabar Hill"', 'The flat is on the 30th floor. The lift has music. Kabir has a blazer.\n\nSometimes Arjun stands at the glass and looks down at Marine Drive, where two small boys are sleeping under a blue tarp.\n\nSawant keeps his word about everything except one thing. They never hear about Shanta again.\n\n— ENDING 2 of 4 —'],
    'ET':['"Bhaiya"', 'Arjun takes the ledger to the press alone. The newspaper calls Sawant first.\n\nArjun spends two years in juvenile detention for "theft." Kabir lives in the flat and writes him a letter every week, in perfect handwriting.\n\nTen years later, advocate Kabir Pawar reopens the Dhamangaon dam case. The first witness he calls is a cook named Shanta.\n\n— ENDING 3 of 4 —'],
    'TE':['"Chhotu"', 'Nine years old, Kabir walks into a newspaper office alone with a ledger in his school bag.\n\nThe story runs. Sawant falls. Arjun has the money. Kabir won\'t speak to him.\n\nEvery day at 3 PM, a young man in a good shirt waits across the road from the platform school. Just to see him come out.\n\n— ENDING 4 of 4 —'],
  }[a+k];
  G.scene = 'play'; G.flags.vote = true; G.ending = E[0]; cleanupMission();
  say([{ who: a==='E' && k==='E' ? 'saree' : a==='T' && k==='T' ? 'boss' : a==='E' ? 'arjun' : 'kabir', title:`Arjun chose ${a==='E'?'EXPOSE':'TAKE'}. Kabir chose ${k==='E'?'EXPOSE':'TAKE'}.`, text:'' },
       { who:'arjun', title:E[0], text:E[1] + '\n\nThank you for playing the Do Bhai prototype. Free roam continues.' }]);
}

/* ------------------------------------------------------------ SAVE */
function save(){ try{ localStorage.setItem('dobhai_save', JSON.stringify({ G:{ day:G.day, minute:G.minute, savings:G.savings, bond:G.bond, flags:G.flags, hasRoom:G.hasRoom, school:G.school, bricks:G.bricks, tookPacket:G.tookPacket, mode:G.mode }, bros:bros.map(b => ({ pocket:b.pocket, hunger:b.hunger, energy:b.energy })) })); }catch(e){} }
function load(){ try{ const s = JSON.parse(localStorage.getItem('dobhai_save')); if(!s) return false; Object.assign(G, s.G); s.bros.forEach((d,i) => Object.assign(bros[i], d)); if(G.hasRoom) HOME.s = 'b_kholi'; return true; }catch(e){ return false; } }

/* ------------------------------------------------------------ MAIN UPDATE */
function begin(mode, cont){
  G.mode = mode; G.scene = 'play'; spawnPeds(); spawnCops(); spawnBottles();
  for(const L of LANES) for(let i=0;i<3;i++) spawnCar(L, rnd(0, L.ax==='x'?W:H));
  if(cont && load()){ G.mode = mode; toast(`Welcome back. Day ${G.day}.`); return; }
  say([{ who:'kabir', title:'DO BHAI — The Invisible City', text:'Three months ago the Dhamangaon dam broke and the river took the village.\n\nArjun (15) and Kabir (9) got off the train at Churchgate with ₹300 and the address of the bungalow where Aai worked as a cook. The guard there said: "Woh chor thi. Bhaag gayi." (She was a thief. She ran.)\n\nNow home is a blue tarp behind Shanti Niwas chawl, a steel dabba for savings, and each other.' },
       { who:'arjun', title:'How the city works', text:'• Nobody sees street kids. Police only notice you when you do something VISIBLE: selling at signals, carrying contraband. Get noticed and you get ★ heat.\n• Work: boot polish (platform), coolie bags (train → taxi stand), gajra at RED lights, bottles → kabadi, bricks at the site, balloons on the beach, gully cricket at the maidan.\n• Eat and drink chai or you collapse. Deposit money at HOME. Pakya robs a brother he finds ALONE at night.\n• Gold ◆ markers are STORY MISSIONS. Follow the arrow and the minimap.' },
       ...(mode==='solo' ? [{ who:'kabir', title:'Single player', text:'You play Arjun. Kabir is your AI partner. He follows you, helps lift heavy trunks, sticks close at night, cuts off thieves, splits deliveries, and runs the distraction in the heist.\n\nQ: switch to playing Kabir  ·  F: tell him to wait / follow  ·  G: send him to collect bottles and earn on his own.' }] : []),
       { who:'dabbawala', title:'Mission 1', text:'Salim Chacha at the vada pav cart (north-west, by Marine Lines) wants to talk to Kabir. Gold marker ◆.' }]);
}
function update(dt){
  if(G.scene === 'title'){
    if(!ready()) return;
    if(take('Digit1')||take('Numpad1')) begin('solo'); if(take('Digit2')||take('Numpad2')||take('Enter')) begin('coop');
    if(take('KeyC') && localStorage.getItem('dobhai_save')) begin(JSON.parse(localStorage.getItem('dobhai_save')).G.mode||'coop', true);
    return;
  }
  if(G.scene === 'vote'){
    const v = G.vote;
    if(!v.a){ if(take('KeyA')) v.a = 'T'; if(take('KeyD')) v.a = 'E'; }
    if(G.mode==='coop' && !v.k){ if(take('ArrowLeft')) v.k = 'T'; if(take('ArrowRight')) v.k = 'E'; }
    if(G.mode==='solo' && v.a && !v.k) v.k = G.bond >= 60 ? 'E' : (G.tookPacket ? 'T' : 'E');
    if(v.a && v.k){ v.t = (v.t||0) + dt; if(v.t > 1.5) resolveVote(); }
    return;
  }
  if(G.card){ if(take('Enter')||take('Space')||take('KeyE')||take('NumpadEnter')||take('Slash')){ const f = G.card.then; G.card = G.cards.shift() || null; if(f) f(); } return; }
  if(take('KeyP')) G.paused = !G.paused; if(G.paused) return;
  if(G.mode==='solo' && take('KeyQ')){ G.active = 1-G.active; toast(`Now playing as ${bros[G.active].name}.`); }
  if(G.mode==='solo' && take('KeyG')){ G.aiWork = !G.aiWork; G.waitBro = false; toast(G.aiWork ? `${other(bros[G.active]).name} goes off collecting bottles. "Shaam ko milte hain, Bhaiya!"` : `${other(bros[G.active]).name} sticks with you again.`); }
  if(G.mode==='solo' && take('KeyF')){ G.waitBro = !G.waitBro; toast(G.waitBro ? `${other(bros[G.active]).name} will wait here.` : `${other(bros[G.active]).name} follows you.`); }

  G.minute += dt*3.2; if(G.minute >= 24*60){ sleep(true); return; }
  updateTraffic(dt); updateTrain(dt);
  bros.forEach(b => { const ai = G.mode==='solo' && b.id !== G.active; b.hunger = Math.max(0, b.hunger - dt*.32*(ai?.5:1)); if(b.hunger <= 0) tire(b, dt*.5); });
  if(!G.cricket) bros.forEach(b => updateBro(b, dt)); else updateCricket(dt);
  bros.forEach(b => { if(b.carry && b.carry.kind==='bag'){ b.carry.x = b.x; b.carry.y = b.y; } });
  for(const b of bros) if(b.energy <= 0 && b.knock <= 0){
    const l = Math.floor(b.pocket/2); b.pocket -= l; b.energy = 40; b.x = 12.5; b.y = 44.5; if(b.carry && b.carry.kind==='bag') dropCarry(b);
    G.minute = Math.min(G.minute+90, 23.9*60);
    say([{ who:b.sp, title:`${b.name} collapsed`, text:`Hunger and exhaustion. ${other(b).name} half-carried ${b.name} home.${l?` ₹${l} fell out somewhere.`:''}\n\nEat. Drink chai. The city doesn't wait, and it doesn't care if you fall.` }]);
  }
  updatePeds(dt); updateCops(dt); updatePakya(dt); updateTiffinJob(dt); updateMission(dt);
  // heat decay when nobody is chasing
  if(G.heat > 0){ const chased = G.cops.some(c => c.chase); G.heatT = chased ? 0 : G.heatT + dt; if(G.heatT > 9){ G.heat--; G.heatT = 0; if(!G.heat) toast('Lost them. Back to being invisible.', '☆'); } }
  if(G.bottles.length < 8 && Math.random() < dt*.2) spawnBottles();
  G.toasts.forEach(t => t.t -= dt); G.toasts = G.toasts.filter(t => t.t > 0);
  G.floats.forEach(f => { f.t -= dt; f.z += dt*.8; }); G.floats = G.floats.filter(f => f.t > 0);
  if(G.rain){ G.drops = G.drops || []; while(G.drops.length < 260) G.drops.push({ x:Math.random(), y:Math.random(), s:rnd(.6,1) }); }
}

/* ------------------------------------------------------------ RENDER */
let floorCv = null; const FOX = H*32+40, FOY = 40;
function buildFloor(){
  floorCv = document.createElement('canvas'); floorCv.width = (W+H)*32+80; floorCv.height = (W+H)*16+120;
  const f = floorCv.getContext('2d');
  for(let s=0;s<W+H;s++) for(let y=0;y<H;y++){ const x = s-y; if(x<0||x>=W) continue;
    const t = tile[y][x], m = MAN[t], im = IMG[t]; if(!m || !im) continue; const [sx,sy] = iso(x,y,0);
    f.drawImage(im, FOX+sx-m.ax/2, FOY+sy-m.ay/2, m.w/2, m.h/2); }
  // painted decals: taxi stand, polish spot
  const deco = (x,y,col,txt) => { const [sx,sy] = iso(x,y,0); f.save(); f.translate(FOX+sx, FOY+sy); f.scale(1,.5); f.rotate(Math.PI/4); f.fillStyle = col; f.fillRect(-22,-22,44,44); f.restore(); if(txt){ f.font = '700 10px system-ui'; f.textAlign='center'; f.fillStyle='#1d1d1d'; f.fillText(txt, FOX+sx, FOY+sy+4); } };
  deco(43.5,20.5,'rgba(242,196,24,.9)','TAXI'); deco(44.5,20.5,'rgba(242,196,24,.9)','TAXI');
  deco(49.5,15,'rgba(110,60,30,.8)','POLISH');
}
let camX = 0, camY = 0, Z = 1;
const toScreen = (wx,wy) => [ VW/2 + (wx-camX)*Z, VH/2 + (wy-camY)*Z ];
function setWorld(){ cx.setTransform(DPR*Z,0,0,DPR*Z, DPR*(VW/2 - camX*Z), DPR*(VH/2 - camY*Z)); }
function setScreen(){ cx.setTransform(DPR,0,0,DPR,0,0); }
function txt(s,x,y,size,col,align='left',bold=false,shadow=false){ cx.font = `${bold?'700 ':''}${size}px system-ui,sans-serif`; cx.textAlign = align;
  if(shadow){ cx.fillStyle = 'rgba(0,0,0,.65)'; cx.fillText(s,x+1,y+1); } cx.fillStyle = col; cx.fillText(s,x,y); }
function rr(x,y,w,h,r){ cx.beginPath(); cx.moveTo(x+r,y); cx.arcTo(x+w,y,x+w,y+h,r); cx.arcTo(x+w,y+h,x,y+h,r); cx.arcTo(x,y+h,x,y,r); cx.arcTo(x,y,x+w,y,r); cx.closePath(); }

function charSprite(e, name){
  const d = dirName(e.fx||0, e.fy||1); const carry = e.carry && e.sp && (e.sp==='arjun'||e.sp==='kabir') && !['balloons'].includes(e.carry.kind);
  const step = e.moving ? (Math.sin(e.anim||0) > 0 ? 1 : 2) : 0;
  const pose = carry ? (step ? 'c'+step : 'ci') : (step ? 'w'+step : 'idle');
  return `c_${name}_${d}_${pose}`;
}
const CARRY_SPR = { bag:'i_bag', tiffin:'i_tiffin', bricks:'i_bricks', balloons:'i_balloons', packet:'i_packet', ledger:'i_ledger' };
function drawChar(e, name, label, lcol){
  if(e.vehicle){ spr(e.sp, e.x, e.y); return; }
  const s = charSprite(e, name); if(!spr(s, e.x, e.y)) spr(`c_${name}_py_idle`, e.x, e.y);
  const h = e.h || 1.3;
  if(e.carry){ const k = e.carry.kind==='bag' ? (e.carry.heavy?'i_trunk':'i_bag') : CARRY_SPR[e.carry.kind];
    if(e.carry.kind==='balloons') spr(k, e.x+.25, e.y+.25, h*.55); else spr(k, e.x, e.y, h+.08); }
  if(label){ const [sx,sy] = iso(e.x,e.y,h+.55); txt(label, sx, sy, 11, lcol||'#fff', 'center', true, true); }
}
function coneOnGround(e, range, half, col){
  const a = Math.atan2(e.fy, e.fx); cx.beginPath(); const [ox,oy] = iso(e.x,e.y); cx.moveTo(ox,oy);
  for(let i=0;i<=12;i++){ const t = a - half + 2*half*i/12; const [px,py] = iso(e.x+Math.cos(t)*range, e.y+Math.sin(t)*range); cx.lineTo(px,py); }
  cx.closePath(); cx.fillStyle = col; cx.fill();
}
function drawMarker(p, col, label, t){
  const [sx,sy] = iso(p.x,p.y,0); const pulse = 1 + Math.sin(t*4)*.12;
  cx.save(); cx.translate(sx,sy); cx.scale(1,.5); cx.strokeStyle = col; cx.lineWidth = 3; cx.beginPath(); cx.arc(0,0,22*pulse,0,7); cx.stroke(); cx.restore();
  const bob = Math.sin(t*3)*4; cx.fillStyle = col; cx.beginPath(); cx.moveTo(sx, sy-78+bob); cx.lineTo(sx+11, sy-64+bob); cx.lineTo(sx, sy-50+bob); cx.lineTo(sx-11, sy-64+bob); cx.closePath(); cx.fill();
  cx.strokeStyle = '#3a1a00'; cx.lineWidth = 2; cx.stroke();
  if(label) txt(label, sx, sy-84+bob, 12, col, 'center', true, true);
}

function render(t){
  setScreen(); cx.fillStyle = '#16120e'; cx.fillRect(0,0,VW,VH);
  if(G.scene === 'title'){ drawTitle(t); return; }
  if(!floorCv) buildFloor();
  // camera
  const mx = (bros[0].x+bros[1].x)/2, my = (bros[0].y+bros[1].y)/2;
  const [tx,ty] = iso(mx,my,.6); camX += (tx-camX)*.1; camY += (ty-camY)*.1;
  const dsx = Math.abs((bros[0].x-bros[0].y)-(bros[1].x-bros[1].y))*32, dsy = Math.abs((bros[0].x+bros[0].y)-(bros[1].x+bros[1].y))*16;
  const fit = (G.mode==='coop' && !G.waitBro) ? Math.min((VW-260)/(dsx+1), (VH-260)/(dsy+1)) : 9;
  const zt = clamp(Math.min(G.zoomUser||1, fit), .42, 1.6); Z += (zt-Z)*.08;
  setWorld();
  cx.drawImage(floorCv, -FOX, -FOY);
  // water shimmer
  const tt = t;
  cx.strokeStyle = 'rgba(255,255,255,.18)'; cx.lineWidth = 1.5;
  for(let x=0;x<W;x+=1){ for(let y=0;y<3;y++){ if(tile[y][x]!=='t_water') continue; const o = Math.sin(tt*1.5+x*.9+y*1.7)*.2; const [ax,ay] = iso(x+.2+o,y+.5); const [bx,by] = iso(x+.6+o,y+.5); cx.beginPath(); cx.moveTo(ax,ay); cx.lineTo(bx,by); cx.stroke(); } }
  // bottles, ground items
  for(const b of G.bottles){ const [sx,sy] = iso(b.x,b.y); cx.fillStyle = '#7fd0ff'; cx.save(); cx.translate(sx,sy-3); cx.rotate(.9); cx.fillRect(-2,-6,4,10); cx.restore(); }
  // police vision cones
  for(const c of G.cops) coneOnGround(c, isNight()?4.5:6.5, .75, G.heat>0 ? 'rgba(255,60,60,.16)' : 'rgba(120,170,255,.13)');
  const M = G.mission;
  if(M && M.guard) coneOnGround(M.guard, 5.2, .6, M.distract>0 ? 'rgba(255,220,120,.12)' : 'rgba(255,60,60,.22)');
  if(M && M.w && M.w.lookDir){ coneOnGround({x:M.w.x,y:M.w.y,fx:M.w.lookDir[0],fy:M.w.lookDir[1]}, 4.5, .99, 'rgba(255,120,200,.22)'); }
  // markers
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver) drawMarker(m.giver, '#ffc83a', m.title.split(' (')[0], t);
  if(M){ const tg = M.def.target(M); if(tg) drawMarker(tg, '#4ade80', '', t); }
  if(G.tiffinJob) drawMarker(G.tiffinJob.t, '#4ade80', `${Math.ceil(G.tiffinJob.time)}s`, t);

  // ---------- depth-sorted drawables
  const D = []; const view = { x0:camX - VW/2/Z - 300, x1:camX + VW/2/Z + 300, y0:camY - VH/2/Z - 500, y1:camY + VH/2/Z + 300 };
  const onScreen = (x,y) => { const [sx,sy] = iso(x,y); return sx > view.x0 && sx < view.x1 && sy > view.y0 && sy < view.y1; };
  for(const s of STATICS){ if(!onScreen(s.x+s.w/2, s.y+s.d/2)) continue;
    let name = s.s; if(s.sig) name = 'p_signal_' + sigState(s.sig);
    D.push({ x0:s.x0, y0:s.y0, x1:s.x1, y1:s.y1, draw:() => spr(name, s.x, s.y), night: MAN[name] && MAN[name].night ? () => spr(name, s.x, s.y, 0, 1, '_n') : null }); }
  const ent = (e, f) => D.push({ x0:e.x-.25, y0:e.y-.25, x1:e.x+.25, y1:e.y+.25, draw:f });
  for(const c of G.cars){ const p = carXY(c); if(!onScreen(p.x,p.y)) continue; const dn = c.L.ax==='x' ? (c.L.d>0?'px':'nx') : (c.L.d>0?'py':'ny');
    const hx = c.L.ax==='x' ? c.len/2 : .4, hy = c.L.ax==='x' ? .4 : c.len/2;
    D.push({ x0:p.x-hx, y0:p.y-hy, x1:p.x+hx, y1:p.y+hy, draw:() => { spr(`${c.k.s}_${dn}`, p.x, p.y);
      if(c.stopped && sigState(c.L.ax)==='r' && !c.sold){ const [sx,sy] = iso(p.x,p.y,1.4); txt('🌼', sx, sy, 13, '#fff', 'center'); } } }); }
  if(G.train){ const T = G.train; for(let i=0;i<2;i++){ const x = T.x + i*4.1 + 2; if(x-2 > W+1) continue; D.push({ x0:x-2, y0:T.track-.5, x1:x+2, y1:T.track+.5, draw:() => spr('v_train_px', x, T.track) }); } }
  for(const g of G.bags) if(!g.holder){ if(onScreen(g.x,g.y)) ent(g, () => { spr(g.heavy?'i_trunk':'i_bag', g.x, g.y); if(g.heavy){ const [sx,sy] = iso(g.x,g.y,.7); txt('2P', sx, sy, 10, '#ffe08a', 'center', true, true); } }); }
  for(const p of G.peds) if(onScreen(p.x,p.y)) ent(p, () => drawChar(p, p.sp));
  for(const c of G.cops) if(onScreen(c.x,c.y)) ent(c, () => drawChar(c, 'havaldar', c.chase ? '!! Havaldar' : '', c.chase ? '#ff6a5a' : '#cfe0ff'));
  if(onScreen(pakya.x,pakya.y)) ent(pakya, () => drawChar(pakya, 'pakya', 'Pakya', '#ff9a9a'));
  for(const n of NPCS) ent(n, () => drawChar(n, n.sp, n.name, '#ffe8b0'));
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver && m.giver.sp !== 'kabir') ent(m.giver, () => drawChar(Object.assign({fx:0,fy:1}, m.giver), m.giver.sp, m.giver.name, '#ffc83a'));
  bros.forEach(b => ent(b, () => drawChar(b, b.sp)));
  D.sort((a,b) => { if(a.x1 <= b.x0 + .01 || a.y1 <= b.y0 + .01) return -1; if(b.x1 <= a.x0 + .01 || b.y1 <= a.y0 + .01) return 1; return (a.x0+a.x1+a.y0+a.y1) - (b.x0+b.x1+b.y0+b.y1); });
  D.forEach(d => d.draw());
  // x-ray: brothers always visible through buildings
  bros.forEach(b => { cx.globalAlpha = .4; spr(charSprite(b, b.sp), b.x, b.y); cx.globalAlpha = 1; });
  // labels, prompts, polish bars
  bros.forEach(b => {
    const [sx,sy] = iso(b.x,b.y,b.h+.6); const ctrl = G.mode==='coop' || G.active===b.id;
    txt(`${b.tag} ${b.name}${b.visible>0 || G.heat>0 ? ' 👁' : ''}`, sx, sy, 12, ctrl ? b.col : 'rgba(255,255,255,.55)', 'center', true, true);
    if(b.prompts && b.prompts[0] && ctrl && !G.card){ const l = b.prompts[0].label; cx.font = '700 12px system-ui'; const w = cx.measureText(l).width + 14;
      cx.fillStyle = b.prompts[0].mission ? 'rgba(120,70,0,.9)' : 'rgba(15,10,6,.82)'; rr(sx-w/2, sy-36, w, 20, 6); cx.fill(); txt(l, sx, sy-22, 12, '#fff3da', 'center', true); }
    if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2, w = 80, x0 = sx-w/2, y0 = sy-50;
      cx.fillStyle = 'rgba(0,0,0,.75)'; cx.fillRect(x0-2,y0-2,w+4,13); cx.fillStyle = '#d4a017'; cx.fillRect(x0+w*.38,y0,w*.24,9); cx.fillStyle = '#fff'; cx.fillRect(x0+w*p-1.5,y0-3,3,15); }
    if(b.bottles){ txt(`🍾${b.bottles}`, sx+34, sy+16, 11, '#9fd8ff', 'left', true, true); }
    if(b.balloons){ txt(`🎈${b.balloons}`, sx+34, sy+30, 11, '#ffb0d0', 'left', true, true); }
  });
  if(G.cricket){ const C = G.cricket, b = C.b, [sx,sy] = iso(b.x,b.y,b.h+1.2), p = clamp(C.t/1.25,0,1.25), w = 110;
    cx.fillStyle='rgba(0,0,0,.75)'; cx.fillRect(sx-w/2-2,sy-2,w+4,14); cx.fillStyle='#3ddc6a'; cx.fillRect(sx-w/2+w*.6,sy,w*.35,10); cx.fillStyle='#d4a017'; cx.fillRect(sx-w/2+w*.72,sy,w*.14,10);
    cx.fillStyle='#fff'; cx.beginPath(); cx.arc(sx-w/2+w*Math.min(p,1), sy+5, 5, 0, 7); cx.fill(); txt(`Ball ${C.ball+1}/${C.balls} · ${C.runs} runs (need 12)`, sx, sy-8, 12, '#fff', 'center', true, true); }
  for(const f of G.floats){ const [sx,sy] = iso(f.x,f.y,f.z+1); cx.globalAlpha = clamp(f.t,0,1); txt(f.text, sx, sy, 14, f.col, 'center', true, true); cx.globalAlpha = 1; }

  // ---------- lighting
  const h = hour(); let a = 0, col = '12,22,64';
  if(h < 7){ a = Math.min(.55, .3*(7-h)); col = '60,40,90'; } else if(h > 17.3 && h < 19.5){ a = (h-17.3)/2.2*.32; col = '140,60,20'; } else if(h >= 19.5){ a = Math.min(.6, .32+(h-19.5)*.07); }
  if(G.rain) a = Math.max(a, .22);
  setScreen();
  if(a > 0){ cx.fillStyle = `rgba(${col},${a})`; cx.fillRect(0,0,VW,VH); }
  if(isNight()){
    setWorld(); cx.globalCompositeOperation = 'lighter';
    for(const d of D) if(d.night){ cx.globalAlpha = .9; d.night(); }
    cx.globalAlpha = 1;
    for(const s of STATICS){ if(!s.lamp || !onScreen(s.x,s.y)) continue; const [sx,sy] = iso(s.x+.85,s.y+.5,0);
      const g = cx.createRadialGradient(sx,sy,4,sx,sy,120); g.addColorStop(0,'rgba(255,180,80,.32)'); g.addColorStop(1,'rgba(255,150,60,0)'); cx.fillStyle = g; cx.fillRect(sx-120,sy-120,240,240); }
    cx.globalCompositeOperation = 'source-over';
  }
  setScreen();
  if(G.rain){ cx.strokeStyle = 'rgba(190,210,255,.35)'; cx.lineWidth = 1; cx.beginPath();
    for(const d of G.drops){ d.y += .025*d.s; d.x -= .004; if(d.y > 1){ d.y = 0; d.x = Math.random(); } if(d.x < 0) d.x = 1; const X = d.x*VW, Y = d.y*VH; cx.moveTo(X,Y); cx.lineTo(X-4, Y+14*d.s); } cx.stroke(); }
  drawHUD(t);
  if(G.card) drawCard();
  if(G.scene === 'vote') drawVote(t);
  if(G.paused){ cx.fillStyle = 'rgba(0,0,0,.5)'; cx.fillRect(0,0,VW,VH); txt('PAUSED — P to resume', VW/2, VH/2, 28, '#fff', 'center', true); }
}

/* ------------------------------------------------------------ HUD */
let miniCv = null;
function buildMini(){
  miniCv = document.createElement('canvas'); const s = 4; miniCv.width = (W+H)*s; miniCv.height = (W+H)*s/2;
  const m = miniCv.getContext('2d'); const C = { t_water:'#2b6a8a', t_sand:'#e2c992', t_prom:'#d9ccb0', t_foot:'#b8a586', t_road:'#38373b', t_zebra_x:'#5a5a5e', t_zebra_y:'#5a5a5e', t_plat:'#a7a096', t_plat_edge:'#a7a096', t_track:'#5b4636', t_grass:'#6f8f43', t_dirt:'#8a6a48', t_court:'#9b8f7c' };
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ m.fillStyle = block[y][x] ? '#7a5240' : (C[tile[y][x]]||'#888'); const px = (x-y)*s/2 + H*s/2, py = (x+y)*s/4;
    m.beginPath(); m.moveTo(px,py); m.lineTo(px+s/2,py+s/4); m.lineTo(px,py+s/2); m.lineTo(px-s/2,py+s/4); m.closePath(); m.fill(); }
}
function drawMinimap(t){
  if(!miniCv) buildMini(); const R = 82, cxm = VW-R-16, cym = VH-R-16, s = 4;
  const mx = (bros[0].x+bros[1].x)/2, my = (bros[0].y+bros[1].y)/2;
  const mp = (x,y) => [ cxm + ((x-y) - (mx-my))*s/2*1.4, cym + ((x+y) - (mx+my))*s/4*1.4 ];
  cx.save(); cx.beginPath(); cx.arc(cxm,cym,R,0,7); cx.fillStyle = 'rgba(10,8,6,.85)'; cx.fill(); cx.clip();
  cx.globalAlpha = .9; const [ox,oy] = mp(0,0); cx.drawImage(miniCv, ox - H*s/2*1.4, oy, miniCv.width*1.4, miniCv.height*1.4); cx.globalAlpha = 1;
  const dot = (x,y,c,r=4) => { const [px,py] = mp(x,y); cx.fillStyle = c; cx.beginPath(); cx.arc(px,py,r,0,7); cx.fill(); };
  for(const c of G.cops) dot(c.x,c.y, c.chase ? (Math.sin(t*10)>0?'#ff3030':'#3070ff') : '#6aa0ff', 3);
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver) dot(m.giver.x, m.giver.y, '#ffc83a', 5);
  if(G.mission){ const tg = G.mission.def.target(G.mission); if(tg) dot(tg.x,tg.y,'#4ade80',5); }
  if(G.tiffinJob) dot(G.tiffinJob.t.x, G.tiffinJob.t.y, '#4ade80', 5);
  dot(P.home.x,P.home.y,'#ffffff',3);
  bros.forEach(b => dot(b.x,b.y,b.col,4));
  cx.restore(); cx.strokeStyle = '#d9b26a'; cx.lineWidth = 3; cx.beginPath(); cx.arc(cxm,cym,R,0,7); cx.stroke();
  txt('N', cxm - R*.7, cym - R*.62, 11, '#d9b26a', 'center', true);
}
function bar(x,y,w,v,col,label){ cx.fillStyle = 'rgba(0,0,0,.45)'; rr(x,y,w,8,4); cx.fill(); cx.fillStyle = col; rr(x,y,Math.max(4,w*v/100),8,4); cx.fill(); txt(label,x,y-3,10,'#e8dcc8'); }
function drawHUD(t){
  const panel = (b, x) => { cx.fillStyle = 'rgba(18,12,8,.75)'; rr(x,12,214,86,10); cx.fill();
    txt(`${b.tag} ${b.name}`, x+12, 31, 15, b.col, 'left', true); txt(`₹${b.pocket}`, x+202, 31, 15, '#9ff07a', 'right', true);
    bar(x+12, 50, 190, b.hunger, b.hunger<25?'#ff5a4a':'#e8963a', 'Hunger'); bar(x+12, 76, 190, b.energy, b.energy<25?'#ff5a4a':'#4ab0e8', 'Energy');
    if(b.visible>0 || G.heat>0) txt('👁 VISIBLE', x+202, 92, 10, '#ff9a7a', 'right', true);
    if(G.mode==='solo') txt(b.id===G.active ? 'YOU' : 'AI · ' + aiStatus(), x+12, 92, 10, b.id===G.active ? '#9ff07a' : '#9fd8ff', 'left', true); };
  panel(bros[0], 12); panel(bros[1], VW-226);
  const cw = 320, x0 = VW/2-cw/2; cx.fillStyle = 'rgba(18,12,8,.75)'; rr(x0,12,cw,86,10); cx.fill();
  txt(`Day ${G.day} · ${fmtTime(G.minute)}${G.rain?' · 🌧':''}`, VW/2, 33, 16, '#fff3da', 'center', true);
  txt(`Dabba ₹${G.savings}`, VW/2-70, 56, 14, '#9ff07a', 'center', true);
  txt(`Bond ${G.bond}`, VW/2+70, 56, 14, '#ff9ad0', 'center', true);
  let stars = ''; for(let i=0;i<3;i++) stars += i < G.heat ? '★' : '☆';
  txt(stars, VW/2, 82, 20, G.heat ? (Math.sin(t*8)>0?'#ff4a3a':'#ffd04a') : 'rgba(255,255,255,.25)', 'center', true);
  // objective panel
  const g = goal(); const lines = [];
  if(G.mission) lines.push(['◆ ' + G.mission.def.title, '#ffc83a'], [G.mission.def.objective(G.mission), '#fff3da']);
  else { const m = MISSIONS.find(m => !G.flags[m.id] && m.need()); if(m) lines.push(['◆ Next: ' + m.title, '#ffc83a'], [`Find ${m.giver.name} (gold marker on the minimap).`, '#e8dcc8']);
    else { const nm = MISSIONS.find(m => !G.flags[m.id]); if(nm && nm.id==='ledger' && G.flags.room) lines.push(['◆ ' + nm.title, '#ffc83a'], ['Pakya waits at his corner after 7 PM.', '#e8dcc8']); } }
  if(g) lines.push([`Dabba goal: ₹${G.savings}/${g.amt} — ${g.title}`, '#9ff07a']);
  if(G.tiffinJob) lines.push([`Tiffin run: ${Math.ceil(G.tiffinJob.time)}s`, '#4ade80']);
  if(G.ending) lines.push([`Ending reached: ${G.ending}`, '#ff9ad0']);
  if(lines.length){ const w = 360, hgt = 14 + lines.length*19; cx.fillStyle = 'rgba(18,12,8,.75)'; rr(12,108,w,hgt,10); cx.fill();
    lines.forEach(([s,c],i) => { cx.save(); cx.beginPath(); cx.rect(12,108,w-8,hgt); cx.clip(); txt(s, 24, 128+i*19, 13, c, 'left', i===0); cx.restore(); }); }
  // off-screen target arrow
  const tg = G.mission ? G.mission.def.target(G.mission) : G.tiffinJob ? G.tiffinJob.t : (MISSIONS.find(m => missionAvailable(m)) || {}).giver;
  if(tg){ const [wx,wy] = iso(tg.x,tg.y); const [sx,sy] = toScreen(wx,wy);
    if(sx < 30 || sy < 30 || sx > VW-30 || sy > VH-30){ const ang = Math.atan2(sy-VH/2, sx-VW/2); const ex = VW/2 + Math.cos(ang)*(Math.min(VW,VH)/2-60), ey = VH/2 + Math.sin(ang)*(Math.min(VW,VH)/2-60);
      cx.save(); cx.translate(ex,ey); cx.rotate(ang); cx.fillStyle = G.mission||G.tiffinJob ? '#4ade80' : '#ffc83a'; cx.beginPath(); cx.moveTo(18,0); cx.lineTo(-10,-12); cx.lineTo(-4,0); cx.lineTo(-10,12); cx.closePath(); cx.fill(); cx.restore(); } }
  drawMinimap(t);
  let y = VH - 28;
  for(let i=G.toasts.length-1;i>=0;i--){ const tt = G.toasts[i]; const s = (tt.who?`${tt.who}: `:'') + tt.text; cx.font = '14px system-ui';
    const w = Math.min(VW-260, cx.measureText(s).width+24); cx.globalAlpha = clamp(tt.t,0,1); cx.fillStyle = 'rgba(18,12,8,.82)'; rr(VW/2-w/2, y-20, w, 28, 8); cx.fill();
    cx.save(); cx.beginPath(); cx.rect(VW/2-w/2, y-20, w, 28); cx.clip(); txt(s, VW/2, y-1, 14, '#f6ead2', 'center'); cx.restore(); cx.globalAlpha = 1; y -= 34; }
  const help = G.mode==='coop' ? 'P1 WASD+E · P2 Arrows + / or Enter · wheel zoom · P pause' : 'WASD/Arrows + E · Q swap brother · F wait/follow · G send brother to work · wheel zoom · P pause';
  txt(help, 14, VH-12, 11, 'rgba(255,240,210,.55)');
}
function wrap(s, maxW){ const out = []; s.split('\n').forEach(par => { if(!par){ out.push(''); return; } let line = '';
  par.split(' ').forEach(w => { const tst = line ? line+' '+w : w; if(cx.measureText(tst).width > maxW){ out.push(line); line = w; } else line = tst; }); out.push(line); }); return out; }
function drawPortrait(name, x, y, scale){ const m = MAN[`c_${name}_py_idle`], im = IMG[`c_${name}_py_idle`]; if(!m || !im) return; cx.drawImage(im, x - m.ax/2*scale, y - m.ay/2*scale, m.w/2*scale, m.h/2*scale); }
function drawCard(){
  cx.fillStyle = 'rgba(8,5,3,.72)'; cx.fillRect(0,0,VW,VH);
  const w = Math.min(760, VW-40); cx.font = '16px Georgia,serif'; const lines = wrap(G.card.text, w-230);
  const h = Math.max(260, 120 + lines.length*23); const x = VW/2-w/2, y = VH/2-h/2;
  cx.fillStyle = '#f3e6cc'; rr(x,y,w,h,14); cx.fill(); cx.strokeStyle = '#b5562c'; cx.lineWidth = 3; rr(x+6,y+6,w-12,h-12,10); cx.stroke();
  cx.fillStyle = '#e2cfa6'; rr(x+18, y+18, 160, h-36, 10); cx.fill();
  if(G.card.who && G.card.who.startsWith('c_')===false) drawPortrait(G.card.who, x+98, y+h-50, 2.6);
  txt(G.card.title, x+200, y+48, 22, '#7a2a14', 'left', true);
  cx.font = '16px Georgia,serif'; cx.fillStyle = '#2c1e12'; cx.textAlign = 'left'; lines.forEach((l,i) => cx.fillText(l, x+200, y+82+i*23));
  txt('Enter / Space / E ▸', x+w-24, y+h-18, 12, '#8a5a3c', 'right');
}
function drawVote(t){
  cx.fillStyle = 'rgba(5,3,2,.88)'; cx.fillRect(0,0,VW,VH); const v = G.vote;
  txt('THE SECRET VOTE', VW/2, VH*.18, 42, '#ffc83a', 'center', true);
  txt('Marine Drive, dawn. Sawant waits. Each brother decides alone.', VW/2, VH*.18+40, 16, '#e8dcc8', 'center');
  const box = (x, b, chosen, keysTxt) => { cx.fillStyle = 'rgba(40,26,16,.95)'; rr(x-170, VH*.32, 340, 300, 14); cx.fill(); drawPortrait(b.sp, x, VH*.32+210, 2.2);
    txt(`${b.tag} ${b.name}`, x, VH*.32+240, 20, b.col, 'center', true);
    txt(chosen ? '🔒 DECIDED' : keysTxt, x, VH*.32+275, 16, chosen ? '#9ff07a' : '#fff', 'center', true); };
  box(VW/2-200, bros[0], v.a, 'A = TAKE   ·   D = EXPOSE'); box(VW/2+200, bros[1], v.k, G.mode==='solo' ? '(decides by your bond)' : '← = TAKE   ·   → = EXPOSE');
  if(v.a && v.k) txt('…', VW/2, VH*.32+340, 40, '#fff', 'center', true);
}
function drawTitle(t){
  const g = cx.createLinearGradient(0,0,0,VH); g.addColorStop(0,'#f28a3a'); g.addColorStop(.55,'#b8442c'); g.addColorStop(1,'#2a1410'); cx.fillStyle = g; cx.fillRect(0,0,VW,VH);
  cx.fillStyle = '#ffd27a'; cx.beginPath(); cx.arc(VW/2, VH*.64, 130, Math.PI, 0); cx.fill();
  const sk = ['b_tower','b_deco_a','b_chawl_a','b_station','b_deco_c','b_site','b_deco_b','b_tower'];
  if(ready()){ let x = -60; sk.forEach((s,i) => { const m = MAN[s], im = IMG[s]; if(!m) return; const sc = .55; cx.globalAlpha = .95; cx.filter = 'brightness(0.25) sepia(0.6)'; cx.drawImage(im, x, VH*.64 - m.h*sc/2 + 30, m.w*sc/2, m.h*sc/2); cx.filter = 'none'; x += m.w*sc/2 - 40; }); cx.globalAlpha = 1; }
  cx.fillStyle = '#120806'; cx.fillRect(0, VH*.64+20, VW, VH);
  if(ready()){ drawPortrait('arjun', VW/2-30, VH*.64+18, 1.6); drawPortrait('kabir', VW/2+28, VH*.64+18, 1.6); }
  txt('DO BHAI', VW/2, VH*.2, Math.min(100, VW/8), '#fff3da', 'center', true);
  txt('The Invisible City', VW/2, VH*.2+46, 26, '#ffe0a8', 'center');
  txt('Nobody in this city sees two street kids. That is exactly why they can see everything.', VW/2, VH*.2+80, 15, 'rgba(255,240,210,.85)', 'center');
  if(!ready()){ txt(`Loading Blender-rendered city… ${loaded}/${total}`, VW/2, VH*.84, 16, '#fff', 'center', true); return; }
  const blink = Math.sin(t*3) > -.3;
  txt('1 — Single Player     ·     2 / Enter — Local Co-op' + (localStorage.getItem('dobhai_save') ? '     ·     C — Continue' : ''), VW/2, VH*.84, 18, blink ? '#fff' : 'rgba(255,255,255,.6)', 'center', true);
  txt('Single player: you are Arjun, Kabir is an AI partner who helps in missions and works on his own (Q swaps).   Co-op: P1 WASD + E, P2 Arrows + /', VW/2, VH*.84+30, 13, 'rgba(255,240,210,.75)', 'center');
}

/* ------------------------------------------------------------ LOOP */
let last = performance.now();
function frame(now){ const dt = Math.min(.05, (now-last)/1000); last = now; update(dt); render(now/1000); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__DB = { G, bros, MISSIONS, P, block, STATICS, startMission, blocked };
