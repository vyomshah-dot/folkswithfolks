/* =====================================================================
   DO BHAI — The Invisible City  |  prototype v0.2
   Isometric co-op story game. Sprites are rendered from Blender (see /blender).
   P1 Arjun : WASD + E      P2 Kabir : Arrows + / (or Enter)
   Solo     : WASD/Arrows + E,  Q swap brother,  F tell brother to wait/follow
   ===================================================================== */
'use strict';
const cv = document.getElementById('c'), cx = cv.getContext('2d');
const IS_TOUCH = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
let VW, VH, DPR, RVW, RVH, UIS = 1, uiS = 1;
function resize(){ DPR = Math.min(IS_TOUCH ? 1.75 : 2, devicePixelRatio||1); RVW = VW = innerWidth; RVH = VH = innerHeight; cv.width = VW*DPR; cv.height = VH*DPR;
  UIS = Math.max(.68, Math.min(1, RVW/1280, RVH/720)); }
function uiOn(){ uiS = UIS; VW = RVW/UIS; VH = RVH/UIS; }
function uiOff(){ uiS = 1; VW = RVW; VH = RVH; }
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
const W = 112, H = 96;                 // v0.6: four times the original city
const VR = [20,38,66,92], HR = [5,24,50,74];   // two-lane avenues (left / top tile of each)
const tile = [...Array(H)].map(() => Array(W).fill('t_foot'));
const block = [...Array(H)].map(() => Array(W).fill(false));
const fill = (x0,y0,x1,y1,t) => { for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) tile[y][x] = t; };
fill(0,0,W,3,'t_water'); fill(0,1,14,5,'t_sand'); fill(14,3,W,5,'t_prom'); fill(0,0,14,1,'t_water');
fill(0,90,W,92,'t_prom'); fill(0,92,W,H,'t_water');
for(const h of HR) fill(0,h,W,h+2,'t_road');
for(const v of VR) fill(v,5,v+2,90,'t_road');
for(const jx of VR) for(const jy of HR){
  for(const y of [jy-1,jy+2]) if(y > 6 && y < 90){ tile[y][jx]='t_zebra_x'; tile[y][jx+1]='t_zebra_x'; }
  for(const x of [jx-1,jx+2]){ tile[jy][x]='t_zebra_y'; tile[jy+1][x]='t_zebra_y'; } }
// station
fill(46,12,62,13,'t_track'); fill(46,17,62,18,'t_track'); fill(46,13,56,17,'t_plat'); fill(46,13,56,14,'t_plat_edge');
fill(41,27,56,41,'t_dirt');
// new districts: ground (never paves over an avenue)
const soil = (x0,y0,x1,y1,t) => { for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) if(!/road|zebra/.test(tile[y][x])) tile[y][x] = t; };
soil(0,52,20,74,'t_court'); soil(22,52,38,74,'t_court'); soil(40,54,66,72,'t_dirt'); soil(68,54,92,72,'t_grass'); soil(94,52,W,90,'t_dirt');
soil(68,8,92,23,'t_grass'); soil(94,8,W,23,'t_sand'); soil(0,78,20,92,'t_sand'); soil(23,78,37,89,'t_grass'); soil(9,28,18,37,'t_court'); soil(23,40,37,47,'t_grass');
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
// ---------------- v0.6 districts
const lampAt = (x,y) => place('p_lamp',x-.5,y-.5,1,1,false,{lamp:true});
const onStreet = (x,y,w,d) => { for(let yy=Math.floor(y);yy<Math.ceil(y+d);yy++) for(let xx=Math.floor(x);xx<Math.ceil(x+w);xx++) if(!tile[yy] || !tile[yy][xx] || /road|zebra|track|water/.test(tile[yy][xx]) || block[yy][xx]) return true; return false; };
const put = (n,x,y,w,d,solid=true) => onStreet(x,y,w,d) ? null : place(n,x,y,w,d,solid);
// C/a + C/b — Marine Lines east side
put('b_deco_b',57,8,3.5,3.5); put('b_deco_c',57,19,4,3.2); put('b_office',62,19,3,2.5); put('b_deco_a',58,28,4,3); put('b_shops',58,34,4,2.4); put('b_chawl_b',58,39,6.5,3); put('b_office',62,44,3,2.5); put('b_deco_b',42,45,3.5,3.4);
// Kumbharwada — potters' lanes (tight, two tiles wide: scooters fit, jeeps suffer)
for(let gy=0;gy<5;gy++) for(let gx=0;gx<5;gx++){ const k = (gx*7+gy*5)%6; if(gx===2 && gy===2) continue; put(k===0 ? 'b_kiln' : k%2 ? 'b_hut_a' : 'b_hut_b', .6+gx*3.9, 53+gy*4.1, k===0 ? 3 : 2, k===0 ? 2.2 : 2.2); }
for(let gy=0;gy<5;gy++) for(let gx=0;gx<3;gx++){ if(gx===1 && gy>=1 && gy<=2) continue; const k = (gx*5+gy*3)%5; put(k===2 ? 'b_kiln' : k%2 ? 'b_hut_b' : 'b_hut_a', 23+gx*5, 53+gy*4.1, k===2 ? 3 : 2, 2.2); }
put('b_dargah',27.5,57,3,3); put('s_chai',9,62.5,1,1.3); put('p_tap',11,61.5,1,1,false); put('p_ganpati',9.2,65,2,2);
// Girangaon — the dead mills
put('b_mill',42,55,6,4); put('b_mill',52,55,6,4); put('b_mill',42,64,6,4); put('b_chawl_a',52,65,6.5,3); put('b_chawl_b',52,61,6.5,3); put('p_handcart',49.5,60,2,1); put('p_bricks',60,57,1,1); put('p_bricks',61,57,1,1); put('b_hut_a',61,66,2,2.2); put('b_container',60,61.5,4,2.6);
// Chitra Nagari — film city
put('b_studio',69,55,5,4.7); put('b_studio',77,55,5,4.7); put('b_studio',85,55,5,4.7); put('b_studio',69,64,5,4.7); put('b_bungalow',78,65,5,4); put('p_hoarding',86,66,3,.8,false); put('p_hoarding',76,61.6,3,.8,false);
// Malabar Hill — Sawant country
put('b_bungalow',76,10,5,4); put('b_tower',69,9,3,3.6); put('b_tower',86,9,3,3.6); put('b_deco_c',70,17,4,3.4); put('b_deco_b',84,17,3.5,3.5);
for(const [x,y] of [[74,9],[74,14],[83,9],[83,14],[75,18],[78,20],[81,18],[90,15],[69,14]]) put('p_gulmohar',x,y,1,1);
// Koliwada — the fishing village that was here first
put('b_lighthouse',107,8,2,2); for(const [x,y] of [[95,9],[99,9],[103,10],[95,18],[99,18.4],[103,18],[107,18]]) put((x+y)%2 ? 'b_hut_a' : 'b_hut_b',x,y,2,2.2);
for(const [x,y] of [[96,13],[100,14],[104,14.4],[108,13]]) put('p_boat',x,y,3,1.2); for(const [x,y] of [[98,12],[110,11],[94.4,15]]) put('p_palm',x,y,1,1);
// Dadar — church, garage, bazaar
put('b_church',69,28,3,4); put('b_garage',78,28,4,3.3); put('b_shops',69,35,4,2.4); put('b_shops',74,35,4,2.4); put('b_shops',69,40,4,2.4); put('b_deco_a',85,28,4,3); put('b_deco_c',86,34,4,3.4); put('b_chawl_a',84,41,6.5,3); put('b_deco_b',75,42,3.5,3.4);
put('s_flower',74,40,1,1); put('s_flower',75,40,1,1); put('s_vada',79,36,1,1); put('s_chai',81,36,1,1.3); put('s_panipuri',80,40,1,1); put('p_gulmohar',74,31,1,1); put('p_gulmohar',82,46,1,1);
// Glass City — new money
for(const [x,y] of [[95,28],[101,28],[107,28],[95,36],[107,36],[101,43],[95,44]]) put('b_tower',x,y,3,3.6); put('b_office',101,36,3,2.5); put('b_office',107,44,3,2.5); put('p_hoarding',100,33.4,3,.8,false);
// Mazgaon docks
for(const [x,y] of [[95,54],[100,54],[105,54],[95,60],[105,61],[100,66],[95,78],[100,79],[106,78],[95,84]]) put('b_container',x,y,4,2.6);
put('b_crane',101,59,3,3); put('b_crane',106,67,3,3); put('b_crane',101,85,3,3); put('b_crane',107,84,3,3);
// south: beach, maidan, chawls, more mills
for(const [x,y] of [[2,79],[7,81],[12,79],[16,82],[4,86],[14,87]]) put('p_palm',x,y,1,1); put('s_balloon',9,84,1,1); put('p_boat',2,89,3,1.2); put('p_boat',11,88.6,3,1.2); put('s_panipuri',18,79,1,1); put('s_vada',6,78.3,1,1);
place('p_stumps',30,84,1,1,false); for(const [x,y] of [[23,79],[36,79],[23,88],[36,88]]) put('p_gulmohar',x,y,1,1);
put('b_chawl_a',41,78,6.5,3); put('b_chawl_b',50,78,6.5,3); put('b_deco_a',59,78,4,3); put('b_hut_b',42,84,2,2.2); put('b_hut_a',46,84,2,2.2); put('b_hut_b',50,84,2,2.2); put('b_temple',57,84,2,2); put('b_shops',60,84,4,2.4);
put('b_mill',69,78,6,4); put('b_mill',80,78,6,4); put('b_shops',69,85,4,2.4); put('b_deco_c',78,85,4,3.4); put('b_deco_b',86,85,3.5,3.5);
// street lamps and signs along every new avenue
for(const h of HR) for(let x=6;x<W;x+=8) if((h > 24 || x > 55) && tile[h-1][x] && !/zebra|road/.test(tile[h-1][x]) && !block[h-1][x]) lampAt(x,h-.4);
for(const v of VR) for(let y=12;y<90;y+=9) if((v > 39 || y > 47) && !/zebra|road/.test(tile[y][v-1]) && !block[y][v-1]) lampAt(v-.4,y);
for(const [x,y] of [[9.4,31],[17.5,35],[13.6,40.6],[10,60],[18,66],[30,64],[50,62],[74,24.6],[84,49],[101,17]]) lampAt(x,y);
// signals at junction corners: pole A shows the x-road state, pole B the y-road state
const JUNCS = VR.flatMap(x => HR.map(y => [x,y]));
JUNCS.forEach(([jx,jy]) => { place('p_signal_g',jx-1.5,jy-1.5,1,1,false,{sig:'x'}); place('p_signal_g',jx+1.6,jy+1.6,1,1,false,{sig:'y'}); });

const blocked = (x,y) => { const tx = Math.floor(x), ty = Math.floor(y); return tx<0||ty<0||tx>=W||ty>=H || block[ty][tx] || !isWalkTile(tx,ty); };

/* ------------------------------------------------------------ POINTS OF INTEREST */
const P = {
  home:{x:10,y:44.4}, shop:{x:12.2,y:42.6}, vada:{x:3.5,y:14.4}, chai:{x:8.5,y:15.1}, chai2:{x:10.5,y:39.2}, pani:{x:30.5,y:14.4}, pani2:{x:28.5,y:33.4},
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
  mission:null, flags:{}, up:{}, waitBro:false, vote:null, ending:null, langarDay:{}, cricketDay:0, tiffinJob:null,
};
function mkBro(o){ return Object.assign({ x:0,y:0, pocket:0, hunger:85, energy:95, carry:null, bottles:0, balloons:0, polish:null,
  moving:false, anim:0, fx:0, fy:1, knock:0, cd:0, visible:0, stam:100, stamCd:0, dustT:0, hidden:false }, o); }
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
addEventListener('wheel', e => { if(window.CAM && CAM.mode !== 'iso') return; G.zoomUser = Math.max(.45, Math.min(1.6, (G.zoomUser||1) * (e.deltaY>0 ? .9 : 1.1))); }, { passive:true });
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
function earn(b, amt, why){ b.pocket += amt; float(b, `+₹${amt}`, '#9ff07a'); if(why) toast(why, b.name); AUD.sfx('coin'); emit('spark', b.x, b.y, 1.2, 10); }
function spend(b, amt){ if(b.pocket < amt){ float(b, 'Paisa nahi!', '#ff8a7a'); return false; } b.pocket -= amt; float(b, `-₹${amt}`, '#ffb37a'); AUD.sfx('spend'); return true; }
function tire(b, e){ b.energy = Math.max(0, b.energy - e); }
function dirName(fx,fy){ return Math.abs(fx) >= Math.abs(fy) ? (fx>0?'px':'nx') : (fy>0?'py':'ny'); }
function say(cards, then){ // cards: [{who,title,text}]
  G.cards.push(...cards.map((c,i) => Object.assign({}, c, i === cards.length-1 ? { then } : {})));
  if(!G.card) G.card = G.cards.shift();
}
function free(x,y,r=.22){ return !blocked(x-r,y-r) && !blocked(x+r,y-r) && !blocked(x-r,y+r) && !blocked(x+r,y+r); }
function tryMove(e, wx, wy){ let m = false; if(free(e.x+wx, e.y)){ e.x += wx; m = true; } if(free(e.x, e.y+wy)){ e.y += wy; m = true; } return m; }
function moveToward(e, t, sp, dt){ const d = Math.hypot(t.x-e.x, t.y-e.y); if(d < .05) return true;
  const s = Math.min(d, sp*dt); const ok = tryMove(e, (t.x-e.x)/d*s, (t.y-e.y)/d*s); if(ok) e.stuck = Math.max(0, (e.stuck||0) - dt*.5); e.fx = (t.x-e.x)/d; e.fy = (t.y-e.y)/d; e.moving = true; e.anim = (e.anim||0) + dt*9; if(!ok) e.stuck = (e.stuck||0)+dt; return false; }
function randomWalkable(filter){ for(let i=0;i<200;i++){ const x = Math.floor(rnd(0,W)), y = Math.floor(rnd(0,H)); if(!blocked(x+.5,y+.5) && !isRoad(x,y) && (!filter || filter(tile[y][x],x,y))) return { x:x+.5, y:y+.5 }; } return { x:12.5, y:44.5 }; }

/* ------------------------------------------------------------ NPC: pedestrians, police, specials */
const PED_TYPES = ['office','saree','dabbawala','kid','office','saree','tourist'];
function spawnPeds(){
  G.peds = [];
  for(let i=0;i<(IS_TOUCH?48:88);i++){ const sp = PED_TYPES[i % PED_TYPES.length]; const beach = sp==='tourist' || (sp==='kid' && i%2);
    const p = randomWalkable(beach ? (t => t==='t_sand' || t==='t_prom') : (t => t!=='t_sand'));
    G.peds.push({ sp, x:p.x, y:p.y, tgt:null, fx:0, fy:1, beach, wait:rnd(0,3), bought:0 }); }
}
function updatePeds(dt){
  for(const p of G.peds){
    p.moving = false; if(p.dive){ p.dive.t -= dt; tryMove(p, p.dive.x*dt*5.5, p.dive.y*dt*5.5); p.moving = true; p.anim = (p.anim||0) + dt*16; if(p.dive.t <= 0){ p.dive = null; p.wait = .8; p.tgt = null; } continue; }
    if(p.hail) { p.hail.t -= dt; if(p.hail.t <= 0) p.hail = null; continue; }
    if(p.wait > 0){ p.wait -= dt; continue; }
    if(!p.tgt || (p.stuck||0) > 1.2){
      p.stuck = 0; p.nav = null;
      for(let i=0;i<8 && !p.tgt;i++){ const c = randomWalkable(p.beach ? (t => t==='t_sand' || t==='t_prom') : (t => t!=='t_sand')); const d = Math.hypot(c.x-p.x, c.y-p.y); if(d > 3 && d < 34) p.tgt = c; }
      if(!p.tgt){ p.wait = rnd(.5,2); continue; }
    }
    if(navTo(p, p.tgt, p.sp==='kid' ? 1.6 : 1.25, dt)){ p.tgt = null; p.wait = rnd(1,6); }
    else if(p.nav && !p.nav.path.length && Math.hypot(p.tgt.x-p.x, p.tgt.y-p.y) > 2.6){ p.tgt = null; }   // unreachable target: pick another
  }
}
const COP_ROUTES = [
  [[19.5,8],[19.5,22.6],[22.5,22.6],[22.5,8]],
  [[22.5,26.6],[37.4,26.6],[37.4,39.3],[22.5,39.3]],
  [[15,4.2],[54,4.2]],
  [[40.5,22.6],[54,22.6],[54,19.5],[40.5,19.5]],
  [[68.5,26.6],[90.5,26.6],[90.5,48.5],[68.5,48.5]], [[22.6,52.5],[36.5,52.5]], [[68.5,52.5],[90.5,52.5],[90.5,73.4],[68.5,73.4]], [[94.6,49.4],[110,49.4]], [[40.5,76.5],[64.5,76.5]], [[70,23.4],[90,23.4]],
];
function spawnCops(){ G.cops = COP_ROUTES.map((r,i) => ({ sp:'havaldar', name:'Havaldar', x:r[0][0], y:r[0][1], route:r, wp:1, fx:1, fy:0, chase:null, cd:0, look:0 })); }
function copSees(c, b){
  if(b.hidden && dist(c,b) > 1.4) return false;
  const range = isNight() ? 4.5 : 6.5; const d = dist(c,b); if(d > range) return false; if(d < 1.2) return true;
  const dot = ((b.x-c.x)*c.fx + (b.y-c.y)*c.fy)/d; return dot > Math.cos(.75) && (!window.CITY || CITY.los(c,b));   // walls block sight
}
function updateCops(dt){
  for(const c of G.cops){
    c.cd = Math.max(0, c.cd-dt); c.moving = false; if(c.dive){ c.dive.t -= dt; tryMove(c, c.dive.x*dt*5.5, c.dive.y*dt*5.5); c.moving = true; if(c.dive.t <= 0) c.dive = null; continue; }
    const vis = bros.filter(b => !b.off && (b.visible > 0 || G.heat > 0) && copSees(c,b));
    if(G.heat > 0 && vis.length && c.cd <= 0){ c.chase = vis[0]; c.lost = 0; }
    if(c.chase){
      const b = c.chase; c.lost = (c.lost||0) + (copSees(c,b) ? -c.lost : dt);
      navTo(c, b, 2.3 + G.heat*.12, dt);
      if(dist(c,b) < .8 && c.cd <= 0 && !(b.ride && CITY.speed(b.ride) > 1.6)){ caught(b, c); c.chase = null; c.cd = 6; }
      if(c.lost > 4 || G.heat === 0) c.chase = null;
    } else {
      const [tx,ty] = c.route[c.wp]; if(navTo(c, {x:tx,y:ty}, 1.05, dt) || Math.hypot(tx-c.x,ty-c.y) < .3) c.wp = (c.wp+1) % c.route.length;
      if((c.stuck||0) > 3){ c.stuck = 0; c.wp = (c.wp+1) % c.route.length; c.nav = null; }
    }
  }
}
function addHeat(n, why){ G.heat = clamp(G.heat+n, 0, 5); G.heatT = 0; if(why) toast(why, '★'.repeat(G.heat)); AUD.sfx('whistle'); if(G.heat >= 3) AUD.sfx('siren'); shake(5); }
function caught(b, c){
  if(window.CITY && !(b.carry && ['ledger','packet'].includes(b.carry.kind))){ CITY.busted(b, c); return; }
  const fine = Math.min(b.pocket, Math.max(30, Math.floor(b.pocket*.5)));
  b.pocket -= fine; float(b, `-₹${fine}`, '#ff6a5a'); b.knock = 1.5; AUD.sfx('hit'); AUD.sfx('whistle'); shake(9); hitstop(.08);
  toast(`${c.name} grabbed ${b.name} by the collar. "Fine" of ₹${fine}.${b.carry && b.carry.kind==='ledger' ? ' The ledger is gone!' : ''}`, 'Pakda gaya');
  if(b.carry && (b.carry.kind === 'ledger' || b.carry.kind === 'packet')){ b.carry = null; if(G.mission) G.mission.failNow = 'Caught with it.'; }
  G.heat = Math.max(0, G.heat-2);
}

