/* =====================================================================
   DO BHAI v0.6 — THE OPEN CITY
   Rides (scooter / auto / taxi), police jeeps, auto-rickshaw fares, races,
   tabletop skill checks (d20 + stat + bond), street encounters, Aai's chalk suns,
   city map + GPS, and two playable story chapters: "Shanta" and "26 July".
   Rule of this city: nobody dies. People dive, shout, haggle, forgive.
   ===================================================================== */
'use strict';
Object.assign(G, { rides:[], jeeps:[], fare:null, race:null, suns:{}, wp:null, flood:0, aai:false, streak:0, station:0, encT:70, known:{},
  stats:{ arjun:{ grit:6, hustle:4, heart:3, smart:4 }, kabir:{ grit:2, hustle:6, heart:7, smart:5 } }, xp:{} });
Object.assign(P, { garage:{x:80,y:32.4}, race:{x:46.5,y:4}, church:{x:70.5,y:32.6}, dargah:{x:29,y:60.6}, studio:{x:79.5,y:60.4}, lighthouse:{x:108,y:10.6}, docks:{x:98,y:57.6}, mill:{x:45,y:59.7}, bungalow:{x:78.5,y:14.7}, glass:{x:102.5,y:32.6}, juhu:{x:9,y:86.2}, potters:{x:7.8,y:60.6}, maidan2:{x:30,y:82}, dadar:{x:75.5,y:38.6}, tea3:{x:9.5,y:64.6}, tea4:{x:82.6,y:37.2}, vada2:{x:79.5,y:37.6}, vada3:{x:6.5,y:80.4} });
ACTS.push({ at:P.tea3, label:() => '[E] Cutting chai ₹10', act:chaiAct }, { at:P.tea4, label:() => '[E] Cutting chai ₹10', act:chaiAct },
  ...[P.vada2,P.vada3].map(at => ({ at, label:() => '[E] Vada pav ₹15', act:b => { if(spend(b,15)) b.hunger = Math.min(100,b.hunger+35); } })));