/* ------------------------------------------------------------ TRAFFIC */
const LANES = [ ...HR.flatMap(h => [{ax:'x',p:h+.5,d:1},{ax:'x',p:h+1.5,d:-1}]), ...VR.flatMap(v => [{ax:'y',p:v+.5,d:-1},{ax:'y',p:v+1.5,d:1}]) ];   // India drives on the left
const VKINDS = [ {s:'v_taxi',len:1.75,w:1},{s:'v_taxi',len:1.75,w:1},{s:'v_auto',len:1.2,w:1},{s:'v_auto',len:1.2,w:1},{s:'v_car',len:1.65,w:.8},{s:'v_bus',len:3.05,w:.5} ];
function spawnCar(L, at){
  const k = (() => { let r = Math.random()*VKINDS.reduce((s,v)=>s+v.w,0); for(const v of VKINDS){ r -= v.w; if(r<=0) return v; } return VKINDS[0]; })();
  const max = L.ax==='x' ? W : H; const lo = L.ax==='y' ? 7 : -10, hi = L.ax==='y' ? 90 : max+10; const pos = at !== undefined ? at : (L.d>0 ? lo : hi); if(G.cars.length > (IS_TOUCH ? 60 : 105)) return;
  if(G.cars.some(c => c.L===L && Math.abs(c.pos-pos) < 3.5)) return;
  G.cars.push({ L, k, pos, v: at!==undefined ? 2 : 3.5, max: rnd(3.2,4.4)*(k.s==='v_bus'?.8:1), len:k.len, sold:false });
}
function carXY(c){ return c.L.ax==='x' ? { x:c.pos, y:c.L.p } : { x:c.L.p, y:c.pos }; }
function sigState(ax){ return G.phase === ax ? (G.amber ? 'a' : 'g') : 'r'; }
function updateTraffic(dt){
  G.sigT += dt; const cyc = G.sigT % 32; G.phase = cyc < 16 ? 'x' : 'y'; G.amber = (cyc % 16) > 13;
  G.spawnT = (G.spawnT||0) - dt; if(G.spawnT <= 0){ G.spawnT = rnd(.12,.4); spawnCar(pick(LANES)); }
  for(const c of G.cars){
    const L = c.L; let limit = Infinity;
    for(const o of G.cars){ if(o===c || o.L!==L) continue; const ahead = (o.pos-c.pos)*L.d; if(ahead > 0) limit = Math.min(limit, ahead - (o.len+c.len)/2 - .45); }
    if(sigState(L.ax) !== 'g'){
      const front = c.pos + L.d*c.len/2;
      const jr = L.ax==='x' ? VR : HR;
      for(const j of jr){ const near = L.d>0 ? j - front : front - (j+2); if(near >= -.15 && near < 4) limit = Math.min(limit, near - .25); }
    }
    if(window.CITY) limit = Math.min(limit, CITY.laneLimit(c));
    // brothers/peds/cops standing in the lane make cars brake a little (they still hit you if fast)
    const target = limit < .5 || G.flood > .35 ? 0 : c.max;
    c.v += clamp(target - c.v, -12*dt, 2.6*dt); if(c.v < 0) c.v = 0;
    c.pos += L.d * Math.min(c.v*dt, Math.max(0, limit));
    c.stopped = c.v < .3; if(!c.stopped) c.sold = false;
    const p = carXY(c);
    for(const b of bros){ if(b.off || b.ride) continue;
      const along = L.ax==='x' ? b.x - p.x : b.y - p.y, across = L.ax==='x' ? b.y - p.y : b.x - p.x;
      if(Math.abs(across) < .5 && Math.abs(along) < c.len/2 + .15 && c.v > 1.2 && b.knock <= 0){
        b.knock = 1.3; tire(b, 22); if(L.ax==='x') b.y += across < 0 ? -.9 : .9; else b.x += across < 0 ? -.9 : .9;
        if(b.carry && !['ledger','packet','kabir'].includes(b.carry.kind)) dropCarry(b);
        float(b, 'DHAKKA!', '#ff6a5a'); AUD.sfx('hit'); shake(14); hitstop(.1); emit('dust', b.x, b.y, .1, 12); toast(`${b.name} got hit by ${c.k.s.slice(2)}. Watch the signal!`, 'Ouch'); AUD.bark(b.id ? 'b_k_wait' : 'b_a_ouch', undefined, undefined, 8);
      }
    }
  }
  G.cars = G.cars.filter(c => c.L.ax==='x' ? c.pos > -11 && c.pos < W+11 : c.pos > 6 && c.pos < 91);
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
  toast('Local aa gayi! Passengers want coolies. Bags on the platform.', 'Churchgate'); AUD.sfx('train',{ x:51, y:15 }); AUD.bark('b_pa', 51, 15, 60, { reach:22 });
}

/* ------------------------------------------------------------ INTERACTABLES (side jobs) */
const near = (b, p, r=1.3) => Math.hypot(b.x-p.x, b.y-p.y) < r;
const ACTS = [
  { at:P.polish, r:1.1, label:b => b.polish ? '[E] Stop brush in the gold!' : b.cd>0 ? null : '[E] Boot polish', act:polishAct },
  { at:P.vada, label:() => '[E] Vada pav ₹15', act:b => { if(spend(b,15)){ b.hunger = Math.min(100,b.hunger+35); toast('Salim Chacha: "Garam hai, phook ke kha."', b.name); } } },
  { at:P.chai, label:() => '[E] Cutting chai ₹10', act:chaiAct }, { at:P.chai2, label:() => '[E] Cutting chai ₹10', act:chaiAct },
  { at:P.pani, label:() => '[E] Pani puri ₹20', act:paniAct }, { at:P.pani2, label:() => '[E] Pani puri ₹20', act:paniAct },
  { at:P.kabadi, r:1.6, label:b => b.bottles ? `[E] Sell ${b.bottles} bottles` : null, act:b => { const a = b.bottles*3; b.bottles = 0; earn(b, a, 'Gafoor Bhai weighs them: ₹3 each. (Watch his thumb on the scale.)'); } },
  { at:P.shop, r:1.0, label:() => '[E] Upgrades (pay from the dabba)', act:() => openMenu('shop') },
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
  if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2; b.polish = null; const z = G.up && G.up.kit ? .12 : 0; const good = p > .38 - z && p < .62 + z;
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
  const pv = PADV[G.mode==='solo' ? 0 : i] || { x:0, y:0 };
  if(G.mode === 'solo'){
    if(i !== G.active) return null;
    return { dx:clamp((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+pv.x,-1,1), dy:clamp((keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+pv.y,-1,1),
             act: take('KeyE') || take('Space') || take('Slash') || take('Enter') || take('PadA0') || take('MouseL'), sprint: keys.ShiftLeft || keys.ShiftRight || keys.PadX0 || keys.MouseR };
  }
  if(i === 0) return { dx:clamp((keys.KeyD?1:0)-(keys.KeyA?1:0)+pv.x,-1,1), dy:clamp((keys.KeyS?1:0)-(keys.KeyW?1:0)+pv.y,-1,1), act: take('KeyE') || take('Space') || take('PadA0') || take('MouseL'), sprint: keys.ShiftLeft || keys.PadX0 || keys.MouseR };
  return { dx:clamp((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0)+pv.x,-1,1), dy:clamp((keys.ArrowDown?1:0)-(keys.ArrowUp?1:0)+pv.y,-1,1), act: take('Slash') || take('Enter') || take('NumpadEnter') || take('PadA1'), sprint: keys.ShiftRight || keys.PadX1 };
}
function prompts(b){
  const out = [];
  if(G.mission && G.mission.prompt){ const p = G.mission.prompt(b); if(p){ p.keep = true; out.push(p); } }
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
  return window.CITY ? CITY.extraPrompts(b, out) : out;
}
function sellGajra(b, car){
  car.sold = true; tire(b,2); b.visible = 4;
  const seen = G.cops.find(c => copSees(c,b));
  if(seen){ addHeat(1, `${seen.name} saw ${b.name} selling at the signal! Run or get fined.`); seen.chase = b; return; }
  if(Math.random() < (G.flags.signalKing ? .75 : .55)){ earn(b, Math.floor(rnd(10,26)), pick(['Window rolls down. "Ek gajra." Sold!','An aunty buys two, for her daughters.','The driver haggles, then pays full.'])); if(G.mission && G.mission.onSell) G.mission.onSell(b); }
  else float(b, pick(['Chal hat!','Window stays up.','"Nahi chahiye!"']), '#ffb37a');
}
function updateBro(b, dt){
  if(b.off){ b.prompts = []; return; }
  b.cd = Math.max(0, b.cd-dt); b.visible = Math.max(0, b.visible-dt);
  b.stamCd -= dt; if(b.stamCd <= 0) b.stam = Math.min(100, b.stam + dt*22);
  if(b.carry && ['ledger','packet'].includes(b.carry.kind)) b.visible = 1;
  if(b.knock > 0){ b.knock -= dt; b.moving = false; return; }
  if(b.ride){ b.stam = 100; if(b.ride.driver === b) CITY.drive(b, dt); else { b.prompts = []; if(G.mode==='coop' && (keys.Slash || keys.PadA1)) b.ride.horn = .15; } return; }
  const ctl = controls(b.id);
  b.prompts = prompts(b);
  if(!ctl){ b.moving = false; aiBrother(b, dt); return; }
  let { dx, dy, act } = ctl;
  if(dx || dy) b.clickT = null;
  if(!(dx || dy) && b.clickT){
    const T2 = b.clickT, sp = (b.carry ? 2.4 : 3.0) * (b.clickSprint && b.stam > 3 ? 1.6 : 1);
    if(b.clickSprint && b.stam > 3){ b.stam -= dt*(G.up && G.up.shoes ? 19 : 30); b.stamCd = .8; b.sprinting = true; }
    const reach = T2.act ? 1.15 : .3;
    b.anim += dt*sp*3.1 - dt*9;   // navTo adds dt*9; match keyboard cadence
    if(Math.hypot(T2.x-b.x, T2.y-b.y) < reach || navTo(b, T2, sp, dt)){ b.moving = false; b.clickT = null; if(T2.act){ b.prompts = prompts(b); if(b.prompts[0]) b.prompts[0].act(); } }
    else if((b.stuck||0) > 2){ b.clickT = null; b.stuck = 0; }
  }
  if(dx || dy){
    if(b.polish){ b.polish = null; float(b,'Customer chala gaya','#ffb37a'); }
    let wx = dx+dy, wy = dy-dx; if(window.R3 && R3.active()){ const m = R3.moveDir(dx, dy); wx = m.x; wy = m.y; } const l = Math.hypot(wx,wy) || 1; wx/=l; wy/=l;
    let sp = 3.0;
    if(b.carry){ sp = b.carry.heavy ? 1.5 : b.carry.kind==='bricks' ? 1.9 : 2.5; if(G.up && G.up.strap) sp *= 1.25; }
    if(b.carry && b.carry.heavy && dist(b,other(b)) > 1.8){ sp = 0; if(b.cd <= 0){ float(b,'Bhai, haath laga!','#ffd27a'); b.cd = 1.5; } }
    if(b.hunger <= 0) sp *= .55; if(b.energy <= 10) sp *= .7; if(G.rain) sp *= .9;
    b.sprinting = !!(ctl.sprint && b.stam > 3 && sp > 0 && !(b.carry && b.carry.heavy));
    if(b.sprinting){ sp *= 1.6; b.stam -= dt*(G.up && G.up.shoes ? 19 : 30); b.stamCd = .8; if(G.cops.some(c => dist(c,b) < 6)) b.visible = Math.max(b.visible, .7);
      if((b.dustT -= dt) < 0){ b.dustT = .07; emit('dust', b.x - wx*.2, b.y - wy*.2, .05, 2); } }
    tryMove(b, wx*sp*dt, wy*sp*dt);
    b.moving = sp > 0; b.anim += dt*sp*3.1; b.fx = wx; b.fy = wy;
    tire(b, dt*.2*(b.carry?1.8:1)*(G.rain?1.3:1));
  } else if(!b.clickT) { b.moving = false; b.sprinting = false; }
  b.hidden = !b.moving && !G.aai && !(b.carry && ['ledger','packet'].includes(b.carry.kind)) && G.peds.filter(p => dist(p,b) < 1.7).length >= 2;
  for(let k=G.bottles.length-1;k>=0;k--){ const t = G.bottles[k]; if(Math.hypot(t.x-b.x,t.y-b.y) < .5 && b.bottles < 15){ G.bottles.splice(k,1); b.bottles++; float(b,'+bottle','#9fd8ff'); AUD.sfx('pickup'); } }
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
  if(!e.nav || e.nav.key !== key || (e.stuck||0) > .5){ e.nav = { key, age:0, path: bfsPath(e,t) || [] }; if((e.stuck||0) > .5){ e.stuck += .3; } }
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
  if(!night){ navTo(pakya, P.den, 2, dt); return; }
  let tgt = null, best = 99; bros.forEach(b => { if(b.pocket >= 25){ const d = dist(b,pakya); if(d < best){ best = d; tgt = b; } } });
  if(!tgt || pakya.cd > 0) return;
  if(pakya.flee > 0){ navTo(pakya, P.den, 2.2, dt); return; }
  navTo(pakya, tgt, 2.1, dt);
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
    bros.forEach(b => { const l = G.up && G.up.lock ? 0 : Math.floor(b.pocket*.4); if(l){ b.pocket -= l; lines.push(`Someone went through ${b.name}'s pockets: −₹${l}.`); } b.energy = 60; }); }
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
  spawnBottles(); save(); banner('day', `DAY ${G.day}`, G.rain ? 'Monsoon' : pick(['Somvaar','Mangalvaar','Budhvaar','Guruvaar','Shukravaar','Shanivaar','Ravivaar']));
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
      navTo(T, M.goal, dist(nb,T) < 4 ? 3.05 : 2.2, dt);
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
      const [tx,ty] = M.path[M.i]; if(navTo(w, {x:tx,y:ty}, 1.35, dt) || Math.hypot(tx-w.x,ty-w.y) < .3){ M.i++; if(M.i >= M.path.length) return 'win'; }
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
      for(const o of M.goons){ const t = bros.reduce((a,b) => dist(b,o) < dist(a,o) ? b : a); navTo(o, t, 2.45, dt); if(dist(o,t) < .6){ if(t.carry && t.carry.kind==='ledger'){ return 'fail'; } t.knock = 1; o.x -= 1; } }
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
  const M = { id:m.id, def:m, phase:0, prompt:m.prompt }; G.mission = M; G.retryDef = null;
  banner('start', m.title.replace(/ \(.*\)/,''), m.title.match(/\((.*)\)/)?.[1] || ''); AUD.sfx('start'); m.start(M);
}
function updateMission(dt){
  const M = G.mission; if(!M || G.card) return;
  const r = M.def.update(M, dt);
  if(r === 'win'){ G.flags[M.id] = true; if(M.def.reward) earn(bros[0], M.def.reward); cleanupMission();
    banner('pass', 'MISSION PASSED', M.def.reward ? `+₹${M.def.reward}` : 'Respect +'); AUD.sfx('pass'); setTimeout(() => AUD.bark('b_k_yes', undefined, undefined, 5), 1500); emit('spark', bros[0].x, bros[0].y, 1.5, 40);
    setTimeout(() => M.def.win(M), 1400); save(); }
  if(r === 'fail'){ const why = M.failNow || (M.id==='chor' ? 'Chikna disappeared into the lanes.' : M.id==='gaana' ? 'You lost her.' : 'Out of time.'); if(M.def.fail) M.def.fail(M); cleanupMission();
    bros.forEach(b => { if(b.carry && ['tiffin','ledger','packet'].includes(b.carry.kind)) b.carry = null; });
    G.heat = 0; G.retryDef = M.def; banner('fail', 'MISSION FAILED', why); AUD.sfx('fail'); }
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
function save(){ try{ localStorage.setItem('dobhai_save', JSON.stringify({ G:{ day:G.day, minute:G.minute, savings:G.savings, bond:G.bond, flags:G.flags, up:G.up, hasRoom:G.hasRoom, school:G.school, bricks:G.bricks, tookPacket:G.tookPacket, mode:G.mode, stats:G.stats, xp:G.xp, suns:G.suns, known:G.known, raceWins:G.raceWins, fares:G.fares, streak:G.streak }, bros:bros.map(b => Object.assign({ pocket:b.pocket, hunger:b.hunger, energy:b.energy }, G.aai || b.off ? {} : { x:b.x, y:b.y })) })); }catch(e){} }
function load(){ try{ const s = JSON.parse(localStorage.getItem('dobhai_save')); if(!s) return false; Object.assign(G, s.G); s.bros.forEach((d,i) => Object.assign(bros[i], d)); G.up = G.up || {}; bros.forEach(b => { if(blocked(b.x,b.y)){ b.x = 12.5; b.y = 44.5; } }); if(G.hasRoom) HOME.s = 'b_kholi'; return true; }catch(e){ return false; } }

/* ------------------------------------------------------------ MAIN UPDATE */
function begin(mode, cont){
  if(G.played && !cont){ try{ sessionStorage.setItem('dobhai_new', mode); }catch(e){} location.reload(); return; }   // a new game really is new
  if(G.played && cont){ G.scene = 'play'; G.menu = null; camSnap = true; return; }
  G.played = true;
  G.mode = mode; G.scene = 'play'; G.menu = null; worldInit(); G.minute = 7*60; camSnap = true;
  if(window.setCamera && !IS_TOUCH) setCamera(S.cam||'third', true);
  if(cont && load()){ G.mode = mode; toast(`Welcome back. Day ${G.day}.`); return; }
  say([{ who:'kabir', title:'DO BHAI — The Invisible City', text:'Three months ago the Dhamangaon dam broke and the river took the village.\n\nArjun (15) and Kabir (9) got off the train at Churchgate with ₹300 and the address of the bungalow where Aai worked as a cook. The guard there said: "Woh chor thi. Bhaag gayi." (She was a thief. She ran.)\n\nNow home is a blue tarp behind Shanti Niwas chawl, a steel dabba for savings, and each other.' },
       { who:'arjun', title:'How the city works', text:'• Nobody sees street kids. Police only notice you when you do something VISIBLE: selling at signals, carrying contraband. Get noticed and you get ★ heat.\n• Work: boot polish (platform), coolie bags (train → taxi stand), gajra at RED lights, bottles → kabadi, bricks at the site, balloons on the beach, gully cricket at the maidan.\n• Any parked scooter, auto or taxi can be driven: F. M opens the city map; click it for GPS.\n• Eat and drink chai or you collapse. Deposit money at HOME. Pakya robs a brother he finds ALONE at night.\n• Gold ◆ markers are STORY MISSIONS. Follow the arrow and the minimap.' },
       ...(mode==='solo' ? [{ who:'kabir', title:'Single player', text:'You play Arjun. Kabir is your AI partner. He follows you, helps lift heavy trunks, sticks close at night, cuts off thieves, splits deliveries, and runs the distraction in the heist.\n\nQ: switch to playing Kabir  ·  T: tell him to wait / follow  ·  G: send him to collect bottles and earn on his own.' }] : []),
       { who:'dabbawala', title:'Mission 1', text:'Salim Chacha at the vada pav cart (north-west, by Marine Lines) wants to talk to Kabir. Gold marker ◆.' }]);
}
function worldInit(){ if(G.worldReady) return; G.worldReady = true; spawnPeds(); spawnCops(); spawnBottles(); spawnPigeons();
  for(const L of LANES) for(let i=0;i<6;i++) spawnCar(L, L.ax==='x' ? rnd(0,W) : rnd(8,88)); if(window.CITY) CITY.init(); }
const advance = () => take('Enter') || take('Space') || take('KeyE') || take('NumpadEnter') || take('Slash') || take('PadA0') || take('PadA1');
function update(dt){
  pollPads();
  if(G.hitstop > 0){ G.hitstop -= dt; return; }
  G.shake = Math.max(0, (G.shake||0) - dt*30);
  if(G.banner){ G.banner.t += dt; if(G.banner.t > (G.banner.kind==='fail' ? 6 : 3.6)) G.banner = null; }
  if(G.scene === 'title'){
    worldInit(); G.minute = 17.6*60; updateTraffic(dt); updatePeds(dt); updateFX(dt); updateTrain(dt);
    AUD.mode('menu'); menuInput(); return;
  }
  if(G.menu){ menuInput(); return; }
  if(G.scene === 'vote'){
    const v = G.vote;
    if(!v.a){ if(take('KeyA')) v.a = 'T'; if(take('KeyD')) v.a = 'E'; }
    if(G.mode==='coop' && !v.k){ if(take('ArrowLeft')) v.k = 'T'; if(take('ArrowRight')) v.k = 'E'; }
    if(G.mode==='solo' && v.a && !v.k) v.k = G.bond >= 60 ? 'E' : (G.tookPacket ? 'T' : 'E');
    if(v.a && v.k){ v.t = (v.t||0) + dt; if(v.t > 1.5) resolveVote(); }
    return;
  }
  updateFX(dt);
  if(G.card){
    G.card.t = (G.card.t||0) + dt; G.lb = Math.min(1, (G.lb||0) + dt*3);
    if(!G.card.vo && Math.floor(G.card.t*55) % 3 === 0 && G.card.t*55 < G.card.text.length) AUD.sfx('tick');
    if(G.card.choices && G.card.t*55 >= G.card.text.length){ CITY.choiceInput(dt); return; }
    if(advance()){ if(G.card.t*55 < G.card.text.length) G.card.t = 999; else { AUD.sfx('ui'); const f = G.card.then; G.card = G.cards.shift() || null; if(f) f(); } }
    return;
  }
  G.lb = Math.max(0, (G.lb||0) - dt*3);
  if(take('Escape') || take('KeyP') || take('PadStart0') || take('PadStart1')){ if(document.pointerLockElement) document.exitPointerLock(); openMenu('pause'); return; }
  if(G.retryDef && G.banner && G.banner.kind==='fail' && (take('KeyR') || take('PadY0') || take('PadY1'))){ const d = G.retryDef; G.banner = null; startMission(d); return; }
  if(G.mode==='solo' && !G.aai && !bros[1].off && !bros[0].ride && (take('KeyQ') || take('PadY0'))){ G.active = 1-G.active; toast(`Now playing as ${bros[G.active].name}.`); }
  if(G.mode==='solo' && take('KeyG')){ G.aiWork = !G.aiWork; G.waitBro = false; toast(G.aiWork ? `${other(bros[G.active]).name} goes off collecting bottles. "Shaam ko milte hain, Bhaiya!"` : `${other(bros[G.active]).name} sticks with you again.`); }
  if(G.mode==='solo' && take('KeyT')){ G.waitBro = !G.waitBro; toast(G.waitBro ? `${other(bros[G.active]).name} will wait here.` : `${other(bros[G.active]).name} follows you.`); if(!G.waitBro) AUD.bark(G.active ? 'b_k_wait' : 'b_a_come', undefined, undefined, 6); }
  if(take('Equal') || take('NumpadAdd')) G.zoomUser = Math.min(2.2, (G.zoomUser||1.35)*1.12);
  if(take('Minus') || take('NumpadSubtract')) G.zoomUser = Math.max(.5, (G.zoomUser||1.35)/1.12);

  if(!G.aai) G.minute += dt*3.2*(G.race ? 0 : 1); if(G.minute >= 24*60){ bros.forEach(b => { if(b.ride) CITY.exit(b.ride.driver || b); }); G.race = null; sleep(true); return; }
  updateTraffic(dt); updateTrain(dt);
  if(!G.aai) bros.forEach(b => { if(b.off) return; const ai = G.mode==='solo' && b.id !== G.active; b.hunger = Math.max(0, b.hunger - dt*.32*(ai?.5:1)); if(b.hunger <= 0) tire(b, dt*.5); });
  if(!G.cricket) bros.forEach(b => updateBro(b, dt)); else updateCricket(dt);
  bros.forEach(b => { if(b.carry && b.carry.kind==='bag'){ b.carry.x = b.x; b.carry.y = b.y; } });
  for(const b of bros) if(b.energy <= 0 && b.knock <= 0 && !b.off && !G.aai && !b.ride && !(G.mission && G.mission.id==='flood')){
    const l = Math.floor(b.pocket/2); b.pocket -= l; b.energy = 40; b.x = 12.5; b.y = 44.5; if(b.carry && b.carry.kind==='bag') dropCarry(b);
    G.minute = Math.min(G.minute+90, 23.9*60);
    shake(6); say([{ who:b.sp, title:`${b.name} collapsed`, text:`Hunger and exhaustion. ${other(b).name} half-carried ${b.name} home.${l?` ₹${l} fell out somewhere.`:''}\n\nEat. Drink chai. The city doesn't wait, and it doesn't care if you fall.` }]);
  }
  updatePeds(dt); if(!G.aai){ updateCops(dt); updatePakya(dt); updateTiffinJob(dt); } updateMission(dt); if(window.CITY) CITY.tick(dt);
  if(G.heat > 0){ const chased = G.cops.some(c => c.chase) || (window.CITY && CITY.seen()); G.heatT = chased ? 0 : G.heatT + dt; if(G.heatT > 9){ G.heat--; G.heatT = 0; if(!G.heat) toast('Lost them. Back to being invisible.', '☆'); } }
  if(G.bottles.length < 8 && Math.random() < dt*.2) spawnBottles();
  G.toasts.forEach(t => t.t -= dt); G.toasts = G.toasts.filter(t => t.t > 0);
  G.floats.forEach(f => { f.t -= dt; f.z += dt*.8; }); G.floats = G.floats.filter(f => f.t > 0);
  // score & ambience
  const chase = G.heat > 0 || G.cops.some(c => c.chase) || (G.mission && ((G.mission.id==='chor' && G.mission.phase===1) || (G.mission.id==='ledger' && G.mission.phase===2)));
  AUD.mode((window.CITY && CITY.music()) || (chase ? 'chase' : isNight() ? 'night' : 'day'));
  const mid = { x:(bros[0].x+bros[1].x)/2, y:(bros[0].y+bros[1].y)/2 };
  AUD.ambience({ traffic: Math.min(1, G.cars.filter(c => { const p = carXY(c); return Math.hypot(p.x-mid.x,p.y-mid.y) < 9; }).length/6), sea: clamp(1 - (mid.y-2)/6, 0, 1), rain: G.rain, night: isNight() ? 1 : 0, flood: G.flood||0, market: marketNear(mid) }, dt);
  soundscape(dt);
}
/* ------------------------------------------------------------ SOUNDSCAPE: footsteps, street calls, short spoken lines */
const STALLS = STATICS.filter(s => /^s_/.test(s.s)), CALLS = { s_chai:'b_chai', s_vada:'b_vada', s_flower:'b_gajra' };
let callT = 4, mkN = 0, mkT = 0;
function marketNear(m){ if(--mkT < 0){ mkT = 20; let n = 0; for(const s of STALLS){ const d = Math.hypot(s.x-m.x,s.y-m.y); if(d < 9) n += 1-d/9; } mkN = Math.min(1, n*.4 + G.peds.filter(p => Math.hypot(p.x-m.x,p.y-m.y) < 7).length*.05); } return mkN; }
function soundscape(dt){
  const b = bros[G.mode==='solo' ? G.active : 0], k = bros[1];
  for(const q of bros){ if(q.off || q.ride || !q.moving || G.aai && q.id) continue; const st = Math.floor((q.anim||0)/Math.PI); if(st !== q.stepN){ q.stepN = st; const wet = G.rain || G.flood > .1; AUD.sfx(wet ? 'stepW' : 'stepA', q === b ? { k:1 } : { x:q.x, y:q.y, k:.7 }); } }
  if(G.aai) return;
  const day = !isNight() && !G.rain;
  if((callT -= dt) < 0){ callT = 3; if(day) for(const s of STALLS) if(CALLS[s.s] && Math.hypot(s.x-b.x,s.y-b.y) < 9 && AUD.bark(CALLS[s.s], s.x+.5, s.y+.5, 22)) break;
    if(!k.off && k !== b && k.hunger < 35) AUD.bark('b_k_hungry', k.x, k.y, 90); }
  const c = G.cops.find(q => q.chase && Math.hypot(q.x-b.x,q.y-b.y) < 9); if(c && !AUD.bark('b_stop1', c.x, c.y, 11)) AUD.bark('b_stop2', c.x, c.y, 17);
  if(G.heat > (G.heatHeard||0)) AUD.bark(b === k ? 'b_a_run' : 'b_k_run', undefined, undefined, 25); G.heatHeard = G.heat;
  const v = b.ride ? CITY.speed(b.ride) : 0;
  if(v > 3.5){ if(v > 7.5 && !k.off && Math.random() < dt*.25) AUD.bark('b_k_fun', undefined, undefined, 45);
    const p = G.peds.find(q => Math.hypot(q.x-b.x,q.y-b.y) < 1.7); if(p) AUD.bark(/saree/.test(p.sp) ? 'b_oye2' : 'b_oye1', p.x, p.y, 14); }
}

/* =====================================================================
   PRESENTATION LAYER v3 — camera, post FX, particles, wires, HUD, menus
   ===================================================================== */
const FD = "'Fraunces', Georgia, serif", FU = "'Hanken', system-ui, sans-serif";
const S = Object.assign({ music:.55, sfx:.8, voice:1, cap:0, fps:false, shake:true, full:false }, (() => { try{ return JSON.parse(localStorage.getItem('dobhai_settings')) || {}; }catch(e){ return {}; } })());
function saveSettings(){ try{ localStorage.setItem('dobhai_settings', JSON.stringify(S)); }catch(e){} AUD.setVol('music', S.music); AUD.setVol('sfx', S.sfx); AUD.setVol('voice', S.voice); }
addEventListener('keydown', () => { AUD.init(); saveSettings(); }, { once:true });
addEventListener('pointerdown', () => AUD.init(), { once:true });
function shake(n){ if(S.shake) G.shake = Math.max(G.shake||0, n); }
function hitstop(t){ G.hitstop = Math.max(G.hitstop||0, t); }
function banner(kind, title, sub){ G.banner = { kind, title, sub, t:0 }; }

/* ------------------------------------------------------------ GAMEPADS */
const PADV = [{x:0,y:0},{x:0,y:0}]; const padPrev = [{},{}];
function pollPads(){
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  for(let i=0;i<2;i++){
    const p = pads[i]; if(!p){ PADV[i] = {x:0,y:0}; continue; }
    const ax = p.axes[0]||0, ay = p.axes[1]||0, dz = .22;
    PADV[i] = { x: Math.abs(ax) > dz ? ax : 0, y: Math.abs(ay) > dz ? ay : 0 };
    const btn = k => p.buttons[k] && p.buttons[k].pressed;
    const map = { ['PadA'+i]:btn(0), ['PadB'+i]:btn(1), ['PadX'+i]:btn(2)||btn(7)||btn(5), ['PadY'+i]:btn(3), ['PadStart'+i]:btn(9), ['PadUp'+i]:btn(12)||ay<-.6, ['PadDown'+i]:btn(13)||ay>.6, ['PadLeft'+i]:btn(14)||ax<-.6, ['PadRight'+i]:btn(15)||ax>.6 };
    for(const k in map){ if(map[k] && !padPrev[i][k]) pressed[k] = true; keys[k] = map[k]; padPrev[i][k] = map[k]; }
    if(map['PadA'+i]) AUD.init();
  }
  if(window.TOUCHV && (TOUCHV.x || TOUCHV.y)) PADV[0] = { x:TOUCHV.x, y:TOUCHV.y };
}

/* ------------------------------------------------------------ WORLD DRESSING (extra props) */
[['p_hoarding',24,20.2,3,.8],['p_hoarding',13.2,26.2,3,.8],['p_hoarding',41.5,26.1,3,.8],['p_hoarding',30,4.1,3,.8]].forEach(a => place(a[0],a[1],a[2],a[3],a[4],false));
[['p_scooter',5.2,12.2],['p_scooter',13.6,21.6],['p_scooter',26.4,30.4],['p_scooter',36.3,22.2],['p_scooter',8.4,26.4]].forEach(a => place(a[0],a[1],a[2],1,1,false));
[['p_cylinders',9.6,16.4],['p_cylinders',17.3,38.6],['p_chairs',11.6,38.4],['p_chairs',9.4,15.6],['p_crates',27.4,30.5],['p_crates',32.6,30.4],['p_crates',44.6,18.2],['p_crates',34.6,13.6]].forEach(a => place(a[0],a[1],a[2],1,1,false));

/* ------------------------------------------------------------ OUTER CITY (backdrop beyond the playable map) */
const OUTER = 12;
const outerTile = (x,y) => y < 3 || y >= 92 ? 't_water' : y < 5 && x < 0 ? 't_sand' : (HR.includes(y) || HR.includes(y-1) || (y > 6 && y < 90 && (((x+OUTER*3) % 9 < 2) || ((y+OUTER*3) % 8 < 2)))) ? 't_road' : 't_foot';
(() => {
  const types = [['b_deco_a',4,3],['b_deco_c',4,3.4],['b_office',3,2.5],['b_shops',4,2.4],['b_tower',3,3.6],['b_deco_b',3.5,3.5],['b_chawl_b',6.5,3]];
  let k = 3; const R3 = () => (k = (k*16807) % 2147483647) / 2147483647;
  const tryPlace = (x,y) => { const [sp,w,d] = types[Math.floor(R3()*types.length)]; for(let yy=Math.floor(y);yy<y+d;yy++) for(let xx=Math.floor(x);xx<x+w;xx++){ if(yy<7 || outerTile(xx,yy)!=='t_foot' || (xx>=0&&xx<W&&yy>=0&&yy<H)) return; } STATICS.push({ s:sp, x, y, w, d, x0:x, y0:y, x1:x+w, y1:y+d, bg:true }); };
  for(let y=7;y<H+OUTER;y+=1) for(let x=-OUTER;x<W+OUTER;x+=1){ if(x>=-1 && x<W+1 && y<H+1) continue; if(R3() < .5) tryPlace(x+.2, y+.2); }
})();

/* ------------------------------------------------------------ OVERHEAD WIRES */
const WIRES = (() => {
  const pts = [];
  for(const s2 of STATICS){
    if(s2.lamp) pts.push({ x:s2.x+.75, y:s2.y+.5, z:2.45 });
    else if(/^b_(deco|chawl|shops|office)/.test(s2.s)){ pts.push({ x:s2.x1, y:s2.y1-.2, z:2.3 }); pts.push({ x:s2.x1-.3, y:s2.y0+.4, z:2.6 }); pts.push({ x:s2.x0+.4, y:s2.y1, z:2.5 }); }
  }
  const out = [], seen = new Set(), R_ = (() => { let x = 7; return () => (x = (x*16807) % 2147483647) / 2147483647; })();
  pts.forEach((a,i) => {
    const cand = pts.map((b,j) => ({ j, d: Math.hypot(a.x-b.x, a.y-b.y) })).filter(o => o.j!==i && o.d > 2.2 && o.d < 9).sort((u,v) => u.d-v.d).slice(0,2);
    for(const c of cand){ const key = Math.min(i,c.j)+'-'+Math.max(i,c.j); if(seen.has(key)) continue; seen.add(key);
      const b = pts[c.j], n = 1 + Math.floor(R_()*3);
      for(let k=0;k<n;k++) out.push({ a:{x:a.x,y:a.y,z:a.z-k*.07}, b:{x:b.x,y:b.y,z:b.z-k*.06}, sag:.25 + c.d*.05 + k*.06 }); }
  });
  return out;
})();

/* ------------------------------------------------------------ PARTICLES & PIGEONS */
const PARTS = [];
function emit(type, x, y, z, n=1){
  for(let i=0;i<n;i++){
    const p = { type, x:x+rnd(-.12,.12), y:y+rnd(-.12,.12), z, vx:0, vy:0, vz:0, t:0, life:1, s:1 };
    if(type==='dust'){ p.vx = rnd(-.4,.4); p.vy = rnd(-.4,.4); p.vz = rnd(.2,.6); p.life = rnd(.4,.7); p.s = rnd(3,6); }
    if(type==='steam'){ p.vx = rnd(-.05,.12); p.vy = rnd(-.12,.05); p.vz = rnd(.35,.6); p.life = rnd(1.6,2.6); p.s = rnd(4,7); }
    if(type==='smoke'){ p.vx = rnd(-.15,.15); p.vy = rnd(-.15,.15); p.vz = rnd(.15,.35); p.life = rnd(.9,1.6); p.s = rnd(3,5); }
    if(type==='spark'){ p.vx = rnd(-1.2,1.2); p.vy = rnd(-1.2,1.2); p.vz = rnd(1,2.6); p.life = rnd(.5,.9); p.s = rnd(1.5,3); }
    if(type==='splash'){ p.life = .35; p.s = rnd(2,4); }
    PARTS.push(p);
  }
}
const PIGEONS = [];
function spawnPigeons(){ [[43.5,17.5],[6,3],[28,42.5],[26,13.5],[13,33],[72,53],[102,12],[30,60],[80,38],[8,84]].forEach(([fx,fy]) => { for(let i=0;i<9;i++) PIGEONS.push({ hx:fx, hy:fy, x:fx+rnd(-1.2,1.2), y:fy+rnd(-1.2,1.2), z:0, st:'ground', t:rnd(0,3), vx:0, vy:0, f:rnd(0,6) }); }); }
let fxEmitT = 0;
function updateFX(dt){
  for(const p of PARTS){ p.t += dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; if(p.type==='spark') p.vz -= 6*dt; if(p.type==='dust') p.vz -= 1.2*dt; if(p.z < 0) p.z = 0; }
  for(let i=PARTS.length-1;i>=0;i--) if(PARTS[i].t > PARTS[i].life) PARTS.splice(i,1);
  if(PARTS.length > 700) PARTS.splice(0, PARTS.length-700);
  fxEmitT -= dt;
  const cxw = G.scene==='title' ? camWorld.x : (bros[0].x+bros[1].x)/2, cyw = G.scene==='title' ? camWorld.y : (bros[0].y+bros[1].y)/2;
  if(fxEmitT < 0){ fxEmitT = .22;
    for(const q of [P.chai,P.chai2,P.vada,P.pani,P.pani2]) if(Math.hypot(q.x-cxw,q.y-cyw) < 16) emit('steam', q.x, q.y-.6, 1.0, 1);
    for(const c of G.cars){ if(c.v < .5 || c.k.s==='v_car') continue; const p = carXY(c); if(Math.hypot(p.x-cxw,p.y-cyw) > 14) continue;
      const bx = c.L.ax==='x' ? p.x - c.L.d*c.len/2 : p.x, by = c.L.ax==='y' ? p.y - c.L.d*c.len/2 : p.y; emit('smoke', bx, by, .2, 1); }
  }
  if(G.rain) for(let i=0;i<6;i++) emit('splash', cxw+rnd(-14,14), cyw+rnd(-14,14), 0, 1);
  for(const g of PIGEONS){
    g.t += dt; g.f += dt*(g.st==='fly'?18:2);
    const threat = G.scene==='play' && bros.some(b => Math.hypot(b.x-g.x,b.y-g.y) < (b.sprinting?3.2:1.8));
    if(g.st==='ground'){
      if(g.t > 1.5){ g.t = 0; g.tx = g.hx+rnd(-1.4,1.4); g.ty = g.hy+rnd(-1.4,1.4); }
      if(g.tx !== undefined){ g.x += (g.tx-g.x)*dt*.8; g.y += (g.ty-g.y)*dt*.8; }
      if(threat){ PIGEONS.filter(o => o.hx===g.hx && o.hy===g.hy && o.st==='ground').forEach(o => { o.st='fly'; o.t=0; const a = rnd(0,6.28); o.vx = Math.cos(a)*rnd(2,4); o.vy = Math.sin(a)*rnd(2,4); }); AUD.sfx('flap'); }
    } else {
      g.x += g.vx*dt; g.y += g.vy*dt; g.z = Math.min(6, g.z + dt*3.2);
      if(g.t > 5){ const d = Math.hypot(g.hx-g.x, g.hy-g.y); if(d > .3){ g.vx += ((g.hx-g.x)/d*3 - g.vx)*dt; g.vy += ((g.hy-g.y)/d*3 - g.vy)*dt; } else g.z -= dt*6; }
      if(g.t > 7 && g.z <= .05){ g.st='ground'; g.z = 0; g.t = 0; }
      if(g.t > 6) g.z = Math.max(0, g.z - dt*2.5);
    }
  }
}
function drawParticles(ground){
  for(const p of PARTS){
    const groundType = p.type==='splash'; if(groundType !== ground) continue;
    const k = p.t/p.life, [sx,sy] = iso(p.x,p.y,p.z);
    if(p.type==='splash'){ cx.strokeStyle = `rgba(220,235,255,${.5*(1-k)})`; cx.lineWidth = .8; cx.beginPath(); cx.ellipse(sx,sy,p.s*(1+k*2),p.s*.5*(1+k*2),0,0,7); cx.stroke(); continue; }
    const col = p.type==='dust' ? `rgba(170,140,100,${.45*(1-k)})` : p.type==='steam' ? `rgba(245,245,240,${.28*(1-k)})` : p.type==='smoke' ? `rgba(90,90,95,${.3*(1-k)})` : `rgba(255,214,90,${1-k})`;
    cx.fillStyle = col; cx.beginPath(); cx.arc(sx, sy, p.type==='spark' ? p.s : p.s*(1+k*1.6), 0, 7); cx.fill();
  }
}
function drawPigeons(flying){
  for(const g of PIGEONS){
    if((g.st==='fly' && g.z > .05) !== flying) continue;
    const [sx,sy] = iso(g.x,g.y,g.z);
    if(flying){ const [gx,gy] = iso(g.x,g.y,0); cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(gx,gy,3,1.3,0,0,7); cx.fill(); }
    cx.fillStyle = '#7d828c'; cx.beginPath(); cx.ellipse(sx, sy-2.5, 3.2, 2.1, 0, 0, 7); cx.fill();
    cx.fillStyle = '#4f5560'; cx.beginPath(); cx.arc(sx + (g.vx>=0?2.6:-2.6), sy-4 + (g.st==='ground' ? Math.max(0,Math.sin(g.f*3))*1.5 : 0), 1.4, 0, 7); cx.fill();
    if(flying){ const w = Math.sin(g.f)*4; cx.strokeStyle = '#6a707a'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(sx-1,sy-3); cx.lineTo(sx-5,sy-3-w); cx.moveTo(sx+1,sy-3); cx.lineTo(sx+5,sy-3-w); cx.stroke(); }
  }
}

/* ------------------------------------------------------------ FLOOR (2x canvas) */
const FS = IS_TOUCH ? 1 : 2, CH = 8, chunks = new Map();
const tileAny = (x,y) => (x>=0&&x<W&&y>=0&&y<H) ? tile[y][x] : outerTile(x,y);
function chunkAt(cxi, cyi){
  const key = cxi+','+cyi; let c = chunks.get(key); if(c){ chunks.delete(key); chunks.set(key, c); return c; }
  const X = cxi*CH, Y = cyi*CH, ox = CH*32 + 40, oy = 40; c = document.createElement('canvas'); c.width = (CH*64+80)*FS; c.height = (CH*32+90)*FS;
  const f = c.getContext('2d'); f.scale(FS,FS); const [bx,by] = iso(X,Y); const at = (x,y) => { const [sx,sy] = iso(x,y); return [ox+sx-bx, oy+sy-by]; };
  for(let k=0;k<CH*2;k++) for(let j=0;j<CH;j++){ const i = k-j; if(i<0||i>=CH) continue; const x = X+i, y = Y+j, t2 = tileAny(x,y), m = MAN[t2], im = IMG[t2]; if(!m||!im) continue; const [sx,sy] = at(x,y);
    f.drawImage(im, sx-m.ax/2, sy-m.ay/2, m.w/2, m.h/2);
    const h1 = ((x*73856093) ^ (y*19349663)) >>> 0; if(/road/.test(t2) && h1 % 5 === 0){ const [px,py] = at(x+.5, y+.5); f.save(); f.translate(px,py); f.scale(1,.5); f.fillStyle = h1%3 ? 'rgba(15,12,10,.22)' : 'rgba(25,22,20,.35)'; f.beginPath(); f.arc(0,0,3+(h1>>>4)%9,0,7); f.fill(); f.restore(); }
    if(t2 !== 't_water') for(const [dy,ya] of [[-1,0],[1,1]]) if(tileAny(x,y+dy)==='t_water'){ const [ax,ay] = at(x,y+ya), [cx2,cy2] = at(x+1,y+ya); f.strokeStyle='rgba(255,255,255,.55)'; f.lineWidth=2; f.beginPath(); f.moveTo(ax,ay); f.lineTo(cx2,cy2); f.stroke(); } }
  for(const [x,y,col,label] of [[43.5,20.5,'rgba(242,196,24,.85)','TAXI'],[44.5,20.5,'rgba(242,196,24,.85)','TAXI'],[49.5,15,'rgba(110,60,30,.7)','POLISH']]) if(Math.floor(x/CH)===cxi && Math.floor(y/CH)===cyi){ const [sx,sy] = at(x,y); f.save(); f.translate(sx,sy); f.scale(1,.5); f.rotate(Math.PI/4); f.fillStyle = col; f.fillRect(-21,-21,42,42); f.restore(); f.font = `800 9px ${FU}`; f.textAlign='center'; f.fillStyle='rgba(20,16,10,.85)'; f.fillText(label, sx, sy+3); }
  c.ox = ox - bx; c.oy = oy - by; chunks.set(key, c); if(chunks.size > (IS_TOUCH ? 50 : 90)) chunks.delete(chunks.keys().next().value); return c;
}
function drawFloor(){
  const x0 = camX - VW/2/Z, x1 = camX + VW/2/Z, y0 = camY - VH/2/Z, y1 = camY + VH/2/Z, lo = -Math.ceil(OUTER/CH), list = [];
  for(let j=lo;j<(H+OUTER)/CH;j++) for(let i=lo;i<(W+OUTER)/CH;i++){ const [sx,sy] = iso(i*CH,j*CH); if(sx+CH*32 < x0-40 || sx-CH*32 > x1+40 || sy+CH*32 < y0-50 || sy > y1+50) continue; list.push([i,j]); }
  list.sort((a,b) => (a[0]+a[1])-(b[0]+b[1])); for(const [i,j] of list){ const c = chunkAt(i,j); cx.drawImage(c, -c.ox, -c.oy, c.width/FS, c.height/FS); }
}

/* ------------------------------------------------------------ CAMERA */
let camX = 0, camY = 0, Z = 1.35, camSnap = true; const camWorld = { x:30, y:20 };
const toScreen = (wx,wy) => [ (RVW/2 + (wx-camX)*Z)/uiS, (RVH/2 + (wy-camY)*Z)/uiS ];
let shX = 0, shY = 0;
function setWorld(){ cx.setTransform(DPR*Z,0,0,DPR*Z, DPR*(VW/2 - camX*Z + shX), DPR*(VH/2 - camY*Z + shY)); }
function setScreen(){ cx.setTransform(DPR*uiS,0,0,DPR*uiS,0,0); }
function updateCamera(t){
  let tx, ty, zt;
  if(G.scene === 'title'){
    const path = [[30,6],[46,15],[79,13],[100,14],[100,34],[80,32],[79,60],[100,62],[50,60],[28,60],[10,62],[11,34],[8,13]]; const u = (t*.018) % path.length, i = Math.floor(u), f = u - i;
    const a = path[i], b = path[(i+1)%path.length], e = f*f*(3-2*f); camWorld.x = a[0]+(b[0]-a[0])*e; camWorld.y = a[1]+(b[1]-a[1])*e;
    [tx,ty] = iso(camWorld.x, camWorld.y, .5); zt = 1.15;
  } else {
    const vx = (bros[0].moving ? bros[0].fx : 0) + (bros[1].moving ? bros[1].fx : 0), vy = (bros[0].moving ? bros[0].fy : 0) + (bros[1].moving ? bros[1].fy : 0);
    const mx = (bros[0].x+bros[1].x)/2 + vx*.6, my = (bros[0].y+bros[1].y)/2 + vy*.6;
    const ld = CITY.lead(); if(bros[1].off) [tx,ty] = iso(bros[0].x,bros[0].y,.7); else if(ld.ride) [tx,ty] = iso(ld.x+ld.ride.vx*.5,ld.y+ld.ride.vy*.5,.4); else if(G.mode==='solo' && dist(bros[0],bros[1]) > 9) [tx,ty] = iso(ld.x,ld.y,.7); else [tx,ty] = iso(mx,my,.7);
    const dsx = Math.abs((bros[0].x-bros[0].y)-(bros[1].x-bros[1].y))*32, dsy = Math.abs((bros[0].x+bros[0].y)-(bros[1].x+bros[1].y))*16;
    const fit = (G.mode==='coop' && !G.waitBro && !bros[1].off && !bros[0].ride) ? Math.min((VW-320)/(dsx+1), (VH-320)/(dsy+1)) : 9;
    zt = clamp(Math.min(G.zoomUser||1.35, fit), .5, 2.2);
    if(G.card) zt *= 1.08;
  }
  if(camSnap){ camX = tx; camY = ty; Z = zt; camSnap = false; }
  camX += (tx-camX)*.08; camY += (ty-camY)*.08; Z += (zt-Z)*.06;
  const sh = G.shake||0; shX = (Math.random()*2-1)*sh; shY = (Math.random()*2-1)*sh;
}

/* ------------------------------------------------------------ TEXT & SHAPES */
function txt(s2,x,y,size,col,align='left',weight=500,font=FU,stroke=null){
  cx.font = `${weight} ${size}px ${font}`; cx.textAlign = align;
  if(stroke){ cx.lineJoin = 'round'; cx.strokeStyle = stroke; cx.lineWidth = Math.max(2, size/5); cx.strokeText(s2,x,y); }
  cx.fillStyle = col; cx.fillText(s2,x,y);
}
function spaced(s2, x, y, size, col, spacing, weight=600, font=FU, align='center'){
  cx.font = `${weight} ${size}px ${font}`; const w = [...s2].reduce((a,c) => a + cx.measureText(c).width + spacing, -spacing);
  let px = align==='center' ? x - w/2 : align==='right' ? x - w : x; cx.textAlign = 'left'; cx.fillStyle = col;
  for(const c of s2){ cx.fillText(c, px, y); px += cx.measureText(c).width + spacing; } return w;
}
function rr(x,y,w,h,r){ cx.beginPath(); cx.moveTo(x+r,y); cx.arcTo(x+w,y,x+w,y+h,r); cx.arcTo(x+w,y+h,x,y+h,r); cx.arcTo(x,y+h,x,y,r); cx.arcTo(x,y,x+w,y,r); cx.closePath(); }
function glass(x,y,w,h,r=14,a=.62){ cx.fillStyle = `rgba(14,10,8,${a})`; rr(x,y,w,h,r); cx.fill(); cx.strokeStyle = 'rgba(255,214,150,.16)'; cx.lineWidth = 1; rr(x+.5,y+.5,w-1,h-1,r); cx.stroke(); }
function wrap(s2, maxW){ const out = []; s2.split('\n').forEach(par => { if(!par){ out.push(''); return; } let line = '';
  par.split(' ').forEach(w => { const tst = line ? line+' '+w : w; if(cx.measureText(tst).width > maxW){ out.push(line); line = w; } else line = tst; }); out.push(line); }); return out; }

/* ------------------------------------------------------------ SPRITES */
const dir8 = (fx,fy) => { const k = Math.round(Math.atan2(fy||0, fx||0) / (Math.PI/4)); return ((k%8)+8)%8; };
function charSprite(e, name){
  const d = dir8(e.fx, e.fy===undefined ? 1 : e.fy);
  const carry = e.carry && (name==='arjun'||name==='kabir') && !['balloons','kabir'].includes(e.carry.kind);
  if(e.ride) return `c_${name}_${d}_sit`;
  const fr = Math.floor((e.anim||0)*.95) % 6;
  const pose = carry ? (e.moving ? 'c'+fr : 'ci') : (e.moving ? 'w'+fr : 'idle');
  const n = `c_${name}_${d}_${pose}`; return MAN[n] ? n : `c_${name}_${d}_idle`;
}
const CARRY_SPR = { bag:'i_bag', tiffin:'i_tiffin', bricks:'i_bricks', balloons:'i_balloons', packet:'i_packet', ledger:'i_ledger' };
function drawChar(e, name){
  if(e.vehicle){ spr(e.sp, e.x, e.y); return; }
  if(e.carry && e.carry.kind==='kabir') spr(`c_kabir_${dir8(e.fx,e.fy)}_sit`, e.x-e.fx*.16, e.y-e.fy*.16, .42);
  spr(charSprite(e, name), e.x, e.y);
  const h = e.h || 1.3; if(e.carry && e.carry.kind==='kabir') return;
  if(e.carry){ const k = e.carry.kind==='bag' ? (e.carry.heavy?'i_trunk':'i_bag') : CARRY_SPR[e.carry.kind];
    if(e.carry.kind==='balloons') spr(k, e.x+.25, e.y+.25, h*.55); else spr(k, e.x, e.y, h+.12); }
}
function coneOnGround(e, range, half, col){
  const a = Math.atan2(e.fy, e.fx); const [ox,oy] = iso(e.x,e.y);
  const g = cx.createRadialGradient(ox,oy,4,ox,oy,range*36); g.addColorStop(0,col); g.addColorStop(1,'rgba(0,0,0,0)');
  cx.beginPath(); cx.moveTo(ox,oy);
  for(let i=0;i<=14;i++){ const t2 = a - half + 2*half*i/14; const [px,py] = iso(e.x+Math.cos(t2)*range, e.y+Math.sin(t2)*range); cx.lineTo(px,py); }
  cx.closePath(); cx.fillStyle = g; cx.fill();
}
function groundRing(p, col, t){ const [sx,sy] = iso(p.x,p.y,0); const pulse = 1 + Math.sin(t*4)*.12;
  cx.save(); cx.translate(sx,sy); cx.scale(1,.5);
  const g = cx.createRadialGradient(0,0,4,0,0,30*pulse); g.addColorStop(0, col.replace('1)','.0)')); g.addColorStop(.7, col.replace('1)','.25)')); g.addColorStop(1, col.replace('1)','.0)'));
  cx.fillStyle = g; cx.beginPath(); cx.arc(0,0,30*pulse,0,7); cx.fill(); cx.strokeStyle = col; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(0,0,22*pulse,0,7); cx.stroke(); cx.restore(); }
function markerIcon(p, col, label, t){
  const [sx,sy] = iso(p.x,p.y,0); const bob = Math.sin(t*3)*4, y0 = sy-92+bob;
  cx.save(); cx.shadowColor = col; cx.shadowBlur = 14;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(sx, y0-15); cx.lineTo(sx+12, y0); cx.lineTo(sx, y0+15); cx.lineTo(sx-12, y0); cx.closePath(); cx.fill(); cx.restore();
  cx.fillStyle = 'rgba(40,20,0,.85)'; cx.beginPath(); cx.moveTo(sx, y0-7); cx.lineTo(sx+6, y0); cx.lineTo(sx, y0+7); cx.lineTo(sx-6, y0); cx.closePath(); cx.fill();
  if(label) txt(label, sx, y0-24, 13, '#fff1d0', 'center', 700, FU, 'rgba(0,0,0,.75)');
}

/* ------------------------------------------------------------ GRADE / POST */
const GRADE = [ [0,[52,64,122],null],[5.4,[62,74,132],null],[6.2,[220,176,178],[255,160,110,.08]],[7.0,[250,230,215],[255,220,180,.05]],[12,[255,255,250],null],
                [16.4,[255,244,226],null],[17.8,[255,200,138],[255,150,70,.12]],[19,[196,128,150],[255,110,80,.07]],[20.2,[84,96,160],null],[24,[52,64,122],null] ];
function grade(h){
  let i = 0; while(i < GRADE.length-2 && GRADE[i+1][0] <= h) i++;
  const [h0,m0,s0] = GRADE[i], [h1,m1,s1] = GRADE[i+1], f = clamp((h-h0)/(h1-h0),0,1);
  const mul = m0.map((v,k) => v + (m1[k]-v)*f);
  const a0 = s0 ? s0[3] : 0, a1 = s1 ? s1[3] : 0, sc = (s0||s1) ? (s0||s1).slice(0,3) : [0,0,0];
  return { mul, scr:[...sc, a0 + (a1-a0)*f] };
}
let glowCv = null, grainCv = null, vigCv = null, vigKey = '';
function glowSprite(){ if(glowCv) return glowCv; glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 256; const g = glowCv.getContext('2d');
  const gr = g.createRadialGradient(128,128,0,128,128,128); gr.addColorStop(0,'rgba(255,200,120,.75)'); gr.addColorStop(.25,'rgba(255,170,80,.28)'); gr.addColorStop(1,'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0,0,256,256); return glowCv; }
function grainSprite(){ if(grainCv) return grainCv; grainCv = document.createElement('canvas'); grainCv.width = grainCv.height = 256; const g = grainCv.getContext('2d'); const id = g.createImageData(256,256);
  for(let i=0;i<id.data.length;i+=4){ const v = Math.random()*255; id.data[i]=id.data[i+1]=id.data[i+2]=v; id.data[i+3]=255; } g.putImageData(id,0,0); return grainCv; }
function vignette(){ const key = VW+'x'+VH; if(vigKey !== key){ vigKey = key; vigCv = document.createElement('canvas'); vigCv.width = VW; vigCv.height = VH; const g = vigCv.getContext('2d');
  const gr = g.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.35,VW/2,VH/2,Math.max(VW,VH)*.75); gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(8,4,2,.42)'); g.fillStyle = gr; g.fillRect(0,0,VW,VH); } return vigCv; }
function postFX(t){
  setScreen();
  const gr = grade(hour());
  let [r,g,b] = gr.mul; if(G.rain){ r *= .8; g *= .84; b *= .92; }
  cx.globalCompositeOperation = 'multiply'; cx.fillStyle = `rgb(${r|0},${g|0},${b|0})`; cx.fillRect(0,0,VW,VH);
  if(gr.scr[3] > .005){ cx.globalCompositeOperation = 'screen'; cx.fillStyle = `rgba(${gr.scr[0]},${gr.scr[1]},${gr.scr[2]},${gr.scr[3]})`; cx.fillRect(0,0,VW,VH);
    // god rays
    cx.save(); cx.globalAlpha = gr.scr[3]*1.6; for(let i=0;i<5;i++){ const x0 = ((i*VW*.31 + t*12) % (VW*1.6)) - VW*.3; const gg = cx.createLinearGradient(x0,0,x0+180,VH); gg.addColorStop(0,'rgba(255,210,150,.0)'); gg.addColorStop(.5,'rgba(255,210,150,.35)'); gg.addColorStop(1,'rgba(255,210,150,0)');
      cx.fillStyle = gg; cx.beginPath(); cx.moveTo(x0,0); cx.lineTo(x0+90,0); cx.lineTo(x0+90+VH*.5,VH); cx.lineTo(x0+VH*.5,VH); cx.closePath(); cx.fill(); } cx.restore(); }
  cx.globalCompositeOperation = 'source-over';
}
function nightLights(D, view){
  const h = hour(); const na = clamp(h >= 18.6 ? (h-18.6)/1.2 : h < 6.2 ? 1 : (6.2-h+.6)/.6, 0, 1); if(na <= 0) return;
  setWorld(); cx.globalCompositeOperation = 'lighter';
  cx.globalAlpha = na; for(const d of D) if(d.night) d.night();
  const gl = glowSprite();
  for(const s2 of STATICS){ if(!s2.lamp || !view(s2.x,s2.y)) continue; const [sx,sy] = iso(s2.x+.85, s2.y+.5, .1); cx.globalAlpha = na*.9; cx.drawImage(gl, sx-110, sy-60, 220, 120);
    const [hx,hy] = iso(s2.x+.85, s2.y+.5, 2.5); cx.globalAlpha = na*.8; cx.drawImage(gl, hx-26, hy-26, 52, 52); }
  for(const s2 of STATICS){ if(!/^s_|b_tarp|b_kholi|p_hoarding|p_ganpati/.test(s2.s) || !view(s2.x,s2.y)) continue; const [sx,sy] = iso(s2.x+s2.w/2+.3, s2.y+s2.d/2+.3, .6); cx.globalAlpha = na*.55; cx.drawImage(gl, sx-70, sy-45, 140, 90); }
  for(const c of G.cars){ const p = carXY(c); if(!view(p.x,p.y)) continue; const fx = c.L.ax==='x' ? c.L.d : 0, fy = c.L.ax==='y' ? c.L.d : 0;
    const [sx,sy] = iso(p.x + fx*(c.len/2+1.3), p.y + fy*(c.len/2+1.3), 0); cx.globalAlpha = na*.6; cx.save(); cx.translate(sx,sy); cx.scale(1.4,.6); cx.drawImage(gl, -50, -50, 100, 100); cx.restore(); }
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
}
function rainOverlay(){
  setScreen();
  if(G.rain){ cx.strokeStyle = 'rgba(190,210,255,.28)'; cx.lineWidth = 1; cx.beginPath();
    G.drops = G.drops || Array.from({length:320}, () => ({ x:Math.random(), y:Math.random(), s:rnd(.6,1) }));
    for(const d of G.drops){ d.y += .028*d.s; d.x -= .005; if(d.y > 1){ d.y = 0; d.x = Math.random()*1.1; } if(d.x < 0) d.x = 1; const X = d.x*VW, Y = d.y*VH; cx.moveTo(X,Y); cx.lineTo(X-5, Y+16*d.s); } cx.stroke(); }
}
function weatherAndGrain(t){
  rainOverlay(); cx.drawImage(vignette(), 0, 0);
  cx.save(); cx.globalAlpha = .045; cx.globalCompositeOperation = 'overlay'; const g = grainSprite(); const ox = Math.random()*256, oy = Math.random()*256;
  for(let x=-ox;x<VW;x+=256) for(let y=-oy;y<VH;y+=256) cx.drawImage(g, x, y); cx.restore();
}

/* ------------------------------------------------------------ OCCLUSION FADE */
function occluding(s2, name){
  if(s2.w*s2.d < 1.5 && !s2.bg) return false;
  const m = MAN[name]; if(!m) return false;
  const [ox,oy] = iso(s2.x, s2.y); const L = ox - m.ax/2, T = oy - m.ay/2, R2 = L + m.w/2, B2 = T + m.h/2;
  const who = G.scene === 'play' ? [...bros, ...NPCS.filter(n => n.thief || n.name)] : [];
  for(const e of who){
    if(e.x >= s2.x1 - .05 || e.y >= s2.y1 - .05) continue;                 // in front of the building
    const [ex,ey] = iso(e.x, e.y, .6); if(ex > L+8 && ex < R2-8 && ey > T && ey < B2) return true;
  }
  return false;
}

/* ------------------------------------------------------------ WORLD RENDER */
function renderWorld(t){
  updateCamera(t);
  setWorld();
  drawFloor();
  const view = { x0:camX - VW/2/Z - 320, x1:camX + VW/2/Z + 320, y0:camY - VH/2/Z - 560, y1:camY + VH/2/Z + 320 };
  const onScreen = (x,y) => { const [sx,sy] = iso(x,y); return sx > view.x0 && sx < view.x1 && sy > view.y0 && sy < view.y1; };
  // animated water
  cx.lineWidth = 1.4;
  for(let y=-OUTER;y<H+OUTER;y++){ if(y === 4) y = 91; for(let x=-OUTER;x<W+OUTER;x++){ if(!onScreen(x,y) || tileAny(x,y)!=='t_water') continue; for(let k=0;k<2;k++){ const o = Math.sin(t*1.3+x*.9+y*1.7+k*2)*.25;
    const [ax,ay] = iso(x+.15+o,y+.3+k*.4), [bx,by] = iso(x+.55+o,y+.3+k*.4); cx.strokeStyle = `rgba(255,255,255,${.1+.1*Math.sin(t*2+x+k)})`; cx.beginPath(); cx.moveTo(ax,ay); cx.lineTo(bx,by); cx.stroke(); } } }
  for(const b of G.bottles){ if(!onScreen(b.x,b.y)) continue; const [sx,sy] = iso(b.x,b.y); cx.save(); cx.translate(sx,sy-3); cx.rotate(.9); cx.fillStyle = 'rgba(0,0,0,.25)'; cx.fillRect(-1,-5,5,10); cx.fillStyle = 'rgba(140,210,240,.9)'; cx.fillRect(-2,-6,4,10); cx.fillStyle = '#fff'; cx.fillRect(-1,-5,1,6); cx.restore(); }
  drawParticles(true); drawPigeons(false);
  const M = G.mission;
  if(G.scene === 'play'){
    for(const c of G.cops) if(onScreen(c.x,c.y)) coneOnGround(c, isNight()?4.5:6.5, .75, G.heat>0 ? 'rgba(255,60,50,.32)' : 'rgba(140,180,255,.22)');
    if(M && M.guard) coneOnGround(M.guard, 5.2, .6, M.distract>0 ? 'rgba(255,220,120,.2)' : 'rgba(255,60,50,.38)');
    if(M && M.watch) for(const w of M.watch) coneOnGround(w, w.range||2.7, .62, w.alert > .2 ? 'rgba(255,60,50,.5)' : 'rgba(255,190,90,.34)');
    CITY.SUNS.forEach((q,i) => { if(!G.flags.suns || !onScreen(q[0],q[1])) return; const [sx,sy] = iso(q[0],q[1]); cx.save(); cx.translate(sx,sy); cx.scale(1,.5); cx.strokeStyle = G.suns[i] ? 'rgba(255,255,255,.3)' : 'rgba(255,246,215,.95)'; cx.lineWidth = 2.4; cx.beginPath(); cx.arc(0,0,8,0,7); for(let k=0;k<9;k++){ const a = k*.698; cx.moveTo(Math.cos(a)*12,Math.sin(a)*12); cx.lineTo(Math.cos(a)*19,Math.sin(a)*19); } cx.stroke(); cx.restore(); });
    if(G.flood > .02) for(let y=9;y<54;y++) for(let x=2;x<67;x++){ const d = CITY.waterDepth(x+.5,y+.5); if(d < .02 || block[y][x] || !onScreen(x,y)) continue; const [sx,sy] = iso(x,y); cx.fillStyle = `rgba(96,82,52,${Math.min(.72,.25+d*2.6)})`; cx.beginPath(); cx.moveTo(sx,sy); cx.lineTo(sx+32.5,sy+16.2); cx.lineTo(sx,sy+32.5); cx.lineTo(sx-32.5,sy+16.2); cx.fill(); if((x*7+y*3+Math.floor(t*2))%9===0){ cx.strokeStyle = 'rgba(230,235,230,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(sx-9,sy+15); cx.lineTo(sx+7,sy+15); cx.stroke(); } }
    if(M && M.holes) for(const q of M.holes) if(q.show && onScreen(q.x,q.y)){ const [sx,sy] = iso(q.x,q.y); cx.save(); cx.translate(sx,sy); cx.scale(1,.5); for(let k=0;k<3;k++){ cx.strokeStyle = `rgba(235,245,245,${.75-k*.2})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(0,0,7+k*8,t*5+k*2,t*5+k*2+4.4); cx.stroke(); } cx.restore(); }
    if(G.race) groundRing({x:G.race.T.cps[Math.min(G.race.cp,G.race.T.cps.length-1)][0]+1,y:G.race.T.cps[Math.min(G.race.cp,G.race.T.cps.length-1)][1]}, 'rgba(255,122,58,1)', t); if(G.fare) groundRing(G.fare.at, 'rgba(74,222,128,1)', t);
    if(M && M.w && M.w.lookDir) coneOnGround({x:M.w.x,y:M.w.y,fx:M.w.lookDir[0],fy:M.w.lookDir[1]}, 4.5, .99, 'rgba(255,120,200,.35)');
    for(const m of MISSIONS) if(missionAvailable(m) && m.giver) groundRing(m.giver, 'rgba(255,200,58,1)', t);
    if(M){ const tg = M.def.target(M); if(tg) groundRing(tg, 'rgba(74,222,128,1)', t); }
    if(G.tiffinJob) groundRing(G.tiffinJob.t, 'rgba(74,222,128,1)', t);
  }
  // depth-sorted objects
  const D = [];
  for(const s2 of STATICS){ if(!onScreen(s2.x+s2.w/2, s2.y+s2.d/2)) continue;
    let name = s2.s; if(s2.sig) name = 'p_signal_' + sigState(s2.sig);
    const fade = occluding(s2, name);
    D.push({ x0:s2.x0, y0:s2.y0, x1:s2.x1, y1:s2.y1, draw:() => { s2.fa = (s2.fa===undefined?1:s2.fa) + ((fade ? .28 : 1) - (s2.fa===undefined?1:s2.fa))*.18; spr(name, s2.x, s2.y, 0, s2.fa); },
      night: MAN[name] && MAN[name].night ? () => spr(name, s2.x, s2.y, 0, s2.fa===undefined?1:s2.fa, '_n') : null }); }
  const ent = (e, f) => D.push({ x0:e.x-.25, y0:e.y-.25, x1:e.x+.25, y1:e.y+.25, draw:f });
  for(const c of G.cars){ const p = carXY(c); if(!onScreen(p.x,p.y)) continue; const dn = c.L.ax==='x' ? (c.L.d>0?'px':'nx') : (c.L.d>0?'py':'ny');
    const hx = c.L.ax==='x' ? c.len/2 : .4, hy = c.L.ax==='x' ? .4 : c.len/2;
    D.push({ x0:p.x-hx, y0:p.y-hy, x1:p.x+hx, y1:p.y+hy, draw:() => { spr(`${c.k.s}_${dn}`, p.x, p.y);
      if(G.scene==='play' && c.stopped && sigState(c.L.ax)==='r' && !c.sold){ const [sx,sy] = iso(p.x,p.y,1.5); txt('✿', sx, sy, 14, '#ffe27a', 'center', 700, FU, 'rgba(0,0,0,.6)'); } } }); }
  if(G.train){ const T = G.train; for(let i=0;i<2;i++){ const x = T.x + i*4.1 + 2; if(x-2 > W+1) continue; D.push({ x0:x-2, y0:T.track-.5, x1:x+2, y1:T.track+.5, draw:() => spr('v_train_px', x, T.track) }); } }
  for(const g of G.bags) if(!g.holder && onScreen(g.x,g.y)) ent(g, () => { spr(g.heavy?'i_trunk':'i_bag', g.x, g.y); });
  for(const p of G.peds) if(onScreen(p.x,p.y)) ent(p, () => drawChar(p, p.sp));
  if(G.scene === 'play'){
    for(const c of G.cops) if(onScreen(c.x,c.y)) ent(c, () => drawChar(c, 'havaldar'));
    if(onScreen(pakya.x,pakya.y)) ent(pakya, () => drawChar(pakya, 'pakya'));
    for(const n of NPCS) ent(n, () => drawChar(n, n.sp));
    for(const m of MISSIONS) if(missionAvailable(m) && m.giver && m.giver.sp !== 'kabir') ent(m.giver, () => drawChar(Object.assign({fx:-.5,fy:1}, m.giver), m.giver.sp));
    for(const r of [...G.rides, ...G.jeeps, ...(G.race ? G.race.riv : [])]){ if(!onScreen(r.x,r.y)) continue; const c = Math.abs(Math.cos(r.ang)), q = Math.abs(Math.sin(r.ang)), hx = (r.sp.len*c+.6*q)/2, hy = (r.sp.len*q+.6*c)/2, k = ((Math.round(r.ang/(Math.PI/8))%16)+16)%16;
      D.push({ x0:r.x-hx, y0:r.y-hy, x1:r.x+hx, y1:r.y+hy, draw:() => { spr(`v_${r.kind}_d${k}`, r.x, r.y); if(r.kind==='scooter'){ const f = { fx:Math.cos(r.ang), fy:Math.sin(r.ang) }; const seat = (n,o) => spr(`c_${n}_${dir8(f.fx,f.fy)}_sit`, r.x+f.fx*o, r.y+f.fy*o, .02); const toCam = f.fx+f.fy > 0; const L_ = [[r.pass[0] && r.pass[0].sp,-.42],[r.driver ? r.driver.sp : r.rival ? 'arjun' : null,-.1]]; (toCam ? L_ : L_.reverse()).forEach(([n,o]) => n && seat(n,o)); }
        if(r.siren && Math.sin(t*12) > 0){ const [sx,sy] = iso(r.x,r.y,1.1); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = Math.sin(t*6)>0 ? 'rgba(255,40,30,.35)' : 'rgba(50,90,255,.35)'; cx.beginPath(); cx.arc(sx,sy,34,0,7); cx.fill(); cx.globalCompositeOperation = 'source-over'; } } }); }
    for(const c of G.cows||[]) if(onScreen(c.x,c.y)) ent(c, () => spr('p_cow', c.x, c.y));
    bros.forEach(b => { if(!b.off && !b.ride) ent(b, () => drawChar(b, b.sp)); });
  }
  D.sort((a,b) => { if(a.x1 <= b.x0 + .01 || a.y1 <= b.y0 + .01) return -1; if(b.x1 <= a.x0 + .01 || b.y1 <= a.y0 + .01) return 1; return (a.x0+a.x1+a.y0+a.y1) - (b.x0+b.x1+b.y0+b.y1); });
  D.forEach(d => d.draw());
  if(G.scene === 'play') bros.forEach(b => { if(b.off || b.ride) return; cx.globalAlpha = .38; spr(charSprite(b, b.sp), b.x, b.y); cx.globalAlpha = 1; });
  drawParticles(false); drawPigeons(true);
  // overhead cable bundles
  cx.lineCap = 'round';
  for(const w of WIRES){ if(!onScreen(w.a.x,w.a.y) && !onScreen(w.b.x,w.b.y)) continue;
    const [ax,ay] = iso(w.a.x,w.a.y,w.a.z), [bx,by] = iso(w.b.x,w.b.y,w.b.z), [mx,my] = iso((w.a.x+w.b.x)/2,(w.a.y+w.b.y)/2,(w.a.z+w.b.z)/2 - w.sag*1.6);
    cx.strokeStyle = 'rgba(16,12,10,.62)'; cx.lineWidth = .9; cx.beginPath(); cx.moveTo(ax,ay); cx.quadraticCurveTo(mx,my,bx,by); cx.stroke(); }
  // grade + lights + weather
  postFX(t);
  nightLights(D, onScreen);
  return onScreen;
}

/* ------------------------------------------------------------ WORLD-SPACE UI */
function worldUI(t, onScreen){
  setWorld();
  const M = G.mission;
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver) markerIcon(m.giver, '#ffc83a', m.title.split(' (')[0], t);
  if(M){ const tg = M.def.target(M); if(tg) markerIcon(tg, '#4ade80', '', t); }
  if(G.tiffinJob) markerIcon(G.tiffinJob.t, '#4ade80', `${Math.ceil(G.tiffinJob.time)}s`, t);
  if(G.clickFx && (G.clickFx.t += 1/60) < .6){ const [sx,sy] = iso(G.clickFx.x, G.clickFx.y); const k = G.clickFx.t/.6; cx.save(); cx.translate(sx,sy); cx.scale(1,.5); cx.strokeStyle = `rgba(255,243,218,${1-k})`; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(0,0,8+k*18,0,7); cx.stroke(); cx.restore(); }
  { const [sx,sy] = iso(P.shop.x,P.shop.y,1.1); cx.fillStyle = 'rgba(14,10,8,.8)'; rr(sx-30,sy-12,60,20,10); cx.fill(); txt('₹ UPGRADES', sx, sy+2, 9, '#a6f28a', 'center', 800); }
  for(const c of G.cops) if(c.chase && onScreen(c.x,c.y)){ const [sx,sy] = iso(c.x,c.y,1.95); txt('!', sx, sy, 22, Math.sin(t*14)>0?'#ff4a3a':'#ffd04a', 'center', 900, FD, 'rgba(0,0,0,.8)'); }
  for(const n of NPCS) if(n.name){ const [sx,sy] = iso(n.x,n.y,1.85); txt(n.name, sx, sy, 11, '#ffe8b0', 'center', 700, FU, 'rgba(0,0,0,.7)'); }
  if(onScreen(pakya.x,pakya.y) && hour() >= 20.5){ const [sx,sy] = iso(pakya.x,pakya.y,1.85); txt('Pakya', sx, sy, 11, '#ff9a9a', 'center', 700, FU, 'rgba(0,0,0,.7)'); }
  for(const p of G.peds) if(p.hail && onScreen(p.x,p.y)) markerIcon(p, '#a6f28a', '₹ '+p.hail.dest[0], t);
  bros.forEach(b => { if(b.off) return;
    const [sx,sy] = iso(b.x,b.y,b.h+.62); const ctrl = G.mode==='coop' || G.active===b.id;
    cx.fillStyle = b.col; cx.beginPath(); cx.moveTo(sx-5,sy-10); cx.lineTo(sx+5,sy-10); cx.lineTo(sx,sy-3); cx.closePath(); if(ctrl) cx.fill();
    txt(b.name, sx, sy-14, 11, ctrl ? b.col : 'rgba(255,255,255,.55)', 'center', 800, FU, 'rgba(0,0,0,.65)');
    if(b.hidden && G.heat > 0) txt('hidden in the crowd', sx, sy+6, 10, '#9fd8ff', 'center', 700, FU, 'rgba(0,0,0,.7)');
    if(b.stam < 99){ const [fx2,fy2] = iso(b.x,b.y,0); cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(fx2+18, fy2-24, 7, 0, 7); cx.stroke();
      cx.strokeStyle = b.stam < 25 ? '#ff6a4a' : '#f6ead2'; cx.beginPath(); cx.arc(fx2+18, fy2-24, 7, -Math.PI/2, -Math.PI/2 + Math.PI*2*b.stam/100); cx.stroke(); }
    if(b.prompts && b.prompts[0] && ctrl && !G.card){ const l = b.prompts[0].label.replace(/^\[\w\] /,''); const key = IS_TOUCH ? '●' : b.prompts[0].label[1]==='F' ? 'F' : (b.id===0 || G.mode==='solo' ? 'E' : '/');
      cx.font = `700 12px ${FU}`; const w = cx.measureText(l).width + 40; const y0 = sy-48;
      cx.fillStyle = b.prompts[0].mission ? 'rgba(120,70,0,.92)' : 'rgba(14,10,8,.85)'; rr(sx-w/2, y0, w, 24, 12); cx.fill();
      cx.fillStyle = '#f6ead2'; rr(sx-w/2+4, y0+4, 16, 16, 4); cx.fill(); txt(key, sx-w/2+12, y0+16.5, 11, '#1a120c', 'center', 900, FU);
      txt(l, sx-w/2+26, y0+16.5, 12, '#fff3da', 'left', 700, FU); }
    if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2, w = 90, x0 = sx-w/2, y0 = sy-72;
      cx.fillStyle = 'rgba(0,0,0,.75)'; rr(x0-3,y0-3,w+6,15,7); cx.fill(); cx.fillStyle = '#d4a017'; cx.fillRect(x0+w*.38,y0,w*.24,9); cx.fillStyle = '#fff'; cx.fillRect(x0+w*p-1.5,y0-3,3,15); }
    if(b.bottles) txt(`${b.bottles} bottles`, sx+30, sy+18, 10, '#9fd8ff', 'left', 700, FU, 'rgba(0,0,0,.7)');
    if(b.balloons) txt(`${b.balloons} balloons`, sx+30, sy+32, 10, '#ffb0d0', 'left', 700, FU, 'rgba(0,0,0,.7)');
  });
  if(G.cricket){ const C = G.cricket, b = C.b, [sx,sy] = iso(b.x,b.y,b.h+1.3), p = clamp(C.t/1.25,0,1.25), w = 120;
    cx.fillStyle='rgba(0,0,0,.75)'; rr(sx-w/2-3,sy-3,w+6,16,8); cx.fill(); cx.fillStyle='#3ddc6a'; cx.fillRect(sx-w/2+w*.6,sy,w*.35,10); cx.fillStyle='#d4a017'; cx.fillRect(sx-w/2+w*.72,sy,w*.14,10);
    cx.fillStyle='#fff'; cx.beginPath(); cx.arc(sx-w/2+w*Math.min(p,1), sy+5, 5, 0, 7); cx.fill(); txt(`Ball ${C.ball+1}/${C.balls} · ${C.runs} runs (need 12)`, sx, sy-8, 12, '#fff', 'center', 700, FU, 'rgba(0,0,0,.7)'); }
  for(const f of G.floats){ const [sx,sy] = iso(f.x,f.y,f.z+1); cx.globalAlpha = clamp(f.t,0,1); txt(f.text, sx, sy, 15, f.col, 'center', 800, FU, 'rgba(0,0,0,.75)'); cx.globalAlpha = 1; }
}

/* ------------------------------------------------------------ HUD */
let miniCv = null;
function buildMini(){
  miniCv = document.createElement('canvas'); const s2 = 4; miniCv.width = (W+H)*s2; miniCv.height = (W+H)*s2/2;
  const m = miniCv.getContext('2d'); const C = { t_water:'#2b6a8a', t_sand:'#d9bf86', t_prom:'#cfc2a6', t_foot:'#a99a80', t_road:'#34333a', t_zebra_x:'#4a4a50', t_zebra_y:'#4a4a50', t_plat:'#9a948a', t_plat_edge:'#9a948a', t_track:'#5b4636', t_grass:'#6f8f43', t_dirt:'#8a6a48', t_court:'#948a78' };
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ m.fillStyle = block[y][x] ? '#d8b27a' : (C[tile[y][x]]||'#888'); const px = (x-y)*s2/2 + H*s2/2, py = (x+y)*s2/4;
    m.beginPath(); m.moveTo(px,py); m.lineTo(px+s2/2,py+s2/4); m.lineTo(px,py+s2/2); m.lineTo(px-s2/2,py+s2/4); m.closePath(); m.fill(); }
}
function portraitImg(who){ return IMG['portrait_'+who]; }
function drawPortraitCircle(who, x, y, r, ring){
  const im = portraitImg(who); cx.save(); cx.beginPath(); cx.arc(x,y,r,0,7); cx.fillStyle = '#2a1d14'; cx.fill(); cx.clip();
  if(im && im.naturalWidth) cx.drawImage(im, x-r*1.25, y-r*1.05, r*2.5, r*2.5); cx.restore();
  cx.strokeStyle = ring; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x,y,r,0,7); cx.stroke();
}
function drawMinimap(t){
  if(!miniCv) buildMini(); const R = IS_TOUCH ? 66 : 88, cxm = VW-R-22, cym = IS_TOUCH ? 150+R : VH-R-22, s2 = 4, k = IS_TOUCH ? 1.15 : 1.5;
  const ml = CITY.lead(), mx = ml.x, my = ml.y;
  const mp = (x,y) => [ cxm + ((x-y) - (mx-my))*s2/2*k, cym + ((x+y) - (mx+my))*s2/4*k ];
  cx.save(); cx.beginPath(); cx.arc(cxm,cym,R,0,7); cx.fillStyle = 'rgba(10,8,6,.88)'; cx.fill(); cx.clip();
  const [ox,oy] = mp(0,0); cx.globalAlpha = .92; cx.drawImage(miniCv, ox - H*s2/2*k, oy, miniCv.width*k, miniCv.height*k); cx.globalAlpha = 1;
  if(G.gps){ cx.strokeStyle = '#ff9ad0'; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.beginPath(); G.gps.forEach((p,i) => { const [x,y] = mp(p.x,p.y); i ? cx.lineTo(x,y) : cx.moveTo(x,y); }); cx.stroke(); }
  const dot = (x,y,c,r=4,ring) => { const [px,py] = mp(x,y); cx.fillStyle = c; cx.beginPath(); cx.arc(px,py,r,0,7); cx.fill(); if(ring){ cx.strokeStyle = ring; cx.lineWidth = 1.5; cx.stroke(); } };
  for(const c of G.cops){ dot(c.x,c.y, c.chase ? (Math.sin(t*10)>0?'#ff3030':'#3070ff') : '#6aa0ff', 3); }
  for(const m of MISSIONS) if(missionAvailable(m) && m.giver) dot(m.giver.x, m.giver.y, '#ffc83a', 5.5, '#3a1a00');
  if(G.mission){ const tg = G.mission.def.target(G.mission); if(tg) dot(tg.x,tg.y,'#4ade80',5.5,'#053');}
  if(G.tiffinJob) dot(G.tiffinJob.t.x, G.tiffinJob.t.y, '#4ade80', 5);
  dot(P.home.x,P.home.y,'#ffffff',3.5,'#000'); for(const j of G.jeeps) dot(j.x,j.y,Math.sin(t*12)>0?'#ff3030':'#3070ff',4.5,'#fff'); for(const p of G.peds) if(p.hail) dot(p.x,p.y,'#a6f28a',4,'#052'); if(G.race) G.race.riv.forEach(r => dot(r.x,r.y,'#ff7a3a',4,'#000')); if(G.wp) dot(G.wp.x,G.wp.y,'#ff9ad0',5,'#000');
  bros.forEach(b => { if(!b.off) dot(b.x,b.y,b.col,4.5,'#000'); });
  cx.restore();
  cx.strokeStyle = 'rgba(217,178,106,.9)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(cxm,cym,R,0,7); cx.stroke();
  cx.strokeStyle = 'rgba(217,178,106,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(cxm,cym,R+6,0,7); cx.stroke();
  txt('N', cxm - R*.72, cym - R*.66, 12, '#d9b26a', 'center', 800, FD);
}
function bar(x,y,w,v,col){ cx.fillStyle = 'rgba(255,255,255,.1)'; rr(x,y,w,5,2.5); cx.fill(); cx.fillStyle = col; rr(x,y,Math.max(5,w*v/100),5,2.5); cx.fill(); }
function broCard(b, x, right){
  if(b.off) return; const w = 286, h = 86, y = 16; glass(x, y, w, h, 16);
  drawPortraitCircle(b.sp, right ? x+w-46 : x+46, y+h/2, 32, b.col);
  const tx = right ? x+16 : x+90, inner = 180;
  txt(b.name, tx, y+28, 21, '#fff3da', 'left', 700, FD); txt(`₹${b.pocket}`, tx+inner, y+28, 18, '#a6f28a', 'right', 800, FU);
  const lx = tx, bx = tx+44, bw = inner-44;
  [['Food', b.hunger, '#f0a03c'],['Energy', b.energy, '#5ab8f0'],['Breath', b.stam, '#f6ead2']].forEach(([l,v,c],i) => { txt(l, lx, y+47+i*13, 10, 'rgba(246,234,210,.72)', 'left', 600); bar(bx, y+42+i*13, bw, v, i<2 && v<25 ? '#ff5a4a' : c); });
  const chip = (s2, col, i) => { cx.font = `800 9px ${FU}`; const cw = cx.measureText(s2).width + 12; const cxp = tx + i; cx.fillStyle = col; rr(cxp, y+h+6, cw, 16, 8); cx.fill(); txt(s2, cxp+6, y+h+17.5, 9, '#140c06', 'left', 800); return cw + 4; };
  let off = 0;
  if(G.mode==='solo' && !G.aai) off += chip(b.id===G.active ? 'YOU' : b.ride ? 'RIDING' : 'AI · ' + aiStatus().toUpperCase(), b.id===G.active ? '#a6f28a' : '#9fd8ff', off);
  if(!G.aai && (b.visible > 0 || G.heat > 0)) off += chip('VISIBLE', '#ff9a7a', off);
  if(b.hidden) off += chip('HIDDEN', '#9fd8ff', off);
}
function sunMoon(x, y, h){
  const day = h >= 6 && h < 19.3;
  if(day){ const g = cx.createRadialGradient(x,y,2,x,y,14); g.addColorStop(0,'#fff6c8'); g.addColorStop(.5,'#ffc24a'); g.addColorStop(1,'rgba(255,170,60,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x,y,14,0,7); cx.fill(); }
  else { cx.fillStyle = '#e8ecff'; cx.beginPath(); cx.arc(x,y,7,0,7); cx.fill(); cx.fillStyle = 'rgba(14,10,8,1)'; cx.beginPath(); cx.arc(x+3.5,y-2.5,6.5,0,7); cx.fill(); }
}
let objAnim = { key:'', t:0 };
function drawHUD(t){
  setScreen();
  broCard(bros[0], 16, false); broCard(bros[1], VW-302, true);
  // clock
  const cw = 300, x0 = VW/2-cw/2; glass(x0, 16, cw, 64, 32);
  sunMoon(x0+34, 48, hour());
  txt(`Day ${G.day}`, x0+60, 42, 13, 'rgba(246,234,210,.7)', 'left', 600); txt(fmtTime(G.minute), x0+60, 64, 22, '#fff3da', 'left', 700, FD);
  txt(`₹${G.savings}`, x0+cw-22, 42, 16, '#a6f28a', 'right', 800); txt('dabba', x0+cw-22, 56, 9, 'rgba(246,234,210,.55)', 'right', 600);
  txt(`♥ ${G.bond}`, x0+cw-22, 72, 11, '#ff9ad0', 'right', 800);
  for(let i=0;i<5;i++){ const on = i < G.heat, sx = VW/2 - 52 + i*26, sy = 104;
    cx.font = `900 22px ${FD}`; cx.textAlign = 'center'; cx.fillStyle = on ? (Math.sin(t*9+i)>0 ? '#ff4a3a' : '#ffd04a') : 'rgba(255,255,255,.18)'; if(on){ cx.shadowColor = '#ff4a3a'; cx.shadowBlur = 12; } cx.fillText('★', sx, sy); cx.shadowBlur = 0; }
  // objective
  const g = goal(); const lines = [];
  if(G.mission) lines.push([G.mission.def.title.replace(/ \(.*\)/,''), 'title'], [G.mission.def.objective(G.mission), 'body']);
  else { const m = MISSIONS.find(m => !G.flags[m.id] && m.need()); if(m) lines.push([m.title.replace(/ \(.*\)/,''), 'title'], [`Find ${m.giver.name}. Follow the gold marker.`, 'body']);
    else { const nm = MISSIONS.find(m => !G.flags[m.id]); if(nm && nm.id==='ledger' && G.flags.room) lines.push([nm.title.replace(/ \(.*\)/,''), 'title'], ['Pakya waits at his corner after 7 PM.', 'body']); } }
  if(g) lines.push([`Dabba goal · ₹${G.savings} / ${g.amt} · ${g.title}`, 'goal']);
  if(G.tiffinJob) lines.push([`Tiffin run · ${Math.ceil(G.tiffinJob.time)}s`, 'goal']);
  if(G.ending) lines.push([`Ending reached · ${G.ending}`, 'goal']);
  const key = lines.map(l => l[0]).slice(0,1).join(); if(key !== objAnim.key){ objAnim = { key, t:0 }; } objAnim.t += 1/60;
  if(lines.length){ const slide = (1 - Math.min(1, objAnim.t*3)) * -40; cx.font = `600 12.5px ${FU}`; const w = Math.max(320, Math.min(VW*.5, 36+Math.max(...lines.map(l => cx.measureText(l[0]).width)))), hh = 18 + lines.length*20; const ox = 16 + slide, oy = 128;
    glass(ox, oy, w, hh, 12, .55); cx.fillStyle = '#ffc83a'; cx.fillRect(ox, oy+10, 3, hh-20);
    lines.forEach(([s2,k],i) => { cx.save(); cx.beginPath(); cx.rect(ox, oy, w-10, hh); cx.clip();
      if(k==='title') txt(s2, ox+16, oy+24+i*20, 16, '#ffc83a', 'left', 700, FD); else txt(s2, ox+16, oy+24+i*20, 12.5, k==='goal' ? '#a6f28a' : '#f6ead2', 'left', 600); cx.restore(); }); }
  // off-screen arrow
  CITY.hud(t); const cur = CITY.currentTarget();
  const tg = cur || (G.mission ? null : (MISSIONS.find(m => missionAvailable(m)) || {}).giver);
  if(tg){ const [wx,wy] = iso(tg.x,tg.y); const [sx,sy] = window.R3 && R3.active() ? R3.projectHUD(tg) : toScreen(wx,wy);
    if(sx < 30 || sy < 30 || sx > VW-30 || sy > VH-30){ const ang = Math.atan2(sy-VH/2, sx-VW/2); const rr2 = Math.min(VW,VH)/2-70, ex = VW/2 + Math.cos(ang)*rr2, ey = VH/2 + Math.sin(ang)*rr2;
      cx.save(); cx.translate(ex,ey); cx.rotate(ang); cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillStyle = cur ? '#4ade80' : '#ffc83a'; cx.beginPath(); cx.moveTo(20,0); cx.lineTo(-10,-13); cx.lineTo(-4,0); cx.lineTo(-10,13); cx.closePath(); cx.fill(); cx.restore(); } }
  drawMinimap(t);
  // subtitles
  let y = VH - 40;
  for(let i=G.toasts.length-1;i>=0;i--){ const tt = G.toasts[i]; cx.globalAlpha = clamp(tt.t,0,1);
    cx.font = `500 15px ${FU}`; const tw = Math.min(VW-420, cx.measureText(tt.text).width); cx.font = `800 12px ${FU}`; const ww = tt.who ? cx.measureText(tt.who.toUpperCase()).width + 12 : 0;
    const gx = VW/2 - (tw+ww)/2; const gr = cx.createLinearGradient(gx-60,0,gx+tw+ww+60,0); gr.addColorStop(0,'rgba(10,6,4,0)'); gr.addColorStop(.15,'rgba(10,6,4,.7)'); gr.addColorStop(.85,'rgba(10,6,4,.7)'); gr.addColorStop(1,'rgba(10,6,4,0)');
    cx.fillStyle = gr; cx.fillRect(gx-60, y-19, tw+ww+120, 28);
    if(tt.who) txt(tt.who.toUpperCase(), gx, y, 12, '#ffc83a', 'left', 800);
    cx.save(); cx.beginPath(); cx.rect(gx+ww, y-20, tw, 30); cx.clip(); txt(tt.text, gx+ww, y, 15, '#f6ead2', 'left', 500); cx.restore(); cx.globalAlpha = 1; y -= 32; }
  const help = G.mode==='coop' ? 'P1  WASD · E · F drive · Shift      P2  Arrows · / · RShift      M map · Esc menu' : 'WASD move · E use · F drive · Shift sprint · M map · V camera · Q swap · Esc menu';
  if(!IS_TOUCH) txt(help, 18, VH-14, 11, 'rgba(255,240,210,.45)', 'left', 600);
}

/* ------------------------------------------------------------ DIALOGUE (cinematic) */
function drawDialogue(){
  const lb = G.lb||0, bh = VH*.09*lb; setScreen();
  cx.fillStyle = '#000'; cx.fillRect(0,0,VW,bh); cx.fillRect(0,VH-bh,VW,bh);
  if(!G.card) return;
  const c = G.card, w = Math.min(1040, VW-80), x = VW/2 - w/2;
  cx.font = `500 18px ${FU}`; const lines = wrap(c.text, w-330);
  const chH = c.choices ? c.choices.length*38 + 16 : 0, hgt = clamp(96 + lines.length*26 + chH, 150 + (c.choices?40:0), VH*.78), y = VH - bh - hgt - 18;
  const g = cx.createLinearGradient(0,y,0,y+hgt); g.addColorStop(0,'rgba(22,14,9,.93)'); g.addColorStop(1,'rgba(12,8,5,.96)');
  cx.fillStyle = g; rr(x,y,w,hgt,18); cx.fill(); cx.strokeStyle = 'rgba(255,200,120,.25)'; cx.lineWidth = 1.2; rr(x+.5,y+.5,w-1,hgt-1,18); cx.stroke();
  // portrait rising above the panel
  const im = portraitImg(c.who); const ps = 300;
  if(im && im.naturalWidth){ cx.save(); cx.beginPath(); cx.rect(x-20, y-ps+hgt-10, ps, ps); cx.clip();
    const pg = cx.createRadialGradient(x+130, y+hgt-130, 10, x+130, y+hgt-130, 170); pg.addColorStop(0,'rgba(255,190,110,.35)'); pg.addColorStop(1,'rgba(255,190,110,0)'); cx.fillStyle = pg; cx.fillRect(x-20,y-ps+hgt-10,ps,ps);
    cx.drawImage(im, x-10, y+hgt-ps-4, ps, ps); cx.restore(); }
  txt(c.title, x+300, y+44, 26, '#ffc83a', 'left', 700, FD);
  const shown = Math.floor((c.t||0)*55); let n = 0;
  cx.save(); cx.beginPath(); cx.rect(x+290, y+56, w-310, hgt-70); cx.clip();
  lines.forEach((l,i) => { const rem = shown - n; n += l.length + 1; if(rem <= 0) return; txt(l.slice(0, rem), x+300, y+82+i*26, 18, '#f6ead2', 'left', 500); });
  cx.restore();
  if(c.choices){ if(shown >= c.text.length) CITY.drawChoices(x+300, y+hgt-chH-6, w-324); return; }
  if(shown >= c.text.length){ const a = .5 + .5*Math.sin(performance.now()/180); txt('▸', x+w-30, y+hgt-20, 20, `rgba(255,200,58,${a})`, 'center', 900); }
  txt(`${G.cards.length ? G.cards.length + ' more  ·  ' : ''}${IS_TOUCH ? 'Tap' : 'Enter / E'}`, x+w-50, y+hgt-20, 11, 'rgba(246,234,210,.45)', 'right', 600);
}

/* ------------------------------------------------------------ BANNERS */
function drawBanner(){
  const B_ = G.banner; if(!B_) return; setScreen();
  const dur = B_.kind==='fail' ? 6 : 3.6, t = B_.t, a = clamp(Math.min(t/.35, (dur-t)/.6), 0, 1), sc = 1 + (1-Math.min(1,t/.35))*.12;
  cx.save(); cx.globalAlpha = a;
  if(B_.kind === 'day'){ cx.fillStyle = `rgba(0,0,0,${clamp(1.4 - t/2.2, 0, 1)})`; cx.fillRect(0,0,VW,VH); }
  const cy = B_.kind==='start' ? VH*.26 : VH*.42;
  cx.translate(VW/2, cy); cx.scale(sc, sc);
  if(B_.kind !== 'day'){ const gr = cx.createLinearGradient(-VW/2,0,VW/2,0); gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(.3,'rgba(0,0,0,.6)'); gr.addColorStop(.7,'rgba(0,0,0,.6)'); gr.addColorStop(1,'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(-VW/2, -70, VW, 130); }
  const col = B_.kind==='fail' ? '#ff5a4a' : B_.kind==='pass' ? '#ffc83a' : '#fff3da';
  if(B_.kind === 'start'){ spaced((B_.sub || 'MISSION').toUpperCase(), 0, -30, 13, '#ffc83a', 8, 800); txt(B_.title, 0, 22, 56, '#fff3da', 'center', 700, FD); }
  else if(B_.kind === 'day'){ txt(B_.title, 0, 10, 84, '#fff3da', 'center', 600, FD); spaced((B_.sub||'').toUpperCase(), 0, 50, 13, '#ffc83a', 8, 700); }
  else { cx.shadowColor = col; cx.shadowBlur = 24; spaced(B_.title, 0, 6, 56, col, 6, 800, FD); cx.shadowBlur = 0;
    if(B_.sub) txt(B_.sub, 0, 44, 18, '#f6ead2', 'center', 600);
    if(B_.kind==='fail' && G.retryDef) spaced(IS_TOUCH ? 'TAP RETRY' : 'R / Y  —  RETRY', 0, 76, 12, 'rgba(246,234,210,.8)', 4, 800); }
  cx.restore();
}

/* ------------------------------------------------------------ MENUS */
function menuItems(id){
  const hasSave = !!localStorage.getItem('dobhai_save');
  if(id === 'main') return [ ...(hasSave ? [['Continue', () => begin(JSON.parse(localStorage.getItem('dobhai_save')).G.mode||'solo', true)]] : []),
    ['New Game · Single Player', () => begin('solo')], ...(!IS_TOUCH || (navigator.getGamepads && [...navigator.getGamepads()].filter(Boolean).length >= 2) ? [['New Game · Co-op (2 players)', () => begin('coop')]] : []), ['Settings', () => openMenu('settings')], ['Controls', () => openMenu('controls')],
    ...(window.process || /Electron/.test(navigator.userAgent) ? [['Quit', () => window.close()]] : []) ];
  if(id === 'pause') return [ ['Resume', () => { G.menu = null; }], ['Settings', () => openMenu('settings')], ['Controls', () => openMenu('controls')], ['Save & Quit to Title', () => { save(); G.menu = null; G.scene = 'title'; if(window.R3) R3.hide(); openMenu('main'); camSnap = true; }] ];
  if(id === 'settings') return [ [`Music   ◂ ${Math.round(S.music*100)}% ▸`, null, d => { S.music = clamp(S.music + d*.1, 0, 1); saveSettings(); }],
    [`Sound   ◂ ${Math.round(S.sfx*100)}% ▸`, null, d => { S.sfx = clamp(S.sfx + d*.1, 0, 1); saveSettings(); AUD.sfx('coin'); }],
    [`Voices   ◂ ${Math.round(S.voice*100)}% ▸`, null, d => { S.voice = clamp(S.voice + d*.1, 0, 1); saveSettings(); }],
    [`Camera   ◂ ${CAM_NAMES[CAM.mode]} ▸`, () => cycleCamera(), d => setCamera(['iso','third','first'][((['iso','third','first'].indexOf(CAM.mode) + d) + 3) % 3])],
    [`Mouse sensitivity   ◂ ${CAM.sens.toFixed(1)} ▸`, null, d => { CAM.sens = clamp(CAM.sens + d*.2, .2, 3); }],
    [`Screen shake   ◂ ${S.shake ? 'On' : 'Off'} ▸`, () => { S.shake = !S.shake; saveSettings(); }, () => { S.shake = !S.shake; saveSettings(); }],
    [`3D graphics   ◂ ${S.gfx ? ['','Low','Medium','High','Ultra'][S.gfx] : 'Auto'+(window.R3 && R3.ready ? ' ('+R3.qName()+')' : '')} ▸`, null, d => { S.gfx = ((S.gfx||0)+d+5)%5; saveSettings(); if(R3.ready) R3.applyQ(); }],
    [`Frame limit   ◂ ${S.cap||'Off'} ▸`, null, d => { const o = [0,60,30]; S.cap = o[(o.indexOf(S.cap||0)+d+3)%3]; saveSettings(); }],
    [`Show FPS   ◂ ${S.fps ? 'On' : 'Off'} ▸`, () => { S.fps = !S.fps; saveSettings(); }, () => { S.fps = !S.fps; saveSettings(); }],
    [`Fullscreen   ◂ ${document.fullscreenElement ? 'On' : 'Off'} ▸`, toggleFull, toggleFull], ['Back', back] ];
  if(id === 'controls') return [['Back', back]];
  if(id === 'shop') return [ ...UPGRADES.map(u => [`${G.up[u.k] ? '✓ ' : ''}${u.name}  ·  ${G.up[u.k] ? 'owned' : '₹' + u.cost}`, () => buyUp(u)]), ['Back', () => { G.menu = null; }] ];
  return [];
}
const UPGRADES = [
  { k:'kit',   name:'Polish kit',   cost:150, desc:'Wider gold zone when polishing shoes.' },
  { k:'strap', name:'Coolie strap', cost:200, desc:'Carry bags, trunks and bricks 25% faster.' },
  { k:'shoes', name:'Real shoes',   cost:250, desc:'Sprint ~60% longer before you run out of breath.' },
  { k:'lock',  name:'Lock tin',     cost:300, desc:'Nobody can rifle your pockets if you sleep outside.' },
];
function buyUp(u){ if(G.up[u.k]) return; if(G.savings < u.cost){ AUD.sfx('fail'); toast(`Need ₹${u.cost} in the dabba. You have ₹${G.savings}.`, 'Shop'); return; }
  G.savings -= u.cost; G.up[u.k] = true; AUD.sfx('pass'); toast(`${u.name}: ${u.desc}`, 'Upgrade'); save(); }
function toggleFull(){ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(()=>{}); }
function openMenu(id){ G.menu = { id, sel:0, prev:G.menu }; AUD.sfx('ui'); }
function back(){ G.menu = G.menu && G.menu.prev ? Object.assign(G.menu.prev, {}) : (G.scene==='title' ? { id:'main', sel:0 } : null); AUD.sfx('ui'); }
function menuInput(){
  if(!G.menu) openMenu('main');
  if(G.menu.id === 'map'){ if(take('Escape') || take('KeyM') || take('PadB0') || take('PadStart0')) G.menu = null; return; }
  const m = G.menu, items = menuItems(m.id);
  if(take('ArrowUp') || take('KeyW') || take('PadUp0') || take('PadUp1')){ m.sel = (m.sel + items.length - 1) % items.length; AUD.sfx('ui'); }
  if(take('ArrowDown') || take('KeyS') || take('PadDown0') || take('PadDown1')){ m.sel = (m.sel + 1) % items.length; AUD.sfx('ui'); }
  const it = items[m.sel]; if(!it) return;
  if(take('ArrowLeft') || take('KeyA') || take('PadLeft0')) it[2] && it[2](-1);
  if(take('ArrowRight') || take('KeyD') || take('PadRight0')) it[2] && it[2](1);
  if(take('Enter') || take('Space') || take('KeyE') || take('PadA0') || take('PadA1')){ AUD.init(); if(it[1]) { AUD.sfx('ui'); it[1](); } else if(it[2]) it[2](1); }
  if(take('Escape') || take('PadB0') || take('PadB1') || take('PadStart0')){ if(m.id === 'pause' || m.id === 'shop') G.menu = null; else if(m.id !== 'main') back(); }
}
function drawMenu(t){
  const m = G.menu; if(!m) return; setScreen(); if(m.id === 'map'){ G.menuRects = []; CITY.drawMap(t); return; }
  const title = m.id === 'main';
  if(!title){ cx.fillStyle = 'rgba(6,4,2,.6)'; cx.fillRect(0,0,VW,VH); }
  const x0 = title ? Math.max(60, VW*.07) : VW/2 - 220, y0 = m.id==='controls' ? Math.max(92, VH/2-290) : title ? Math.max(VH*.52, (VH < 640 ? VH*.1 + Math.min(132, VW/9, VH*.2)*.82 + 80 : 0)) : VH*.32;
  if(!title){ glass(x0-40, y0-80, 560, (menuItems(m.id).length)*52 + 120 + (m.id==='controls'?450:0), 22, .85);
    txt({ pause:'Paused', settings:'Settings', controls:'Controls', shop:'Upgrades' }[m.id] || '', x0, y0-30, 34, '#ffc83a', 'left', 700, FD);
    if(m.id==='shop'){ const u = UPGRADES[m.sel]; txt(`Dabba: ₹${G.savings}`, x0+440, y0-30, 16, '#a6f28a', 'right', 800); if(u) txt(u.desc, x0, y0 + 20 + UPGRADES.length*48 + 44, 14, 'rgba(246,234,210,.7)', 'left', 500); } }
  if(m.id === 'controls'){
    const rows = [['Move','WASD  /  Arrows (P2)  /  Left stick'],['Interact / work','E  /  /  (P2)  /  A'],['Sprint','Shift  /  Right Shift (P2)  /  X or RT'],['Retry failed mission','R  /  Y'],
      ['Solo: swap brother','Q  /  Y'],['Drive / get out','F   ·   Space drift · H horn · R radio'],['City map + GPS','M'],['Solo: wait / follow','T'],['Solo: send to work','G'],['Zoom','Mouse wheel  /  + −'],['Camera','V  —  isometric / third / first person'],['Mouse (3D)','Click to look · Left click act · Right click sprint'],['Mouse (iso)','Click ground to walk · click a stall/NPC to use'],['Menu','Esc  /  Start']];
    rows.forEach((r,i) => { txt(r[0], x0, y0+20+i*30, 14, 'rgba(246,234,210,.65)', 'left', 600); txt(r[1], x0+200, y0+20+i*30, 14, '#fff3da', 'left', 700); });
  }
  const items = menuItems(m.id), oy = m.id==='controls' ? y0 + 435 : y0;
  G.menuRects = [];
  items.forEach((it,i) => { const sel = i === m.sel, y = oy + 20 + i*48; G.menuRects.push({ x:(x0-20)*uiS, y:(y-28)*uiS, w:440*uiS, h:44*uiS, i });
    if(sel){ const g = cx.createLinearGradient(x0-20,0,x0+420,0); g.addColorStop(0,'rgba(255,200,58,.28)'); g.addColorStop(1,'rgba(255,200,58,0)'); cx.fillStyle = g; cx.fillRect(x0-20, y-28, 440, 40); cx.fillStyle = '#ffc83a'; cx.fillRect(x0-20, y-28, 3, 40); }
    txt(it[0], x0 + (sel ? 6 : 0), y, title ? 24 : 21, sel ? '#fff3da' : 'rgba(246,234,210,.62)', 'left', sel ? 700 : 500, FD); });
}
function drawTitle(t){
  setScreen();
  const g = cx.createLinearGradient(0,0,VW*.62,0); g.addColorStop(0,'rgba(10,6,3,.86)'); g.addColorStop(.6,'rgba(10,6,3,.45)'); g.addColorStop(1,'rgba(10,6,3,0)'); cx.fillStyle = g; cx.fillRect(0,0,VW,VH);
  const x0 = Math.max(60, VW*.07);
  if(!ready()){ txt(`Loading the city… ${Math.floor(loaded/Math.max(1,total)*100)}%`, x0, VH*.6, 18, '#fff3da', 'left', 600); return; }
  const short = VH < 640, top = short ? VH*.1 : VH*.17, L = Math.min(132, VW/9, VH*(short ? .2 : .19));
  spaced('A FOLK WITH FOLKS GAME', x0, top, 12, '#ffc83a', 6, 800, FU, 'left');
  txt('Do Bhai', x0-4, top + L*.82, L, '#fff3da', 'left', 800, FD);
  spaced('THE INVISIBLE CITY', x0+4, top + L*.82 + 42, short ? 15 : 18, 'rgba(255,224,168,.92)', 9, 700, FU, 'left');
  if(!short) txt('Nobody in this city sees two street kids. That is exactly why they can see everything.', x0+4, top + L*.82 + 80, 16, 'rgba(246,234,210,.72)', 'left', 500, FD);
  const pa = portraitImg('arjun'), pk = portraitImg('kabir');
  if(pa && pa.naturalWidth && VW > 1100){ const s2 = Math.min(VH*.55, 420); cx.save(); cx.globalAlpha = .96; cx.drawImage(pa, VW - s2*1.7, VH - s2 - 10, s2, s2); cx.drawImage(pk, VW - s2*1.02, VH - s2*.86 - 10, s2*.86, s2*.86); cx.restore(); }
  drawMenu(t);
  txt(IS_TOUCH ? 'v0.9 · Tap to choose · Play in landscape' : 'v0.9 · V: camera · Gamepad supported', x0, VH-26, 11, 'rgba(246,234,210,.4)', 'left', 600);
  if(VW > 900) txt('Sound effects: elevenlabs.io · Voices: Besura (Kokoro) · 3D scans: Poly Haven', VW-24, VH-10, 10, 'rgba(246,234,210,.4)', 'right', 500);
}
function drawVote(t){
  setScreen(); cx.fillStyle = 'rgba(5,3,2,.9)'; cx.fillRect(0,0,VW,VH); const v = G.vote;
  spaced('THE SECRET VOTE', VW/2, VH*.16, 40, '#ffc83a', 10, 800, FD);
  txt('Marine Drive, dawn. Sawant waits. Each brother decides alone.', VW/2, VH*.16+44, 17, 'rgba(246,234,210,.8)', 'center', 500, FD);
  const box = (x, b, chosen, keysTxt) => { glass(x-190, VH*.3, 380, 360, 20, .9); const im = portraitImg(b.sp); if(im && im.naturalWidth) cx.drawImage(im, x-130, VH*.3+10, 260, 260);
    txt(b.name, x, VH*.3+296, 26, b.col, 'center', 700, FD); txt(chosen ? 'DECIDED' : keysTxt, x, VH*.3+334, 15, chosen ? '#a6f28a' : '#fff3da', 'center', 800); };
  box(VW/2-220, bros[0], v.a, IS_TOUCH ? 'TAP: left TAKE · right EXPOSE' : 'A = TAKE   ·   D = EXPOSE'); box(VW/2+220, bros[1], v.k, G.mode==='solo' ? 'decides by your bond' : '← = TAKE   ·   → = EXPOSE');
}

/* ------------------------------------------------------------ FRAME */
function render(t){
  uiOff(); setScreen();
  const three = window.R3 && R3.active();
  if(three){ cx.clearRect(0,0,VW,VH); } else { if(window.R3) R3.hide(); cx.fillStyle = '#0d0a08'; cx.fillRect(0,0,VW,VH); }
  if(!ready()){ uiOn(); drawTitle(t); uiOff(); return; }
  if(window.CAM && CAM.mode !== 'iso' && !three && G.scene === 'play'){ /* 3D still loading */ }
  const onScreen = three ? R3.draw(t) : renderWorld(t);
  if(G.scene === 'title'){ weatherAndGrain(t); uiOn(); drawTitle(t); uiOff(); if(window.drawTouchUI) drawTouchUI(t); return; }
  if(three) R3.worldUI(t); else worldUI(t, onScreen);
  if(!three) weatherAndGrain(t);
  if(window.CAM && CAM.mode !== 'iso' && !three){ setScreen(); cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(0,0,VW,VH); const lp = window.R3 ? R3.progress : 0, bw = Math.min(360,VW*.6); txt('Building the 3D city…', VW/2, VH/2, 22, '#fff3da', 'center', 700, FD); cx.fillStyle = 'rgba(255,243,218,.18)'; cx.fillRect(VW/2-bw/2,VH/2+18,bw,4); cx.fillStyle = '#ffc83a'; cx.fillRect(VW/2-bw/2,VH/2+18,bw*lp,4); }
  uiOn();
  if(G.lb < .99) drawHUD(t);
  drawDialogue();
  drawBanner();
  if(G.scene === 'vote') drawVote(t);
  if(G.menu) drawMenu(t);
  uiOff();
  if(window.drawTouchUI) drawTouchUI(t);
}
let last = performance.now();
// One bad frame must never freeze the game: the next frame is booked first and errors are logged, not thrown.
let errN = 0, fpsA = 16.7, fpsW = 16.7;
function logError(where, e){ errN++; if(errN > 20) return; console.error(where, e); try{ const l = JSON.parse(localStorage.getItem('dobhai_errors')||'[]'); l.push(`${new Date().toISOString()} ${where} ${e && e.stack || e}`.slice(0,600)); localStorage.setItem('dobhai_errors', JSON.stringify(l.slice(-10))); }catch(_){} }
function frame(now){
  requestAnimationFrame(frame);
  if(S.cap && now-last < 1000/S.cap-2) return;
  const ms = now-last, dt = Math.min(.05, ms/1000); last = now; fpsA += (ms-fpsA)*.05; fpsW = Math.max(ms, fpsW-(fpsW-fpsA)*.02);
  try{ update(dt); }catch(e){ logError('update', e); }
  try{ render(now/1000); }catch(e){ logError('render', e); }
  AUD.card(G.scene==='play' && !G.menu ? G.card : null); AUD.frame(dt, { menu:!!G.menu, title:G.scene==='title', card:!!G.card });
  if(S.fps){ uiOn(); cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(VW/2-86, 6, 172, 22); txt(`${Math.round(1000/fpsA)} fps · worst ${Math.round(fpsW)} ms${window.R3 && R3.ready ? ' · '+R3.qName() : ''}`, VW/2, 21, 12, '#fff3da', 'center', 600); uiOff(); }
}
// Leaving the window pauses the game, silences it and saves.
function away(){ if(G.scene==='play'){ for(const k in keys) keys[k] = false; if(!G.menu && !G.card && !G.race) openMenu('pause'); if(!G.mission) save(); } }
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => { if(document.hidden) away(); AUD.sleep(document.hidden); last = performance.now(); });
saveSettings();
addEventListener('load', () => { last = performance.now(); requestAnimationFrame(frame); });   // every script must be in before the first tick
{ let m = null; try{ m = sessionStorage.getItem('dobhai_new'); sessionStorage.removeItem('dobhai_new'); }catch(e){} if(m){ const w = setInterval(() => { if(ready() && window.CITY && window.setCamera){ clearInterval(w); begin(m); } }, 60); } }
window.__DB = { G, bros, MISSIONS, P, block, STATICS, startMission, blocked, PARTS, AUD };