const CITY = window.CITY = (() => {
  const STAT = { grit:'Grit', hustle:'Hustle', heart:'Heart', smart:'Street-smarts' };
  const lead = () => bros[G.mode==='solo' ? G.active : 0];
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const los = (a, b) => { const d = dist(a,b), n = Math.ceil(d*2); for(let i=1;i<n;i++){ const x = a.x+(b.x-a.x)*i/n, y = a.y+(b.y-a.y)*i/n; if(block[Math.floor(y)]?.[Math.floor(x)]) return false; } return true; };

  /* ------------------------------------------------ DISTRICTS */
  const DISTRICTS = [ ['Chowpatty',0,0,20,8],['Marine Drive',20,0,112,8],['Marine Lines',0,8,20,24],['Fort',20,8,38,24],['Churchgate',38,8,66,24],['Malabar Hill',66,8,92,24],['Koliwada',92,8,112,24],
    ['Girgaon',0,24,20,50],['Crawford Bazaar',20,24,38,50],['Sawant Infra Site',38,24,57,50],['Charni Lane',57,24,66,50],['Dadar',66,24,92,50],['Glass City',92,24,112,50],
    ['Kumbharwada',0,50,38,75],['Girangaon Mills',38,50,66,75],['Chitra Nagari',66,50,92,75],['Mazgaon Docks',92,50,112,96],['Juhu Side',0,75,20,96],['Shivaji Maidan',20,75,38,96],['Lalbaug',38,75,92,96] ];
  const districtOf = e => (DISTRICTS.find(d => e.x>=d[1] && e.y>=d[2] && e.x<d[3] && e.y<d[4]) || ['Bambai'])[0];
  let dName = '', dT = 0;

  /* ------------------------------------------------ TABLETOP CHECKS */
  const bondMod = () => Math.floor((G.bond-50)/15);
  const together = () => !bros[1].off && dist(bros[0], bros[1]) < 4;
  function odds(ch, who){ const mod = G.stats[who.sp]?.[ch.stat] ?? 5; let p = clamp((21 - (ch.dc - mod - bondMod()))/20, .05, .95); return together() ? 1 - (1-p)*(1-p) : p; }
  function ask(who, title, text, options, by){ // options: [{label, check:{stat,dc}, cost, fn(ok, roll)}]
    G.cards.push({ who, title, text, choices:options.filter(o => !o.if || o.if()), sel:0, by: by || lead() }); if(!G.card) G.card = G.cards.shift();
    if(document.pointerLockElement) document.exitPointerLock(); }
  function resolve(card){ const r = card.roll, o = r ? r.opt : card.choices[card.sel]; G.card = G.cards.shift() || null; if(o.fn) o.fn(r ? r.ok : true, r); }
  function choiceInput(dt){
    const c = G.card;
    if(c.roll){ c.roll.t += dt; if(!c.roll.snd && c.roll.t > .95){ c.roll.snd = 1; AUD.sfx(c.roll.ok ? 'pass' : 'fail'); } if((c.roll.t > 1.1 && advance()) || c.roll.t > 3.2) resolve(c); return; }
    const n = c.choices.length;
    if(take('ArrowUp')||take('KeyW')||take('PadUp0')){ c.sel = (c.sel+n-1)%n; AUD.sfx('ui'); } if(take('ArrowDown')||take('KeyS')||take('PadDown0')){ c.sel = (c.sel+1)%n; AUD.sfx('ui'); }
    let go = advance(); for(let i=0;i<n;i++) if(take('Digit'+(i+1))){ c.sel = i; go = true; }
    if(!go) return; const o = c.choices[c.sel];
    if(o.cost && bros.reduce((s2,b) => s2+b.pocket,0) < o.cost){ AUD.sfx('fail'); toast(`You need ₹${o.cost} in your pockets.`); return; }
    if(o.cost){ let left = o.cost; for(const b of bros){ const x = Math.min(left,b.pocket); b.pocket -= x; left -= x; } AUD.sfx('spend'); }
    if(!o.check){ AUD.sfx('ui'); resolve(c); return; }
    const by = G.stats[c.by.sp] ? c.by : bros[0], mod = G.stats[by.sp][o.check.stat] + bondMod(), a = 1+Math.floor(Math.random()*20), b2 = 1+Math.floor(Math.random()*20), adv = together(), nat = adv ? Math.max(a,b2) : a;
    const ok = nat === 20 || (nat !== 1 && nat + mod >= o.check.dc); c.roll = { opt:o, nat, low: adv ? Math.min(a,b2) : null, mod, dc:o.check.dc, ok, t:0 }; AUD.sfx('dice');
    if(ok){ const k = by.sp+o.check.stat; G.xp[k] = (G.xp[k]||0)+1; if(G.xp[k] >= 3 && G.stats[by.sp][o.check.stat] < 12){ G.xp[k] = 0; G.stats[by.sp][o.check.stat]++; toast(`${by.name}'s ${STAT[o.check.stat]} is now ${G.stats[by.sp][o.check.stat]}.`, 'Seekh liya'); } }
  }
  function drawChoices(x, y, w){ // called by drawDialogue once the text is out
    const c = G.card; G.choiceRects = [];
    if(c.roll){ const r = c.roll, spin = r.t < .9, n = spin ? 1+Math.floor(Math.random()*20) : r.nat, cx0 = x + 44, cy0 = y + 40; cx.save(); cx.translate(cx0,cy0); cx.rotate(spin ? r.t*14 : 0);
      cx.fillStyle = spin ? '#ffc83a' : r.ok ? '#4ade80' : '#ff5a4a'; cx.beginPath(); for(let i=0;i<6;i++){ const a = i*Math.PI/3 - Math.PI/2; cx.lineTo(Math.cos(a)*38, Math.sin(a)*38); } cx.closePath(); cx.fill(); cx.restore(); txt(n, cx0, cy0+11, 30, '#1a120c', 'center', 800, FD);
      if(!spin){ txt(r.ok ? (r.nat===20 ? 'PERFECT' : 'SUCCESS') : (r.nat===1 ? 'DISASTER' : 'FAILED'), x+104, y+34, 26, r.ok ? '#4ade80' : '#ff5a4a', 'left', 800, FD); txt(`d20 ${r.nat} ${r.mod>=0?'+':'−'} ${Math.abs(r.mod)} = ${r.nat+r.mod}   needs ${r.dc}${r.low!==null ? `   ·   brothers together: best of two (${r.low} dropped)` : ''}`, x+104, y+60, 14, 'rgba(246,234,210,.8)', 'left', 600); }
      return; }
    c.choices.forEach((o,i) => { const yy = y + i*38, sel = c.sel===i; G.choiceRects.push({ x:x*uiS, y:yy*uiS, w:w*uiS, h:34*uiS, i }); cx.fillStyle = sel ? 'rgba(255,200,58,.2)' : 'rgba(255,255,255,.05)'; rr(x,yy,w,34,8); cx.fill();
      txt(i+1, x+16, yy+23, 15, '#ffc83a', 'center', 800); txt(o.label, x+34, yy+23, 16, sel ? '#fff3da' : 'rgba(246,234,210,.8)', 'left', 600);
      const by = G.stats[c.by.sp] ? c.by : bros[0]; const tag = o.check ? `${STAT[o.check.stat]} ${Math.round(odds(o.check, by)*100)}%` : o.cost ? `₹${o.cost}` : ''; if(tag) txt(tag, x+w-14, yy+23, 14, o.check ? '#9fd8ff' : '#a6f28a', 'right', 800); });
  }

  /* ------------------------------------------------ RIDES */
  const SPEC = { scooter:{ name:'Scooter', len:1.05, max:8.6, acc:6.2, turn:3.0, hp:60 }, auto:{ name:'Auto-rickshaw', len:1.2, max:7.0, acc:5.0, turn:2.6, hp:90 }, taxi:{ name:'Kaali-peeli', len:1.7, max:9.2, acc:5.4, turn:2.15, hp:130 }, jeep:{ name:'Police jeep', len:1.8, max:8.6, acc:5.8, turn:2.4, hp:999 } };
  const mkRide = (kind,x,y,ang=0,o={}) => Object.assign({ kind, sp:SPEC[kind], x, y, ang, vx:0, vy:0, steer:0, hp:SPEC[kind].hp, driver:null, pass:[], horn:0, smoke:0 }, o);
  const fwd = r => r.vx*Math.cos(r.ang) + r.vy*Math.sin(r.ang), speed = r => Math.hypot(r.vx, r.vy);
  const fits = (r,x,y,ang) => { const k = r.sp.len*.34, c = Math.cos(ang), s2 = Math.sin(ang); return free(x+c*k,y+s2*k,.2) && free(x-c*k,y-s2*k,.2) && free(x,y,.2); };
  function openSpot(x, y, r){ for(let rad=0;rad<6;rad+=.5) for(let a=0;a<12;a++){ const xx = x+Math.cos(a*.524)*rad, yy = y+Math.sin(a*.524)*rad; if((r ? fits(r,xx,yy,r.ang) : free(xx,yy))) return { x:xx, y:yy }; } return { x, y }; }
  function step(r, thr, steer, hb, dt){
    const t = tile[Math.floor(r.y)]?.[Math.floor(r.x)] || '', surf = /road|zebra/.test(t) ? 1 : /sand|grass|dirt/.test(t) ? .66 : .86, wet = G.rain ? .55 : 1, S_ = r.sp;
    let c = Math.cos(r.ang), s2 = Math.sin(r.ang), f = r.vx*c + r.vy*s2, l = -r.vx*s2 + r.vy*c; const top = S_.max*surf*(r.hp < S_.hp*.3 ? .6 : 1)*(G.flood > .3 ? .5 : 1);
    if(thr > 0) f += (f < top ? S_.acc*thr*(f < 0 ? 2.4 : 1)*(1 - Math.max(0,f)/(top*1.12)) : 0)*dt; else if(thr < 0) f += (f > .3 ? -11 : f > -2.6 ? -4 : 0)*dt*-thr;
    f -= f*(thr ? .12 : .75)*dt; if(f > top) f -= (f-top)*2.5*dt; if(hb) f -= f*1.15*dt; l *= Math.exp(-(hb ? 1.5 : 7.5)*wet*dt);
    r.steer += (steer - r.steer)*Math.min(1,dt*9); r.ang = wrapA(r.ang + r.steer*S_.turn*clamp(Math.abs(f)/2.4,0,1)*Math.sign(f||1)*(hb?1.4:1)/(1+Math.abs(f)*.055)*dt);
    c = Math.cos(r.ang); s2 = Math.sin(r.ang); if(!hb){ /* tyres pull momentum round with the nose */ } r.vx = c*f - s2*l; r.vy = s2*f + c*l; r.slip = Math.abs(l);
    const before = speed(r); let hit = false;
    if(fits(r, r.x+r.vx*dt, r.y, r.ang)) r.x += r.vx*dt; else { r.vx *= -.25; hit = true; } if(fits(r, r.x, r.y+r.vy*dt, r.ang)) r.y += r.vy*dt; else { r.vy *= -.25; hit = true; }
    if(hit && !fits(r,r.x,r.y,r.ang)){ const q = openSpot(r.x,r.y,r); r.x += (q.x-r.x)*.3; r.y += (q.y-r.y)*.3; }
    if(hit && before > 2.4) bump(r, before*2.1);
    if(r.slip > 1.2 && Math.random() < dt*30) emit('dust', r.x-c*.5, r.y-s2*.5, .05, 1); if(r.hp < S_.hp*.35 && Math.random() < dt*9) emit('smoke', r.x+c*.4, r.y+s2*.4, .6, 1);
    // traffic: solid, cross, and unhurt
    for(const o of G.cars){ const p = carXY(o), dx = r.x-p.x, dy = r.y-p.y, hx = (o.L.ax==='x'?o.len/2:.4)+.36, hy = (o.L.ax==='x'?.4:o.len/2)+.36; if(Math.abs(dx) < hx && Math.abs(dy) < hy){ const px = hx-Math.abs(dx), py = hy-Math.abs(dy); const pk = r.ai ? .1 : .7; if(px < py) r.x += Math.sign(dx)*px*pk; else r.y += Math.sign(dy)*py*pk; if(!fits(r,r.x,r.y,r.ang)){ const q = openSpot(r.x,r.y,r); r.x = q.x; r.y = q.y; } if(r.ai){ r.vx *= .985; r.vy *= .985; continue; }
      const rel = speed(r)+o.v*.5; r.vx *= .55; r.vy *= .55; o.v = 0; if(rel > 2.4 && !(r.hitCd > 0)){ r.hitCd = .5; bump(r, rel*1.6); if(r.driver) float({x:p.x,y:p.y}, pick(['Arrey andha hai kya!','Meri gaadi!!','License dikha!','Paint nikal gaya!']), '#ffd27a'); } } }
    for(const q of G.cows){ const dx = r.x-q.x, dy = r.y-q.y, d = Math.hypot(dx,dy); if(r.ai){ if(d < .8){ r.x += dx/d*.02; r.y += dy/d*.02; } continue; } if(d < .95){ r.x = q.x+dx/d*.95; r.y = q.y+dy/d*.95; r.vx *= .15; r.vy *= .15; if(r.driver && !(q.said > 0)){ q.said = 6; toast('The cow looks at you. The cow was here first. Go around.', 'Gau mata'); } } else if(r.driver && r.horn > 0 && d < 3 && !(q.said > 0)){ q.said = 8; float(q,'(chewing)','#fff3da'); } }
    r.hitCd = Math.max(0,(r.hitCd||0)-dt);
  }
  function bump(r, dmg){ r.hp = Math.max(0, r.hp-dmg); r.lastHit = 0; if(r.driver){ AUD.sfx('hit'); shake(Math.min(12,dmg)); if(dmg > 12) hitstop(.05); if(G.fare) G.fare.comfort = Math.max(0, G.fare.comfort-dmg*1.6); emit('spark', r.x, r.y, .4, 6);
    if(r.hp <= 0){ toast(`The ${r.sp.name.toLowerCase()} gives up in a cloud of steam. Ustad's garage in Dadar can fix anything.`, 'Khatara'); emit('smoke', r.x, r.y, .5, 20); exit(r.driver); } } }
  function enter(b, r){
    if(b.sp === 'kabir'){ float(b, 'Pair nahi pahunchte!', '#ffd35a'); toast('Kabir\'s feet do not reach the pedals. Arjun drives.', 'Kabir'); return; }
    if(r.hp <= 0){ toast('It is dead. Take it to Ustad\'s garage… or find another.', 'Khatara'); return; }
    if(b.carry && b.carry.heavy){ float(b,'Pehle trunk rakh!','#ffb37a'); return; }
    if(!r.ours && !G.known[r.kind]){ G.known[r.kind] = 1; toast(r.kind==='scooter' ? 'Keys under the seat, as always in this city. Bring it back in one piece.' : 'The driver is asleep at the tapri. "Do minute mein laaya, chacha!"', 'Udhaar'); }
    if(!r.ours && G.cops.some(c => dist(c,b) < 6 && copSees(c,b))) addHeat(1, 'A havaldar saw you take that ride!');
    else if(G.heat > 0 && G.lastRide !== r && !seen()) { G.heat--; toast('New ride, nobody saw the switch. One star gone.', '☆'); }
    G.lastRide = r; b.ride = r; r.driver = b; b.clickT = null; b.polish = null; b.moving = false; AUD.sfx('start'); const o = other(b); if(!o.off && !o.ride && !G.waitBro && dist(o,b) < 7) board(o, r); banner('start', r.sp.name, IS_TOUCH ? 'RUN to drift  ·  HORN  ·  EXIT' : 'SPACE drift  ·  H horn  ·  R radio  ·  F get out');
  }
  function board(o, r){ o.ride = r; r.pass = [o]; o.clickT = null; }
  function exit(b){ const r = b.ride; if(!r) return; for(const q of [r.driver, ...r.pass]){ if(!q) continue; q.ride = null; const side = r.ang + (q === r.driver ? 1.57 : -1.57), s2 = openSpot(r.x+Math.cos(side)*.85, r.y+Math.sin(side)*.85); q.x = s2.x; q.y = s2.y; q.fx = Math.cos(r.ang); q.fy = Math.sin(r.ang); }
    r.driver = null; r.pass = []; if(G.fare){ toast('The passenger walks off muttering. No fare.', 'Sawaari'); endFare(false); } AUD.engine(0,0); }
  const nearRide = b => G.rides.filter(r => !r.driver && !r.ai && dist(r,b) < 1.5).sort((a,c) => dist(a,b)-dist(c,b))[0];
  function drive(b, dt){ // driver input
    const r = b.ride, i = b.id, solo = G.mode==='solo', pv = PADV[solo?0:i]||{x:0,y:0}; const K = (a,c) => keys[a] || (solo && keys[c]) ? 1 : 0;
    const thr = clamp(K('KeyW','ArrowUp') - K('KeyS','ArrowDown') - pv.y, -1, 1), st = clamp(K('KeyD','ArrowRight') - K('KeyA','ArrowLeft') + pv.x, -1, 1), hb = keys.Space || keys.PadX0 || keys.MouseR;
    step(r, thr, st, hb, dt); b.x = r.x; b.y = r.y; b.fx = Math.cos(r.ang); b.fy = Math.sin(r.ang); b.moving = false; b.hidden = false; for(const q of r.pass){ q.x = r.x; q.y = r.y; q.fx = b.fx; q.fy = b.fy; q.moving = false; q.hidden = false; }
    if(keys.KeyH || keys.PadB0){ r.horn = .15; } if(r.horn > 0){ r.horn -= dt; if(!(r.hornSnd > 0)){ r.hornSnd = .28; AUD.sfx(r.kind==='taxi' ? 'hornLow' : 'horn'); } } r.hornSnd = (r.hornSnd||0)-dt;
    AUD.engine(Math.abs(fwd(r))/r.sp.max, Math.abs(thr), r.kind);
    const v = speed(r); // people jump clear. always.
    for(const p of [...G.peds, ...G.cops]){ const dx = p.x-r.x, dy = p.y-r.y, d = Math.hypot(dx,dy), ahead = dx*Math.cos(r.ang)+dy*Math.sin(r.ang), reach = r.horn > 0 ? 4.6 : .9+v*.2; if(d > reach || ahead < -.4 || v < 1.4 || p.dive) continue;
      const side = Math.sign(-dx*Math.sin(r.ang)+dy*Math.cos(r.ang)) || 1; p.dive = { t: r.horn > 0 ? .3 : .42, x:-Math.sin(r.ang)*side, y:Math.cos(r.ang)*side }; p.nav = null;
      if(d < 1.5 && !(G.nearCd > 0)){ G.nearCd = 1.6; float(p, pick(['Marega kya?!','Andha hai?','Aye footpath hai ye!','Dekh ke chala!']), '#ffb37a'); if(G.fare) G.fare.comfort -= 4; if(isWalkTile(Math.floor(r.x),Math.floor(r.y)) && !isRoad(Math.floor(r.x),Math.floor(r.y)) && G.cops.some(c => dist(c,b) < 8 && los(c,b))) addHeat(1,'Rash driving on the footpath!'); } }
    G.nearCd = (G.nearCd||0)-dt;
    if(take('KeyR') || take('PadY0')) radio(); b.prompts = prompts(b); if(take('KeyE') || take('PadA0') || take('MouseL') || (solo && take('Enter'))){ if(b.prompts[0]) b.prompts[0].act(); } take('Space');
    if(v < 1){ const o = other(b); if(!o.off && !o.ride && !G.waitBro && dist(o,b) < 2.6) board(o, r); }
  }
  const STATIONS = [['radio0','Radio Tapri 94.3','"Chai garam, trains late, dil khush."'],['radio1','Dhamaal FM 101','"Volume badhao, mirror sambhalo!"'],['radio2','Raat Rani 88.8','"For the ones still awake, and the ones still driving…"'],['','Radio off','']];
  function radio(){ G.station = (G.station+1)%STATIONS.length; const s2 = STATIONS[G.station]; toast(s2[2] || 'Just the city, then.', s2[1]); AUD.sfx('ui'); }

  /* ------------------------------------------------ AI DRIVING */
  function roadPath(from, to, roadOnly){ // BFS that hugs avenues; falls back to any drivable tile
    const ok = (x,y) => x>=0&&y>=0&&x<W&&y<H && !block[y][x] && (roadOnly ? isRoad(x,y) : isWalkTile(x,y)); const N = W*H, prev = new Int32Array(N).fill(-1), q = []; let fx = Math.floor(from.x), fy = Math.floor(from.y), tx = Math.floor(to.x), ty = Math.floor(to.y);
    if(roadOnly){ [fx,fy] = nearestRoad(fx,fy); [tx,ty] = nearestRoad(tx,ty); } const S0 = fy*W+fx, T0 = ty*W+tx; prev[S0] = S0; q.push(S0);
    for(let k=0;k<q.length;k++){ const c = q[k]; if(c===T0) break; const x = c%W, y = (c/W)|0; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = x+dx, ny = y+dy, n = ny*W+nx; if(!ok(nx,ny) || prev[n]!==-1) continue; prev[n] = c; q.push(n); } }
    if(prev[T0]===-1) return []; const out = []; for(let c=T0;c!==S0;c=prev[c]) out.push({ x:c%W+.5, y:((c/W)|0)+.5 }); return out.reverse(); }
  function nearestRoad(x,y){ for(let r=0;r<16;r++) for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++) if(Math.max(Math.abs(dx),Math.abs(dy))===r && isRoad(x+dx,y+dy)) return [x+dx,y+dy]; return [clamp(x,0,W-1),clamp(y,0,H-1)]; }
  function autopilot(r, t, dt, k=1, roadOnly=false){
    r.think = (r.think||0)-dt; const key = Math.floor(t.x/2)+','+Math.floor(t.y/2); if(!r.path || (r.pathKey !== key && r.think < 0) || r.lost > 2){ r.path = roadPath(r, t, roadOnly); r.pathKey = key; r.think = .5; r.lost = 0; }
    r.pt = (r.pt||0)+dt; if(r.pt > 3){ const moved = r.px === undefined ? 9 : Math.hypot(r.x-r.px,r.y-r.py); r.px = r.x; r.py = r.y; r.pt = 0; if(moved < 1.6 && dist(r,t) > 3){ const far = bros.every(q => dist(q,r) > 13), q = r.path[Math.min(5,r.path.length-1)]; if(far && q && fits(r,q.x,q.y,r.ang)){ r.x = q.x; r.y = q.y; const n = r.path[Math.min(6,r.path.length-1)]; if(n !== q) r.ang = Math.atan2(n.y-q.y,n.x-q.x); } else r.rev = 1; r.lost = 3; } }
    while(r.path.length > 1 && Math.hypot(r.path[0].x-r.x, r.path[0].y-r.y) < 1.15) r.path.shift(); let aim = r.path[Math.min(1,r.path.length-1)] || t; if(dist(r,t) < 3.5 && los(r,t)) aim = t;
    // squeeze past whatever is ahead, on the side with more room
    let shift = 0; { const c = Math.cos(r.ang), s2 = Math.sin(r.ang); for(const o of [...G.cars.map(carXY), ...G.cows]){ const cow = o.t !== undefined, wd = cow ? 1.35 : .95, dx = o.x-r.x, dy = o.y-r.y, a = dx*c+dy*s2, l = -dx*s2+dy*c; if(a > .3 && a < 3.8 && Math.abs(l) < wd) shift += (l > 0 ? -1 : 1)*(wd+.2-Math.abs(l))*(1-a/4.6)*(cow ? 1.5 : 1); } shift = clamp(shift,-1.1,1.1); if(shift) aim = { x:aim.x-s2*shift*1.5, y:aim.y+c*shift*1.5 }; }
    const e = wrapA(Math.atan2(aim.y-r.y, aim.x-r.x) - r.ang), v = fwd(r);
    if(r.rev > 0){ r.rev -= dt; step(r,-1,-Math.sign(e),false,dt); return; } const bend = r.path.length > 5 ? Math.abs(wrapA(Math.atan2(r.path[5].y-r.y, r.path[5].x-r.x)-r.ang)) : 0;
    const want = r.sp.max*k*(Math.abs(e) > .9 ? .3 : bend > .5 ? .5 : 1); step(r, v < want ? 1 : v > want+1.2 ? -.7 : 0, clamp(e*2.4,-1,1), false, dt);
    if(speed(r) < .5) r.still = (r.still||0)+dt; else r.still = 0; if(r.still > .8){ r.still = 0; r.rev = .75; r.lost = 3; } if(dist(r, aim) > 6) r.lost = (r.lost||0)+dt; }

  /* ------------------------------------------------ POLICE */
  function seen(){ return G.cops.some(c => bros.some(b => !b.off && copSees(c,b))) || G.jeeps.some(j => bros.some(b => !b.off && !b.hidden && dist(j,b) < 9 && los(j,b))); }
  function updateJeeps(dt){
    const quiet = G.mission && ['ledger','flood','aai1'].includes(G.mission.id), want = quiet ? 0 : Math.max(0, Math.min(3, Math.floor(G.heat)-2)); const b = lead();
    if(G.jeeps.length < want && !(G.jeepT > 0)){ G.jeepT = 3; for(let i=0;i<40;i++){ const a = rnd(0,6.28), d = rnd(15,22), [x,y] = nearestRoad(Math.floor(b.x+Math.cos(a)*d), Math.floor(b.y+Math.sin(a)*d)); if(x<1||y<6||x>W-2||y>89||Math.hypot(x-b.x,y-b.y)<11) continue; const j = mkRide('jeep',x+.5,y+.5,Math.atan2(b.y-y,b.x-x),{ ai:true }); if(!fits(j,j.x,j.y,j.ang)) continue; G.jeeps.push(j); toast('Police jeep! Lose them in the lanes, or stand still in a crowd.', '★'.repeat(G.heat)); AUD.sfx('siren'); break; } }
    G.jeepT = (G.jeepT||0)-dt; let bustNow = null;
    for(const j of G.jeeps){ const tgt = bros.filter(q => !q.off).sort((p,q) => dist(p,j)-dist(q,j))[0], see = !tgt.hidden && dist(j,tgt) < 11 && los(j,tgt); if(see){ j.last = { x:tgt.x, y:tgt.y }; j.blind = 0; } else j.blind = (j.blind||0)+dt;
      j.goal = j.blind > 5 ? (j.roam && dist(j,j.roam) > 3 ? j.roam : (j.roam = randomRoad(j))) : j.last || { x:b.x, y:b.y }; if(want === 0) j.goal = j.roam && dist(j,j.roam) > 3 ? j.roam : (j.roam = randomRoad(j));
      const close = see && dist(j,tgt) < 2.2 && !tgt.ride; if(close) step(j,-1,0,true,dt); else autopilot(j, j.goal, dt, .8 + G.heat*.045); j.siren = want > 0;
      if(tgt.ride && dist(j,tgt) < 1.35){ const a = Math.atan2(tgt.y-j.y,tgt.x-j.x), r = tgt.ride, rel = Math.hypot(j.vx-r.vx,j.vy-r.vy); r.vx += Math.cos(a)*rel*.5; r.vy += Math.sin(a)*rel*.5; j.vx *= .4; j.vy *= .4; if(!(r.hitCd > 0)){ r.hitCd = .7; bump(r, rel*1.2); } }
      if(want > 0 && see && dist(j,tgt) < (tgt.ride ? 2.1 : 2.9) && (!tgt.ride || speed(tgt.ride) < 1.1)) bustNow = tgt; }
    G.bustT = bustNow ? (G.bustT||0)+dt : 0; if(G.bustT > 1.1 && !G.card){ G.bustT = 0; busted(bustNow, { name:'Inspector Rane' }); }
    if(want === 0) G.jeeps = G.jeeps.filter(j => dist(j,b) < 20); }
  function randomRoad(j){ for(let i=0;i<30;i++){ const x = Math.floor(clamp(j.x+rnd(-22,22),0,W-1)), y = Math.floor(clamp(j.y+rnd(-22,22),6,89)); if(isRoad(x,y)) return { x:x+.5, y:y+.5 }; } return { x:j.x, y:j.y }; }
  function busted(b, c){
    if(G.card || G.aai) return; if(b.ride) { const r = b.ride; r.vx = r.vy = 0; } const stars = Math.max(1,G.heat), bribe = 25*stars; b.knock = .4; AUD.sfx('whistle'); shake(6);
    const clear = () => { G.heat = 0; G.jeeps = G.jeeps.slice(0,0); G.cops.forEach(q => { q.chase = null; q.cd = 8; }); };
    const lose = why => { const fine = Math.floor(b.pocket*.5), o = other(b); b.pocket -= fine; if(b.ride){ const r = b.ride; exit(b); if(!r.ours) G.rides = G.rides.filter(q => q !== r); } clear(); G.minute = Math.min(G.minute+60, 23.8*60); toast(`${why} An hour on the chowki bench and ₹${fine} gone.`, c.name); if(o) G.bond = clamp(G.bond+1,0,100); };
    ask('havaldar', c.name, pick(['"Haan, hero. Kahan bhaag raha tha?"','"Do bhai, ek thaana. Chalo."','"I have been running since Marine Lines. My knees will send you a bill."']) + (stars > 2 ? `\n\n${stars} stars. He is not in a good mood.` : ''), [
      { label:'"Saab, chhota bhai akela hai. Jaane do."', check:{ stat:'heart', dc:12+stars }, fn:ok => { if(ok){ clear(); toast('He looks at Kabir\'s school bag for a long time. "Go. Go before I remember your face."', c.name); G.bond = clamp(G.bond+3,0,100); } else lose('"Everybody has a little brother."'); } },
      { label:'Chai-paani for the chowki', cost:bribe, fn:() => { clear(); toast(`₹${bribe} vanishes into a khaki pocket. "Receipt nahi milegi."`, c.name); } },
      { label:'Slip his grip and RUN', check:{ stat:'hustle', dc:11+stars }, fn:ok => { if(ok){ G.heat = Math.max(1,G.heat); G.cops.forEach(q => { q.chase = null; q.cd = 5; q.knockT = 2; }); G.jeeps.forEach(j => { j.vx = j.vy = 0; j.rev = 1.5; j.blind = 6; }); bros.forEach(q => q.stam = 100); toast('He is left holding a sleeve. RUN!', 'Bhaag!'); } else lose('You make it four steps.'); } },
      { label:'"The Free Press knows our names, saab."', if:() => G.flags.reporter, check:{ stat:'smart', dc:9+stars }, fn:ok => { if(ok){ clear(); toast('He lets go as if the collar were hot.', c.name); } else lose('"Then let them print this."'); } } ], b); }

  /* ------------------------------------------------ AUTO FARES */
  const PLACES = [['Churchgate Station',{x:43.5,y:20.6}],['Marine Drive',{x:30.5,y:4}],['Crawford Bazaar',{x:26.5,y:34.5}],['Shanti Niwas Chawl',{x:9.5,y:33}],['Dadar Church',P.church],['Hazrat Pir Dargah',P.dargah],['Chitra Nagari, Stage 3',P.studio],['Koliwada Lighthouse',P.lighthouse],['Mazgaon Docks',P.docks],['Kohinoor Mill Gate',P.mill],['Malabar Hill',P.bungalow],['Glass City',P.glass],['Juhu Side',P.juhu],['Shivaji Maidan',P.maidan2],['Dadar Flower Market',P.dadar]];
  const CHAT = { office:['"Meeting started ten minutes ago. I am the meeting."','"Left lane! …fine, no lane."'], saree:['"Beta, tumne khana khaya?"','"My son drives like this. He is an accountant now."'], dabbawala:['"Forty years on foot. This is cheating."','"Zero mistakes, haan. I am counting."'], kid:['"Bhaiya aur tez!"','"Horn main bajaun? Please?"'], tourist:['"Is this… normal?"','"Where are the seat belts? What is that cow doing?"'], any:['"In my time this whole road was sea."','"Kidhar se le ja raha hai? Meter ka chakkar?"','"Sunna, Sawant ka tower dekha? Naya crack aaya hai."','"Radio badhao zara. Yeh gaana meri shaadi mein baja tha."'] };
  function updateFares(dt){
    const d = lead(), r = d.ride && d.ride.driver === d ? d.ride : null, open = r && /auto|taxi/.test(r.kind) && !G.fare && !G.mission && !G.race && !G.heat;
    if(open){ G.hailT = (G.hailT||0)-dt; if(G.hailT < 0 && G.peds.filter(p => p.hail).length < 5){ G.hailT = 1.2; const c = G.peds.filter(p => { const q = dist(p,r); return !p.hail && !p.dive && !p.beach && q > 3 && q < 26 && [[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]].some(([a,b]) => isRoad(Math.floor(p.x+a),Math.floor(p.y+b))); }); if(c.length){ const p = pick(c), far = PLACES.filter(q => Math.hypot(q[1].x-p.x,q[1].y-p.y) > 18); p.hail = { t:28, dest:pick(far) }; p.moving = false; } } }
    else if(!r) for(const p of G.peds) p.hail = null;
    const F = G.fare; if(!F || !r) return; F.time -= dt; F.el += dt; F.comfort = clamp(F.comfort - (r.slip > 1.5 ? 6*dt : 0), 0, 100); const prog = 1 - dist(r,F.at)/F.dist; if(F.said < 2 && prog > [.25,.62][F.said]){ toast(pick([...(CHAT[F.p.sp]||[]), ...CHAT.any]), 'Sawaari'); F.said++; }
    if(dist(r,F.at) < 2.6 && speed(r) < 1.6){ const late = F.time < 0, tip = late ? 0 : Math.round(F.base*.35*clamp(F.time/F.t0*2,0,1)), mult = 1+Math.min(5,G.streak)*.12, pay = Math.max(8, Math.round((F.base*(.45+F.comfort*.0055)*(late ? .6 : 1) + tip)*mult*F.mult)); earn(d, pay, null); G.streak = late ? 0 : G.streak+1; G.fares = (G.fares||0)+1; banner('pass', `₹${pay}`, `${F.comfort > 85 ? 'Smooth as malai' : F.comfort > 45 ? 'Alive and on time' : '"Never again."'}  ·  streak ${G.streak}`); AUD.sfx('coin'); endFare(true); }
    else if(F.time < -25){ toast('"Chhodo, I will walk." You lose the fare and the streak.', 'Sawaari'); G.streak = 0; endFare(false); } }
  function endFare(){ const F = G.fare; if(!F) return; const s2 = openSpot(lead().x+.9, lead().y+.4); Object.assign(F.p, { x:s2.x, y:s2.y, tgt:null, nav:null, wait:1, hail:null }); G.peds.push(F.p); G.fare = null; }
  function pickUp(p, r){ const D_ = p.hail.dest, dd = dist(r,D_[1]), base = Math.round(10+dd*.85); const go = (mult, k) => { G.peds = G.peds.filter(q => q !== p); const t0 = Math.round((9+dd*.62)*k); G.fare = { p, to:D_[0], at:D_[1], base, mult, dist:dd, time:t0, t0, el:0, comfort:100, said:0 }; r.vx = r.vy = 0; };
    ask(p.sp, 'Sawaari', `"${D_[0]}? Kitna loge?"\n\nThe meter says about ₹${base}.`, [ { label:'"Meter se, bilkul honest."', fn:() => { go(1,1.15); if(Math.random()<.3) G.bond = clamp(G.bond+1,0,100); } }, { label:'"Traffic hai saab… extra lagega."', check:{ stat:'heart', dc:13 }, fn:ok => { if(ok) go(1.5,1.1); else { p.hail = null; p.wait = .2; toast('"Lootne baithe hain sab!" They wave down someone else.', 'Sawaari'); } } }, { label:'"Shortcut pata hai. Aadhe time mein, double paisa."', check:{ stat:'smart', dc:12 }, fn:ok => { go(ok ? 2 : 1.2, ok ? .85 : .7); if(!ok) toast('"Double nahi. Aur ab jaldi!"', 'Sawaari'); } } ]); }

  /* ------------------------------------------------ STREET RACES */
  const TRACKS = [ { name:'Queen\'s Necklace', cps:[[66,6],[66,25],[38,25],[38,51],[20,51],[20,6],[46,6]] }, { name:'Mill Road Mile', cps:[[66,6],[92,25],[92,51],[66,75],[38,75],[38,25],[46,6]] }, { name:'Saat Rasta', cps:[[20,6],[20,51],[66,51],[66,75],[92,75],[92,6],[46,6]] } ];
  function startRace(){ const b = lead(), r = b.ride, T_ = TRACKS[(G.raceWins||0)%3]; if(!spend(b,50)) return; G.peds.forEach(p => p.hail = null); r.x = 44.5; r.y = 5.6; r.ang = 0; r.vx = r.vy = 0;
    const riv = [0,1].map(i => mkRide(i ? 'auto' : 'scooter', 42.6-i*1.7, i ? 5.5 : 6.5, 0, { ai:true, rival:['Bunty','Rocket Rani'][i], cp:0, k:.86+(G.raceWins||0)*.03+i*.02 })); G.race = { T:T_, cp:0, riv, t:-3, pos:3 }; banner('start', T_.name, 'NIGHT RACE'); }
  function updateRace(dt){ const Q = G.race, b = lead(); if(!Q) return; if(!b.ride){ G.race = null; toast('You got out. Bunty does a victory lap around your pride.', 'Race'); return; } const pre = Q.t; Q.t += dt; if(Q.t < 0){ b.ride.vx = b.ride.vy = 0; if(Math.ceil(-pre) !== Math.ceil(-Q.t) || pre===-3) AUD.sfx('tick'); return; } if(pre < 0) AUD.sfx('hornLow');
    const cps = Q.T.cps, at = i => ({ x:cps[i][0]+1, y:cps[i][1]+(cps[i][1] < 8 ? 0 : 0) }); if(dist(b,at(Q.cp)) < 3){ Q.cp++; AUD.sfx('pickup'); if(Q.cp >= cps.length){ const pos = 1+Q.riv.filter(r => r.cp >= cps.length).length; G.race = null; if(pos === 1){ G.raceWins = (G.raceWins||0)+1; earn(b, 180+G.raceWins*20); banner('pass','FIRST!',`${Q.T.name}  ·  +₹${180+G.raceWins*20}`); AUD.sfx('pass'); } else { banner('fail', pos===2 ? 'SECOND' : 'LAST', 'Your ₹50 buys someone else\'s chai.'); G.retryDef = null; } return; } }
    for(const r of Q.riv){ if(r.cp >= cps.length){ step(r,0,0,true,dt); continue; } const gap = (r.cp-Q.cp)*20 - dist(r,at(Math.min(r.cp,cps.length-1))) + dist(b,at(Q.cp)); autopilot(r, at(r.cp), dt, clamp(r.k - gap*.006, .62, 1.03), true); if(dist(r,at(r.cp)) < 3) r.cp++; }
    const score = (cp,e) => cp*200 - (cp < cps.length ? dist(e,at(cp)) : 0); Q.pos = 1+Q.riv.filter(r => score(r.cp,r) > score(Q.cp,b)).length; }

  /* ------------------------------------------------ AAI'S CHALK SUNS */
  const SUNS = [ [12.4,27.4,'"Sun number one, for Arjun, who was born at dawn and has been tired ever since."'],[31.5,34.4,'"They sell mangoes here. I bought one and could not eat it alone."'],[52,19.4,'"Every train from the east, I look at the doors."'],[7.6,13.2,'"Kabir would ask how the lighthouse knows when to stop."'],[106.2,11.2,'"I found the lighthouse. It never stops, Chhotu. That is the whole point."'],[28.9,61.4,'"I tied a thread here. The old man did not ask my name or my god."'],[70.4,33.4,'"And lit a candle here. One must cover all departments."'],[43.6,60.4,'"The mill where your father said he worked. It has been shut thirty years."'],[79.4,62,'"I was a crowd in a film today. Row four. I waved, in case."'],[97.4,58.4,'"The night cook at the docks. Safe. No one looks at the woman with the ladle."'],[8.4,83.4,'"Teach them to swim. Whoever finds them. Please."'],[86.4,24.4,'"His house. I drew this one on HIS wall."'] ];
  const sunAct = i => { G.suns[i] = 1; const n = Object.keys(G.suns).length; G.bond = clamp(G.bond+2,0,100); AUD.sfx('sun'); emit('spark', SUNS[i][0], SUNS[i][1], .5, 24);
    say([{ who:'saree', title:`Chalk sun  ${n} / ${SUNS.length}`, text:`Beneath the drawing, in small careful letters that Kabir reads aloud:\n\n${SUNS[i][2]}` }], () => { if(n === SUNS.length){ G.flags.allSuns = true; G.bond = clamp(G.bond+15,0,100); say([{ who:'kabir', title:'Twelve suns', text:'Kabir lays the twelve places out on the footpath with bottle caps. They make a path. It bends through the whole city and ends one lane from their own tarp.\n\n"Bhaiya. She has been walking in circles around us."' }, { who:'arjun', title:'Arjun', text:'He does not say she was a thief. He never says it again.\n\n(Bond +15. The brothers now always recover twice as fast.)' }]); } }); };

  /* ------------------------------------------------ STREET ENCOUNTERS */
  const ENC = [
    { id:'reporter', d:() => true, run:b => ask('reporter','Tara Menon, Free Press','A woman with a press card and one broken sandal.\n\n"You two are everywhere. I need eyes near the Sawant site. Trucks at night, number plates. I cannot pay much."', [
      { label:'"We see everything. Nobody sees us."', check:{stat:'smart',dc:12}, fn:ok => { G.flags.reporter = true; earn(b, ok ? 90 : 40); toast(ok ? 'Kabir recites eleven number plates from memory. She stops writing at the fifth, just to stare.' : 'Half the plates are wrong, but the time is right.', 'Tara Menon'); } },
      { label:'"What happens to people who talk about Sawant?"', check:{stat:'heart',dc:11}, fn:ok => { G.flags.reporter = true; if(ok) G.bond = clamp(G.bond+4,0,100); toast(ok ? '"I will not print your names. Ever." She means it.' : '"…I do not know," she says, which is at least honest.', 'Tara Menon'); } }, { label:'Walk on', fn:() => toast('Arjun pulls Kabir away. She writes something down anyway.', 'Tara Menon') } ], b) },
    { id:'lostkid', d:() => true, run:b => ask('kid','A lost boy','He is five, maybe. One shoe. He is not crying, which is worse.\n\n"Mummy said stand at the big clock. Which big clock?"', [
      { label:'Take his hand, find the clock', check:{stat:'smart',dc:11}, fn:ok => { G.minute += ok ? 15 : 60; G.bond = clamp(G.bond+(ok?8:5),0,100); toast(ok ? 'Churchgate clock. His mother hits him, hugs him, then hugs Kabir too.' : 'Three clocks and an hour later, you find her. Worth it.', 'Bond up'); } },
      { label:'Hoist him up and shout "KISKA BACCHA HAI?"', check:{stat:'grit',dc:13}, fn:ok => { G.bond = clamp(G.bond+4,0,100); toast(ok ? 'The whole street turns. So does one woman, already running.' : 'The whole street turns. So does a havaldar.', 'Bheed'); if(!ok) addHeat(1,'"Aye! Whose child is that?"'); } }, { label:'Give him ₹10 and keep walking', cost:10, fn:() => { G.bond = clamp(G.bond-6,0,100); toast('Kabir does not talk to you for four streets.', 'Bond down'); } } ], b) },
    { id:'wallet', d:() => true, run:b => ask('office','A fat wallet','It is on the footpath, open, like a trap. ₹640 and a photo of a baby.', [
      { label:'Chase the owner down', check:{stat:'hustle',dc:11}, fn:ok => { if(ok){ earn(b,120); G.bond = clamp(G.bond+5,0,100); toast('He counts it twice, ashamed of counting. ₹120, and he says thank you to your face.', 'Imaandaari'); } else toast('His bus is faster. The conductor promises to pass it on. Maybe he will.', 'Imaandaari'); } },
      { label:'Keep it. Rent does not pay itself.', fn:() => { earn(b,640); G.bond = clamp(G.bond-14,0,100); G.flags.keptWallet = true; toast('₹640. Kabir keeps looking at the baby in the photo.', 'Bond −14'); } }, { label:'Take ₹100, post the rest back', check:{stat:'smart',dc:10}, fn:ok => { earn(b,100); if(!ok) G.bond = clamp(G.bond-4,0,100); toast(ok ? '"Finder\'s fee," Arjun explains. Kabir considers this and allows it.' : '"That is still stealing, Bhaiya. Just less."', 'Kabir'); } } ], b) },
    { id:'casting', d:b => districtOf(b)==='Chitra Nagari', run:b => ask('boss','Casting-wala Guddu','"YOU! That face! Raw! Hungry! I need two street boys for one shot. You run, the hero saves you. ₹150."', [
      { label:'"We do our own stunts."', check:{stat:'grit',dc:13}, fn:ok => { earn(b, ok ? 220 : 60); toast(ok ? 'One take. The hero trips. YOU save HIM. The crew claps.' : 'Nine takes. The hero is allergic to dust.', 'Cut!'); } }, { label:'"₹150 each. And a lunch box."', check:{stat:'heart',dc:14}, fn:ok => { if(ok){ earn(b,300); bros.forEach(q => q.hunger = 100); toast('Three kinds of paneer. Kabir pockets a gulab jamun for later.', 'Lunch break'); } else toast('"Next!" There is always a next.', 'Guddu'); } }, { label:'"The hero always saves the poor boy, no?"', fn:() => { G.bond = clamp(G.bond+3,0,100); toast('Guddu opens his mouth, closes it, and writes that down.', 'Guddu'); } } ], b) },
    { id:'chikna', d:() => G.flags.chor, run:b => ask('kid','Chikna, again','The photo thief. He has a black eye and a plan.\n\n"There is a mango truck. Back door does not lock. I need one tall one and one small one."', [
      { label:'"Do din se khaaya nahi?" Buy him a vada pav', cost:15, fn:() => { G.flags.chiknaFriend = true; G.bond = clamp(G.bond+6,0,100); toast('He eats it in two bites. "If the police come, whistle. My boys will block the lane."', 'Chikna'); } }, { label:'Do the mango job', check:{stat:'hustle',dc:14}, fn:ok => { if(ok){ earn(b,200); toast('Forty Alphonsos. The city smells of summer for a day.', 'Aam'); } else addHeat(2,'The mango truck had a very awake driver.'); } }, { label:'"Go home, Chikna."', fn:() => toast('"Kaunsa ghar?" he says, and laughs, and goes.', 'Chikna') } ], b) },
    { id:'dog', d:() => true, run:b => ask('kabir','Kabir has found a dog','It is mostly ribs and one ear. It has decided Kabir belongs to it.\n\n"Bhaiya, he is ALSO an orphan."', [
      { label:'"…Fine. He can walk with us."', fn:() => { G.flags.dog = true; G.bond = clamp(G.bond+8,0,100); toast('Kabir names him Platform. Platform barks at uniforms: police are easier to spot.', 'Platform the dog'); } }, { label:'"We cannot feed ourselves, Chhotu."', check:{stat:'heart',dc:12}, fn:ok => { G.bond = clamp(G.bond+(ok?1:-6),0,100); toast(ok ? 'He gives the dog half his roti and nods, very adult.' : 'He gives the dog ALL his roti and says nothing.', 'Kabir'); } } ], b) },
  ];
  function updateEncounters(dt){ const b = lead(); if(G.mission || G.fare || G.race || b.ride || G.heat || b.off || G.aai || hour() > 21.5) return; G.encT -= dt; if(G.encT > 0 || b.polish || G.cricket) return; const c = ENC.filter(e => !G.known['e_'+e.id] && e.d(b)); if(!c.length || !G.peds.some(p => dist(p,b) < 6)){ G.encT = 8; return; } const e = pick(c); G.known['e_'+e.id] = 1; G.encT = rnd(80,140); e.run(b); }

  /* ------------------------------------------------ STORY: "SHANTA" (play as Aai) */
  const lit = e => STATICS.some(s2 => s2.lamp && Math.hypot(s2.x+.85-e.x, s2.y+.5-e.y) < 2.4) || STATICS.some(s2 => /^s_|temple/.test(s2.s) && Math.hypot(s2.x+.5-e.x, s2.y+.5-e.y) < 1.9);
  let keep = null;
  // 26 July water: the old village lanes sit low, the station and the hills do not
  const waterY = (x,y) => { const e = .1*(1+Math.sin(x*.31+1.3*Math.sin(y*.17))*Math.cos(y*.27+.8*Math.sin(x*.13))), q = clamp(Math.min(x-3,66-x,y-10,53-y)/6,0,1); return -.085+(.235-e)*G.flood*q*q*(3-2*q); };
  const lowland = (x,y) => .1*(1+Math.sin(x*.31+1.3*Math.sin(y*.17))*Math.cos(y*.27+.8*Math.sin(x*.13))) < (isRoad(Math.floor(x),Math.floor(y)) ? .16 : .1);
  const waterDepth = (x,y) => waterY(x,y)+(isRoad(Math.floor(x),Math.floor(y)) ? .07 : 0);
  function beAai(on){ const a = bros[0], k = bros[1]; if(on && !G.aai){ if(a.ride) exit(a); keep = { x:a.x, y:a.y, sp:a.sp, h:a.h, name:a.name, col:a.col, carry:a.carry, minute:G.minute, active:G.active, rain:G.rain, kx:k.x, ky:k.y }; Object.assign(a, { sp:'saree', h:1.2, name:'Shanta', col:'#ff9ad0', carry:null, clickT:null, polish:null, knock:0, stam:100 }); k.off = true; G.aai = true; G.active = 0; G.heat = 0; G.rain = false; }
    if(!on && G.aai){ Object.assign(a, { x:keep.x, y:keep.y, sp:keep.sp, h:keep.h, name:keep.name, col:keep.col, carry:keep.carry, clickT:null }); Object.assign(k, { x:keep.kx, y:keep.ky, off:false }); G.minute = keep.minute; G.active = keep.active; G.rain = keep.rain; G.aai = false; } camSnap = true; }
  const watcherSees = (w,b,range) => { const d = dist(w,b); if(d > range || !los(w,b)) return false; if(d < .9) return true; return ((b.x-w.x)*w.fx + (b.y-w.y)*w.fy)/d > Math.cos(.62); };
  const story = [
    { id:'aai1', title:'Shanta (Interlude — play as Aai)', giver:{ sp:'saree', name:'Shanta', x:4, y:36.6 }, need:() => false, reward:0,
      start(M){ beAai(true); G.minute = 4*60; Object.assign(bros[0], { x:4.6, y:37.4 }); say([{ who:'saree', title:'Shanta — 4:00 AM', text:'Eight months she has been someone else.\n\nUnder her pallu is the ledger. Three of Sawant\'s men are asking for a cook with a burn on her left wrist. The temple box is forty steps past them.' }, { who:'saree', title:'You are not invisible', text:'Her sons vanish because nobody looks at them. She is hunted because somebody does.\n\n• Lamplight gives you away. Darkness hides you: watch the marker over your head.\n• Walk. Do not run.\n• E: hum the lullaby. Men turn toward a song.' }], () => {
        M.watch = [ { r:[[9.5,31],[16.5,31],[16.5,35.2],[9.5,35.2]] }, { r:[[13.5,38.5],[13.5,41],[8.6,40.6],[8.6,38.6]] }, { r:[[12.6,41.4],[17.6,41.4],[18,45.5],[13.6,45.5]] } ].map((q,i) => actor({ sp:'pakya', name:'', x:q.r[0][0], y:q.r[0][1], route:q.r, wp:1, alert:0 })); M.phase = 1; M.hum = 0; }); },
      prompt(b){ const M = G.mission; return M && M.phase===1 && M.hum <= 0 ? { label:'[E] Hum the lullaby (lure them)', act:() => { M.hum = 7; M.lure = { x:b.x, y:b.y, t:4.5 }; float(b,'♪ chanda mama door ke…','#ff9ad0'); AUD.sfx('hum'); } } : null; },
      update(M,dt){ if(M.phase!==1) return; G.minute = 4*60; const b = bros[0]; M.hum -= dt; b.inLight = lit(b); const range = (b.inLight ? 6.2 : 2.7)*(b.sprinting ? 1.5 : 1); if(M.lure && (M.lure.t -= dt) < 0) M.lure = null;
        for(const w of M.watch){ w.moving = false; w.range = range; const lured = M.lure && dist(w,M.lure) < 9; if(lured){ if(dist(w,M.lure) > 1.4) navTo(w, M.lure, 1.5, dt); } else { const [x,y] = w.route[w.wp]; if(w.pause > 0){ w.pause -= dt; const a = Math.atan2(w.fy,w.fx)+dt*1.1; w.fx = Math.cos(a); w.fy = Math.sin(a); } else if(navTo(w,{x,y},1.05,dt) || Math.hypot(x-w.x,y-w.y) < .35){ w.wp = (w.wp+1)%w.route.length; w.pause = 1.3; } }
          if(watcherSees(w,b,range)){ w.alert += dt*(b.inLight ? 2.2 : 1.1); w.name = '?'; if(w.alert > 1){ M.failNow = '"There! The burn on her wrist!"'; return 'fail'; } } else { w.alert = Math.max(0,w.alert-dt*.6); w.name = w.alert > .2 ? '?' : ''; } }
        if(near(b,P.langar,1.3)) return 'win'; },
      target:() => P.langar, objective:M => `Reach the temple unseen. ${bros[0].inLight ? 'You are IN THE LIGHT.' : 'You are in shadow.'}`,
      fail(){ G.retryDef = null; setTimeout(() => { if(G.aai && !G.mission) startMission(story[0]); }, 2300); },
      win(){ say([{ who:'saree', title:'The temple box', text:'The ledger slides in among the coins and the wilted marigolds. She draws a small sun on the wood with a stub of chalk. She has done it on every wall she has slept behind. She could not tell you why.' }, { who:'saree', title:'5:12 AM', text:'On the overbridge, a boy is shouting train numbers at the sky.\n\n"NINE-FORTY-TWO, DADAR FAST!"\n\nSomething in her chest turns over. Her sons are dead. A cousin saw the water take them. She walks the other way, quickly, before hope can find her address.' }], () => { beAai(false); toast('Aai drew suns all over this city. Look for the chalk marks: 12 of them.', 'New trail'); G.flags.suns = true; save(); }); } },
    { id:'auto', title:'Auto Raja (Mission)', giver:{ sp:'bashir', name:'Ustad Bashir', x:42.6, y:21.6 }, need:() => G.flags.tiffin, reward:60,
      start(M){ say([{ who:'bashir', title:'Ustad Bashir', text:'"Thirty-one years I have driven this city. Now the knees say no. But RANI, she says yes."\n\nHe pats a green and yellow auto like a horse.\n\n"Take her round. If you bring her back without a scratch, she is yours to work. The fares are yours. The horn… is also yours. Use it. In Bambai the horn is a language."' }, { who:'arjun', title:'Driving', text:'F: get in or out.   W/S: go and brake.   A/D: steer.\nSPACE: handbrake, for drifting.   H: horn, people and handcarts move.   R: radio.\n\nDrive on the LEFT, at least in spirit.' }], () => { M.r = G.rides.find(r => r.ours); if(M.r.driver) exit(M.r.driver); const q = openSpot(44.6,22.6,M.r); Object.assign(M.r,{ x:q.x, y:q.y, ang:0, vx:0, vy:0, hp:M.r.sp.hp }); M.cps = [{x:66.6,y:20},{x:80,y:25.5},{x:80,y:33},{x:66.6,y:40},{x:45,y:22.4}]; M.i = 0; M.time = 130; M.phase = 1; }); },
      update(M,dt){ if(M.phase!==1) return; const b = bros[0]; if(b.ride !== M.r) return M.r.hp <= 0 ? (M.failNow = 'Rani is steaming. Bashir will cry.', 'fail') : null; M.time -= dt; if(dist(b,M.cps[M.i]) < 2.6){ M.i++; AUD.sfx('pickup'); if(M.i >= M.cps.length) return 'win'; } if(M.time < 0) return 'fail'; },
      target:M => M.r && bros[0].ride !== M.r ? M.r : M.cps && M.cps[M.i], objective:M => M.r && bros[0].ride !== M.r ? 'Get into Rani (F). Arjun drives.' : `Take Rani round the city: ${M.i||0}/5 · ${Math.ceil(M.time||0)}s`,
      win(){ G.flags.fares = true; say([{ who:'bashir', title:'Ustad Bashir', text:'He walks around her twice. He finds a scratch that was there before you were born and forgives you for it.\n\n"She is yours, beta. People will wave. Stop for the ones who look tired."\n\n(Drive an auto or taxi and look for ₹ markers to pick up fares. Night races start on Marine Drive after 8 PM. Dents get fixed at Ustad\'s garage in Dadar.)' }]); } },
    { id:'flood', title:'26 July (Mission — the flood)', giver:{ sp:'saree', name:'Rekha Tai', x:11.4, y:40.4 }, need:() => G.flags.gaana, reward:0,
      start(M){ G.rain = true; G.minute = 16.4*60; bros.forEach(q => { if(q.ride) exit(q); }); say([{ who:'saree', title:'Rekha Tai', text:'"Arjun! The gutter has come up through the floor. Your tarp is GONE. And the small one is burning. Feel his head!"\n\nThe city has had a month of rain since lunch.' }, { who:'arjun', title:'26 July', text:'There is a doctor camped on Churchgate platform. Trains have stopped. Everything has stopped.\n\nArjun lifts Kabir onto his back.\n\n• Open manholes pull you under. Swirling water is your only warning.\n• E: "Chhotu, torch!" lights up the danger around you for a few seconds.\n• The avenues run like rivers. They will push you.' }], () => {
        const a = bros[0], k = bros[1]; Object.assign(a,{ x:12.5, y:44.5, carry:{ kind:'kabir' }, clickT:null, energy:100 }); k.off = true; G.waitBro = false; G.active = 0; M.holes = []; let g = 0; while(M.holes.length < 46 && g++ < 900){ const x = Math.floor(rnd(8,60)), y = Math.floor(rnd(14,49)); if(blocked(x+.5,y+.5) || !lowland(x+.5,y+.5) || Math.hypot(x-12,y-44) < 4 || Math.hypot(x-51,y-15) < 4 || M.holes.some(h => Math.hypot(h.x-x,h.y-y) < 2.6)) continue; M.holes.push({ x:x+.5, y:y+.5 }); } M.time = 125; M.falls = 0; M.torch = 0; M.phase = 1; }); },
      prompt(){ const M = G.mission; return M && M.phase===1 && M.torch < -3 ? { label:'[E] "Chhotu, torch!"', act:b => { M.torch = 4.5; float(bros[0],'"Udhar mat ja, Bhaiya!"','#ffd35a'); AUD.sfx('pickup'); } } : null; },
      update(M,dt){ if(M.phase!==1) return; G.flood = Math.min(1,G.flood+dt*.12); G.minute = Math.min(G.minute,18.2*60); M.torch -= dt; M.time -= dt; const a = bros[0]; if(isRoad(Math.floor(a.x),Math.floor(a.y)) && waterDepth(a.x,a.y) > .06) tryMove(a, 0, .75*dt); if(a.moving && Math.random() < dt*3) AUD.sfx('splash');
        for(const h of M.holes){ const d = dist(h,a); h.show = d < 2.5 || (M.torch > 0 && d < 9); if(d < 1.5 && d > .1) tryMove(a,(h.x-a.x)/d*.55*dt,(h.y-a.y)/d*.55*dt); if(d < .5 && !(a.knock > 0)){ M.falls++; a.knock = 1.4; shake(12); AUD.sfx('hit'); M.time -= 8; float(a,'MANHOLE!','#ff6a5a'); const q = openSpot(h.x+rnd(-1.6,1.6),h.y+1.7); a.x = q.x; a.y = q.y; if(M.falls >= 4){ M.failNow = 'The water wins this time.'; return 'fail'; } toast(`Arjun hangs on to a grate with one hand and Kabir with the other. (${M.falls}/4)`, 'Pakad ke rakh!'); } }
        if(near(a,P.platform,1.8)) return 'win'; if(M.time < 0){ M.failNow = 'The fever was faster than you.'; return 'fail'; } },
      target:() => P.platform, objective:M => `Carry Kabir to the doctor on the platform · fever: ${Math.ceil(M.time||0)}s · falls ${M.falls||0}/4`,
      done(){ const a = bros[0], k = bros[1]; a.carry = null; k.off = false; k.x = a.x+.6; k.y = a.y+.3; }, fail(){ this.done(); G.flood = 0; },
      win(){ this.done(); G.flags.fever = true; say([{ who:'reporter', title:'The platform doctor', text:'"Another hour and we would be having a different talk. Whose idea was the carrying?"\n\nOut in the dark, trains crawl through brown water with their lights on, like something very old looking for something it lost.' }], () => ask('kabir','On the footbridge','Midnight. The rain gets tired. Kabir\'s forehead is cool against Arjun\'s neck.\n\n"You said she left us. You said it like you WANTED it to be true."', [
          { label:'"If she left, I can be angry. If she did not… I have to be scared."', fn:() => { G.bond = clamp(G.bond+22,0,100); G.stats.arjun.heart += 2; toast('Kabir holds out his little finger. Arjun has not done this since the village. (Heart +2)', 'Bond +22'); } }, { label:'"I heard the song too, Chhotu."', fn:() => { G.bond = clamp(G.bond+18,0,100); G.stats.arjun.smart += 1; toast('"I KNEW it." He is asleep before he finishes being right.', 'Bond +18'); } }, { label:'Say nothing. Hold him tighter.', fn:() => { G.bond = clamp(G.bond+12,0,100); G.stats.arjun.grit += 2; toast('Some things are said with the arms. (Grit +2)', 'Bond +12'); } } ], bros[0])); } },
  ];
  // slot the new chapters into the running order
  const idx = id => MISSIONS.findIndex(m => m.id===id);
  MISSIONS.splice(idx('tiffin')+1, 0, story[0], story[1]); MISSIONS.splice(idx('gaana')+1, 0, story[2]);
  { const t = MISSIONS[idx('tiffin')], w0 = t.win; t.win = function(M){ bros.forEach(b => b.carry = null); G.flags.tiffin = true; w0.call(t,M); const all = G.card ? [G.card, ...G.cards] : G.cards; const cut = all.filter(c => !/Interlude/.test(c.title)); G.card = cut.shift() || null; G.cards = cut; const lastC = G.cards[G.cards.length-1] || G.card; if(lastC) lastC.then = () => startMission(story[0]); }; }
  MISSIONS[idx('ledger')].need = () => G.flags.room && G.flags.flood && hour() >= 19;

  /* ------------------------------------------------ PROMPTS (merged into the E-key list) */
  function extraPrompts(b, out){
    if(G.aai) return out.filter(p => p.keep);
    if(b.ride){ const r = b.ride, slow = speed(r) < 1.6, res = []; if(r.driver !== b) return res; if(slow){ const p = !G.fare && /auto|taxi/.test(r.kind) && G.peds.filter(q => q.hail && dist(q,b) < 3).sort((a,c) => dist(a,b)-dist(c,b))[0]; if(p) res.push({ label:`[E] Pick up: ${p.hail.dest[0]}`, act:() => pickUp(p, r) });
        if(near(b,P.garage,3)) res.push({ label:`[E] Repair and respray ₹80${G.heat?' (police lose you)':''}`, act:() => { if(spend(b,80)){ r.hp = r.sp.hp; if(G.heat && !seen()){ G.heat = 0; G.jeeps = []; } AUD.sfx('pass'); toast('"New colour, new karma." The jeeps go looking for a different ride.', 'Ustad Garage'); } } });
        if(near(b,P.race,3.5) && hour() >= 20 && !G.race && !G.mission && !G.fare) res.push({ label:'[E] Night race: ₹50 stake', act:startRace }); for(const m of MISSIONS) if(missionAvailable(m) && near(b,m.giver,2.6)) res.push({ label:`[E] ${m.title}`, act:() => startMission(m), mission:true }); }
      return res; }
    SUNS.forEach((s2,i) => { if(G.flags.suns && !G.suns[i] && Math.hypot(s2[0]-b.x,s2[1]-b.y) < 1.3) out.unshift({ label:'[E] A chalk sun…', act:() => sunAct(i) }); });
    const r = nearRide(b); if(r) out.push({ label:`[F] ${b.sp==='kabir' ? 'Too tall for Kabir: ' : 'Drive '}${r.ours ? 'Rani' : r.sp.name}`, act:() => enter(b, r) });
    return out; }

  /* ------------------------------------------------ MAP SCREEN + GPS */
  const mapGeom = () => { const s2 = Math.min((VW-120)/((W+H)*2), (VH-150)/(W+H)); return { s:s2, x0:VW/2 - (W-H)*s2, y0:VH/2 - (W+H)*s2/2 + 20 }; };
  const toMap = (g,x,y) => [ g.x0 + (x-y)*2*g.s, g.y0 + (x+y)*g.s ];
  function drawMap(t){ cx.fillStyle = 'rgba(8,6,4,.93)'; cx.fillRect(0,0,VW,VH); if(!miniCv) buildMini(); const g = mapGeom(), [ax,ay] = toMap(g,0,H); cx.drawImage(miniCv, ax, toMap(g,0,0)[1], miniCv.width*g.s, miniCv.height*g.s);
    spaced('BAMBAI', VW/2, 44, 30, '#ffc83a', 12, 800, FD); txt('Click to set a waypoint   ·   M / Esc to close', VW/2, 68, 13, 'rgba(246,234,210,.7)', 'center', 600);
    for(const d of DISTRICTS){ const [x,y] = toMap(g,(d[1]+d[3])/2,(d[2]+d[4])/2); txt(d[0], x, y, 12, 'rgba(255,243,218,.9)', 'center', 700, FU, 'rgba(0,0,0,.75)'); }
    if(G.gps){ cx.strokeStyle = '#ff9ad0'; cx.lineWidth = 3; cx.beginPath(); G.gps.forEach((p,i) => { const [x,y] = toMap(g,p.x,p.y); i ? cx.lineTo(x,y) : cx.moveTo(x,y); }); cx.stroke(); }
    const dot = (e,c,r=6) => { const [x,y] = toMap(g,e.x,e.y); cx.fillStyle = c; cx.beginPath(); cx.arc(x,y,r,0,7); cx.fill(); cx.strokeStyle = '#1a120c'; cx.lineWidth = 2; cx.stroke(); };
    dot(P.home,'#fff'); dot(P.garage,'#5ab8f0'); if(G.flags.fares) dot(P.race,'#ff7a3a'); for(const m of MISSIONS) if(missionAvailable(m)) dot(m.giver,'#ffc83a',8); SUNS.forEach((s2,i) => { if(G.suns[i]) dot({x:s2[0],y:s2[1]},'#ffe27a',4); }); if(G.wp) dot(G.wp,'#ff9ad0',8); bros.forEach(b => { if(!b.off) dot(b,b.col,7); });
    [['#fff','Home'],['#ffc83a','Story'],['#5ab8f0','Garage'],['#ff7a3a','Races'],['#ffe27a',`Suns found ${Object.keys(G.suns).length}/12`]].forEach(([c,l],i) => { cx.fillStyle = c; cx.beginPath(); cx.arc(40,VH-150+i*24,6,0,7); cx.fill(); txt(l,56,VH-145+i*24,13,'#f6ead2','left',600); });
    const st = G.stats; [['Arjun',st.arjun,'#ff8a6a'],['Kabir',st.kabir,'#ffd35a']].forEach(([n,q,c],i) => { txt(n, VW-230, VH-140+i*62, 16, c, 'left', 700, FD); txt(`Grit ${q.grit}   Hustle ${q.hustle}   Heart ${q.heart}   Smarts ${q.smart}`, VW-230, VH-118+i*62, 12, '#f6ead2', 'left', 600); }); }
  function mapClick(sx, sy){ const g = mapGeom(), a = (sx/uiS-g.x0)/(2*g.s), b = (sy/uiS-g.y0)/g.s, u = (a+b)/2, w2 = (b-a)/2; if(u<0||w2<0||u>W||w2>H) return; const { x, y } = openSpot(u, w2); G.wp = G.wp && Math.hypot(G.wp.x-x,G.wp.y-y) < 3 ? null : { x, y }; gps(true); AUD.sfx('ui'); }
  function currentTarget(){ const M = G.mission; if(M){ const t = M.def.target(M); if(t) return t; } if(G.race) return { x:G.race.T.cps[Math.min(G.race.cp,G.race.T.cps.length-1)][0]+1, y:G.race.T.cps[Math.min(G.race.cp,G.race.T.cps.length-1)][1] }; if(G.fare) return G.fare.at; if(G.tiffinJob) return G.tiffinJob.t; return G.wp; }
  let gpsT = 0; function gps(force){ const t = currentTarget(), b = lead(); if(!t || G.aai){ G.gps = null; return; } if(!force && gpsT > 0) return; gpsT = .7; if(dist(b,t) < 5){ G.gps = null; if(t === G.wp){ G.wp = null; } return; } G.gps = roadPath(b, { x:clamp(t.x,0,W-1), y:clamp(t.y,0,H-1) }, false); }

  /* ------------------------------------------------ SETUP + TICK */
  function init(){ // turn parked scooters into real ones, line up autos and taxis
    for(let i=STATICS.length-1;i>=0;i--) if(STATICS[i].s==='p_scooter'){ const s2 = STATICS[i]; STATICS.splice(i,1); G.rides.push(mkRide('scooter', s2.x+.5, s2.y+.5, rnd(0,6))); }
    [['auto',44.5,22.6,0,{ours:true}],['auto',16,23.4,0],['auto',33.5,49.4,0],['auto',72,49.4,0],['auto',93.4,30,1.57],['auto',37.4,62,1.57],['taxi',45.5,21.4,0],['taxi',64,49.3,0],['taxi',90.8,20,1.57],['taxi',30,7.6,0],['taxi',88,76.6,0],['scooter',11.5,46.4,0],['scooter',8,59.3,0],['scooter',29.4,73.2,0],['scooter',99,17,1],['scooter',84,60.6,2],['scooter',60,76.5,0],['scooter',108,49.4,0],['scooter',14,77.6,0]].forEach(([k,x,y,a,o]) => G.rides.push(mkRide(k,x,y,a,o)));
    G.cows = [0,1,2,3,4,5].map(() => { const c = {}; cowSpot(c); return c; });
    G.rides.forEach(r => { const q = openSpot(r.x,r.y,r); r.x = q.x; r.y = q.y; r.home = { x:q.x, y:q.y, ang:r.ang }; }); }
  const cowSpot = c => { const v = pick(LANES); let along; do { along = v.ax==='x' ? rnd(6,W-6) : rnd(12,86); } while((v.ax==='x' ? VR : HR).some(j => Math.abs(along-j-1) < 5)); c.x = v.ax==='x' ? along : v.p; c.y = v.ax==='x' ? v.p : along; c.ang = rnd(0,6.28); c.t = rnd(70,160); };
  function laneLimit(c){ let lim = Infinity; const L = c.L; for(const q of G.cows){ if(Math.abs((L.ax==='x'?q.y:q.x)-L.p) > .5) continue; const ahead = ((L.ax==='x'?q.x:q.y)-c.pos)*L.d; if(ahead > 0 && ahead < 6) lim = Math.min(lim, ahead-c.len/2-.75); } for(const r of [...G.rides, ...G.jeeps, ...(G.race ? G.race.riv : [])]){ const across = L.ax==='x' ? r.y-L.p : r.x-L.p; if(Math.abs(across) > .72) continue; const ahead = ((L.ax==='x'?r.x:r.y)-c.pos)*L.d; if(ahead > -.2 && ahead < 7) lim = Math.min(lim, ahead - c.len/2 - r.sp.len/2 - .35); }
    for(const b of bros){ if(b.off || b.ride || b.visible <= 0) continue; } return lim; }
  function tick(dt){
    const b = lead(); if(G.flood > 0 && !(G.mission && G.mission.id==='flood')) G.flood = Math.max(0, G.flood-dt*.05); gpsT -= dt; gps(false);
    for(const r of G.rides) if(r.driver && r.driver.ride !== r) r.driver = null; else if(!r.driver && speed(r) > .02) step(r,0,0,true,dt);
    if(!G.aai){ if((take('KeyF') || take('PadB0')) && !bros[0].off){ const d = G.mode==='solo' ? b : bros[0]; if(d.ride){ if(speed(d.ride) < 5) exit(d.ride.driver || d); else toast('Slow down first!', 'Arrey'); } else { const r = nearRide(d); if(r) enter(d,r); } }
      updateJeeps(dt); updateFares(dt); updateRace(dt); updateEncounters(dt); }
    if(!b.ride) AUD.engine(0,0); { const js = G.jeeps.filter(j => j.siren && dist(j,b) < 26).sort((p,q) => dist(p,b)-dist(q,b))[0]; if(js) AUD.sirenLoop(true,js.x,js.y); else AUD.sirenLoop(false); }
    if(take('KeyM')) { openMenu('map'); if(document.pointerLockElement) document.exitPointerLock(); }
    for(const c of G.cows){ c.said = (c.said||0)-dt; c.t -= dt; if(c.t < 0 && dist(c,b) > 24) cowSpot(c); }
    const n = districtOf(b); if(n !== dName){ if(dName) dT = 3.2; dName = n; } dT -= dt;
    // bond perks
    if(G.bond >= 90) for(const q of bros) if(!q.off && q.energy < 12 && dist(bros[0],bros[1]) < 3 && !(G.reviveDay === G.day)){ G.reviveDay = G.day; q.energy = 55; float(q,'DO BHAI!','#ff9ad0'); toast(`${other(q).name} drags ${q.name} up by the arm. "Uth. Abhi nahi."`, 'Bond perk'); }
    if(G.flags.allSuns) bros.forEach(q => { if(!q.moving) q.energy = Math.min(100,q.energy+dt*.5); });
    if(G.flags.dog && G.cops.some(c => dist(c,b) < 9 && !c.barked)){ G.cops.forEach(c => c.barked = dist(c,b) < 12); if(!b.ride) float(b,'Bhow! (police near)','#9fd8ff'); } G.cops.forEach(c => { if(dist(c,b) > 14) c.barked = false; });
  }
  const music = () => { const r = lead().ride; if(G.aai) return 'aai'; if(r && STATIONS[G.station][0] && !G.heat) return STATIONS[G.station][0]; if(G.race) return 'chase'; return null; };

  /* ------------------------------------------------ HUD ADD-ONS */
  function hud(t){
    const b = lead(), r = b.ride;
    if(dT > 0 && !G.banner){ const a = clamp(Math.min(dT,(3.2-dT)*3),0,1); cx.globalAlpha = a; txt(dName, VW/2, VH*.27, 44, '#fff3da', 'center', 700, FD, 'rgba(0,0,0,.55)'); cx.globalAlpha = 1; }
    if(r){ const v = Math.round(speed(r)*7), x = IS_TOUCH ? VW/2-70 : VW-372, y = VH-(IS_TOUCH ? 92 : 96); glass(x, y, 146, 74, 14); txt(v, x+16, y+44, 38, '#fff3da', 'left', 700, FD); txt('km/h', x+82, y+44, 12, 'rgba(246,234,210,.7)', 'left', 700); bar(x+16, y+56, 114, r.hp/r.sp.hp*100, r.hp < r.sp.hp*.35 ? '#ff5a4a' : '#a6f28a'); }
    if(G.fare){ const F = G.fare; glass(VW/2-190, 122, 380, 52, 12); txt(`→ ${F.to}`, VW/2-174, 144, 16, '#ffc83a', 'left', 700, FD); txt(F.time > 0 ? `${Math.ceil(F.time)}s` : 'LATE', VW/2+174, 144, 16, F.time > 8 ? '#a6f28a' : '#ff6a5a', 'right', 800); txt('comfort', VW/2-174, 163, 10, 'rgba(246,234,210,.7)', 'left', 700); bar(VW/2-128, 157, 302, F.comfort, F.comfort > 50 ? '#5ab8f0' : '#ff6a5a'); }
    if(G.race){ const Q = G.race; if(Q.t < 0) txt(Math.ceil(-Q.t), VW/2, VH*.42, 130, '#ffc83a', 'center', 800, FD, 'rgba(0,0,0,.6)'); glass(VW/2-120, 122, 240, 44, 12); txt(`${['','1st','2nd','3rd'][Q.pos]}   ·   ${Math.min(Q.cp,Q.T.cps.length)}/${Q.T.cps.length}   ·   ${Math.max(0,Q.t).toFixed(1)}s`, VW/2, 150, 17, '#fff3da', 'center', 800); }
    if(G.bustT > .15){ txt('PAKDE GAYE…', VW/2, VH*.3, 30, `rgba(255,90,74,${.6+.4*Math.sin(t*20)})`, 'center', 800, FD, 'rgba(0,0,0,.7)'); }
    if(G.aai) txt(b.inLight ? '☀ IN THE LIGHT' : '☾ in shadow', VW/2, VH*.8, 18, b.inLight ? '#ffc83a' : '#9fd8ff', 'center', 800, FU, 'rgba(0,0,0,.7)'); }
  return { waterY, waterDepth, init, autopilot, tick, drive, laneLimit, choiceInput, drawChoices, ask, busted, los, extraPrompts, seen, hud, drawMap, mapClick, music, SUNS, story, step, fits, enter, exit, nearRide, mkRide, speed, startRace, pickUp, currentTarget, roadPath, beAai, districtOf, DISTRICTS, PLACES, lead, TRACKS, lit };
})();
