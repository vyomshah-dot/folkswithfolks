/* =====================================================================
   DO BHAI — real-time 3D view (three.js r147) for Third-person / First-person cameras
   The same live game state as the isometric view, rebuilt from the Blender GLBs.
   Game space (gx, gy, h)  →  three.js (gy, h, -gx)    (the Blender/glTF frame, so signs read correctly)
   Loaded lazily the first time a 3D camera is chosen. Mouse: click to lock, move to look.
   ===================================================================== */
'use strict';
const CAM = { mode:'iso', yaw:-2.3, pitch:.38, fpPitch:.05, dist:5.2, locked:false, sens:1 };
window.CAM = CAM;
const R3 = (() => {
  let THREEok = false, loading = false, ready = false;
  let renderer, scene, camera, sun, hemi, amb, cv3, ground, T = {}, emissive = [], lampLights = [], boxes = [], tagPos = [];
  const objs = new Map();            // game entity → three group
  const V3 = (gx, gy, h=0) => new THREE.Vector3(gy, h, -gx);
  const toGame = v => ({ x: -v.z, y: v.x });

  function loadScript(src){ return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  async function boot(){
    if(loading || ready) return; loading = true;
    try{
      if(!window.THREE) await loadScript('vendor/three.min.js');
      if(!THREE.GLTFLoader) await loadScript('vendor/GLTFLoader.js');
      if(!window.GLB3D) await loadScript('models3d.js');
      THREEok = true;
      const loader = new THREE.GLTFLoader();
      const names = Object.keys(window.GLB3D);
      await Promise.all(names.map(n => new Promise(res => {
        const bin = atob(GLB3D[n]); const buf = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) buf[i] = bin.charCodeAt(i);
        loader.parse(buf.buffer, '', g => { T[n] = g.scene; res(); }, () => res());
      })));
      build(); ready = true; loading = false;
      toast('3D city ready. Click the game to look around with the mouse. Esc releases the cursor.', 'Camera');
    }catch(e){ loading = false; console.error('3D load failed', e); CAM.mode = 'iso'; toast('3D view could not load on this device.', 'Camera'); }
  }

  /* ---------------- scene */
  function build(){
    cv3 = document.createElement('canvas'); cv3.id = 'c3';
    cv3.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:none;filter:saturate(1.08) contrast(1.04)';
    document.body.insertBefore(cv3, document.getElementById('c'));
    const c2 = document.getElementById('c'); c2.style.position = 'fixed'; c2.style.inset = '0';
    renderer = new THREE.WebGLRenderer({ canvas:cv3, antialias:!IS_TOUCH, powerPreference:'high-performance' });
    renderer.setPixelRatio(Math.min(IS_TOUCH ? 1.5 : 2, devicePixelRatio||1));
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !IS_TOUCH; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xc9b8a0, 30, 90);
    camera = new THREE.PerspectiveCamera(62, 1, .08, 140);
    hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6a5440, .7); scene.add(hemi);
    amb = new THREE.AmbientLight(0xffffff, .12); scene.add(amb);
    sun = new THREE.DirectionalLight(0xffe0b8, 2.4); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left:-26, right:26, top:26, bottom:-26, near:1, far:120 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
    scene.add(sun); scene.add(sun.target);
    for(let i=0;i<10;i++){ const l = new THREE.PointLight(0xffb060, 0, 9, 1.6); scene.add(l); lampLights.push(l); }
    buildGround();
    for(const s of STATICS) placeStatic(s);
    // platform slab
    const plat = new THREE.Mesh(new THREE.BoxGeometry(4, .22, W-46), new THREE.MeshStandardMaterial({ color:0xa39d93, roughness:.9 }));
    plat.position.copy(V3(46 + (W-46)/2, 15, .11)); plat.receiveShadow = true; scene.add(plat);
    resize3();
  }
  function buildGround(){
    const O = OUTER, PX = 16, GW = W + 2*O, GH = H + 2*O;
    const c = document.createElement('canvas'); c.width = GW*PX; c.height = GH*PX; const g = c.getContext('2d');
    const col = { t_road:'#3a393e', t_zebra_x:'#3a393e', t_zebra_y:'#3a393e', t_foot:'#b3a082', t_prom:'#d4c6a8', t_sand:'#dcc38c', t_water:'#1d5f80', t_plat:'#a39d93', t_plat_edge:'#a39d93', t_track:'#5a4a3c', t_grass:'#6a8a40', t_dirt:'#86674a', t_court:'#978b77' };
    for(let y=-O;y<H+O;y++) for(let x=-O;x<W+O;x++){
      const t = (x>=0&&x<W&&y>=0&&y<H) ? tile[y][x] : outerTile(x,y); const px = (x+O)*PX, py = (y+O)*PX;
      g.fillStyle = col[t] || '#999'; g.fillRect(px, py, PX, PX);
      if(t==='t_foot' || t==='t_prom'){ g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 1; g.strokeRect(px+.5, py+.5, PX/2, PX/2); g.strokeRect(px+PX/2+.5, py+PX/2+.5, PX/2-1, PX/2-1); }
      if(t==='t_zebra_x') for(let k=0;k<4;k++){ g.fillStyle = 'rgba(235,230,215,.85)'; g.fillRect(px+1+k*4, py+1, 2, PX-2); }
      if(t==='t_zebra_y') for(let k=0;k<4;k++){ g.fillStyle = 'rgba(235,230,215,.85)'; g.fillRect(px+1, py+1+k*4, PX-2, 2); }
      if(t==='t_track'){ g.fillStyle = '#3e3026'; for(let k=0;k<4;k++) g.fillRect(px+k*4+1, py+2, 2, PX-4); g.fillStyle = '#b8b8bc'; g.fillRect(px, py+4, PX, 1.5); g.fillRect(px, py+PX-5, PX, 1.5); }
      if(t==='t_plat_edge'){ g.fillStyle = '#e8c22a'; g.fillRect(px, py, PX, 2); }
      if(t==='t_water'){ g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(px+2, py+5+(x%3)); g.lineTo(px+10, py+5+(x%3)); g.stroke(); }
      if(t==='t_grass' || t==='t_dirt' || t==='t_sand'){ for(let k=0;k<3;k++){ g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(px + ((x*7+k*5)%13), py + ((y*5+k*3)%13), 3, 2); } }
    }
    // lane dashes
    g.fillStyle = 'rgba(236,230,210,.7)';
    for(const ry of [6, 25]) for(let x=-O;x<W+O;x++) if((x & 1) === 0) g.fillRect((x+O)*PX+2, (ry+O)*PX-1, PX*.6, 2);
    for(const rx of [21, 39]) for(let y=7;y<H+O;y++) if((y & 1) === 0) g.fillRect((rx+O)*PX-1, (y+O)*PX+2, 2, PX*.6);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    const geo = new THREE.BufferGeometry();
    const a = V3(-O,-O), b = V3(W+O,-O), cc = V3(W+O,H+O), d = V3(-O,H+O);
    geo.setAttribute('position', new THREE.Float32BufferAttribute([a.x,0,a.z, b.x,0,b.z, cc.x,0,cc.z, d.x,0,d.z], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0,1, 1,1, 1,0, 0,0], 2));
    geo.setIndex([0,2,1, 0,3,2]); geo.computeVertexNormals();
    ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map:tex, roughness:.95 }));
    if(ground.geometry.attributes.normal.getY(0) < 0) geo.setIndex([0,1,2, 0,2,3]), geo.computeVertexNormals();
    ground.receiveShadow = true; scene.add(ground);
  }
  function inst(name){
    const t = T[name]; if(!t) return null;
    const g = t.clone(true);
    g.traverse(o => { if(o.isMesh){ o.castShadow = true; o.receiveShadow = true;
      const m = o.material; if(m && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > .05 && !m.userData.reg){ m.userData.reg = 1; m.userData.ei = m.emissiveIntensity || 1; emissive.push(m); } } });
    return g;
  }
  function placeStatic(s){
    let name = s.s; if(s.sig) name = 'p_signal_g';
    const g = inst(name); if(!g) return;
    g.position.copy(V3(s.x, s.y, 0)); scene.add(g); s.o3 = g; s.o3name = s.s;
    if(s.sig){ s.o3sig = { r:inst('p_signal_r'), a:inst('p_signal_a'), g }; for(const k of ['r','a']){ const o = s.o3sig[k]; o.position.copy(g.position); o.visible = false; scene.add(o); } }
    if(s.w*s.d >= 1.5){ const bx = new THREE.Box3().setFromObject(g); boxes.push(bx); }
  }

  /* ---------------- characters & vehicles */
  const PARTS = ['body','thighL','thighR','shinL','shinR','upperL','upperR','foreL','foreR'];
  function charObj(e, sp){
    let o = objs.get(e);
    if(o && o.userData.sp === sp) return o;
    if(o){ scene.remove(o); }
    o = inst(`c_${sp}_2_idle`) || new THREE.Group(); o.userData.sp = sp; o.userData.parts = {};
    o.traverse(n => { for(const p of PARTS) if(n.name && n.name.endsWith('_' + p)) o.userData.parts[p] = n; });
    if(o.userData.parts.body) o.userData.baseY = o.userData.parts.body.position.y;
    scene.add(o); objs.set(e, o); return o;
  }
  function poseChar(o, e, carry){
    const P = o.userData.parts; if(!P.body) return;
    const walk = !!e.moving, ph = (e.anim||0) * 1.05;
    const leg = (side, phi) => { const th = walk ? -26*Math.sin(phi) : (side==='L'?2:-2), kn = walk ? 5 + 34*Math.max(0, Math.cos(phi)) : 3;
      if(P['thigh'+side]) P['thigh'+side].rotation.set(0, 0, -th*Math.PI/180); if(P['shin'+side]) P['shin'+side].rotation.set(0, 0, -kn*Math.PI/180); };
    leg('L', ph); leg('R', ph + Math.PI);
    P.body.position.y = o.userData.baseY + (walk ? .014*Math.cos(2*ph) : 0);
    P.body.rotation.set(0, walk ? 5*Math.sin(ph)*Math.PI/180 : 0, walk ? 4*Math.PI/180 : 0);
    for(const [sd, sg] of [['L',1],['R',-1]]){
      const up = P['upper'+sd], fo = P['fore'+sd]; if(!up || !fo) continue;
      if(carry){ up.rotation.set((sd==='L'?-12:12)*Math.PI/180, 0, 158*Math.PI/180); fo.rotation.set(0,0,30*Math.PI/180); }
      else { const a = walk ? sg*24*Math.sin(ph) : 0; up.rotation.set(sg*-6*Math.PI/180, 0, -a*Math.PI/180); fo.rotation.set(0, 0, (14 + (walk ? 12*Math.max(0,-a/24) : 0))*Math.PI/180); }
    }
  }
  function syncChar(e, sp, visible=true){
    const o = charObj(e, sp); o.visible = visible; o.userData.seen = true;
    o.position.copy(V3(e.x, e.y, 0));
    const fx = e.fx===undefined ? 0 : e.fx, fy = e.fy===undefined ? 1 : e.fy;
    const target = Math.atan2(fx, fy); let d = target - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * .3;
    const carry = e.carry && (sp==='arjun'||sp==='kabir') && e.carry.kind !== 'balloons';
    poseChar(o, e, carry);
    // carried item
    const ik = e.carry ? (e.carry.kind==='bag' ? (e.carry.heavy?'i_trunk':'i_bag') : CARRY_SPR[e.carry.kind]) : null;
    if(o.userData.itemK !== ik){ if(o.userData.item){ o.remove(o.userData.item); o.userData.item = null; } o.userData.itemK = ik;
      if(ik){ const it = inst(ik); if(it){ it.position.set(0, (e.h||1.3) + .1, 0); o.add(it); o.userData.item = it; } } }
  }
  function syncProp(key, name, x, y, rotY, h=0){
    let o = objs.get(key); if(!o || o.userData.n !== name){ if(o) scene.remove(o); o = inst(name) || new THREE.Group(); o.userData.n = name; scene.add(o); objs.set(key, o); }
    o.position.copy(V3(x, y, h)); o.rotation.y = rotY; o.visible = true; o.userData.seen = true; return o;
  }
  const vRot = (dx, dy) => { const vx = dy, vz = -dx; return Math.atan2(-vx, -vz); };   // vehicles face glTF -Z (= game +x)

  /* ---------------- markers, cones, bottles */
  const mk = {}; let coneMeshes = [], bottleMesh = null;
  function marker(key, p, color){
    let m = mk[key];
    if(!m){ const g = new THREE.Group();
      const d = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:1.4 })); d.position.y = 2.3; d.scale.y = 1.5; g.add(d);
      const r = new THREE.Mesh(new THREE.TorusGeometry(.6, .04, 8, 40), new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.75 })); r.rotation.x = Math.PI/2; r.position.y = .04; g.add(r);
      g.userData.d = d; g.userData.r = r; scene.add(g); m = mk[key] = g; }
    m.visible = !!p; if(p){ m.position.copy(V3(p.x, p.y, 0)); m.userData.d.rotation.y += .03; m.userData.d.position.y = 2.3 + Math.sin(performance.now()/300)*.12; const s = 1 + Math.sin(performance.now()/200)*.08; m.userData.r.scale.set(s,s,s); }
  }
  function cones(list){
    while(coneMeshes.length < list.length){ const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24, -0.75, 1.5), new THREE.MeshBasicMaterial({ color:0x88aaff, transparent:true, opacity:.22, depthWrite:false, side:THREE.DoubleSide })); m.rotation.x = -Math.PI/2; scene.add(m); coneMeshes.push(m); }
    coneMeshes.forEach((m,i) => { const c = list[i]; m.visible = !!c; if(!c) return;
      m.position.copy(V3(c.e.x, c.e.y, .05)); m.scale.set(c.r, c.r, 1);
      const v = V3(c.e.fx, c.e.fy, 0); m.rotation.z = Math.atan2(-v.z, v.x); m.material.color.set(c.col); m.material.opacity = c.op; });
  }
  function bottles(){
    if(!bottleMesh){ bottleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04,.05,.22,8), new THREE.MeshStandardMaterial({ color:0x8fd0f0, roughness:.2, transparent:true, opacity:.85 }), 40); scene.add(bottleMesh); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2.3, 0, .6));
    G.bottles.slice(0,40).forEach((b,i) => { m4.compose(V3(b.x, b.y, .05), q, new THREE.Vector3(1,1,1)); bottleMesh.setMatrixAt(i, m4); });
    bottleMesh.count = Math.min(40, G.bottles.length); bottleMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- lighting by hour */
  const lerpC = (a, b, f) => new THREE.Color(a).lerp(new THREE.Color(b), f);
  function light(tgt){
    const h = hour(), dayF = Math.max(0, Math.sin(Math.PI*(h-6.1)/13.2)), night = 1 - Math.min(1, dayF*3.2);
    const golden = Math.max(0, 1 - Math.abs(h-18)/1.4) + Math.max(0, 1 - Math.abs(h-6.6)/1)*.7;
    const az = (h-6)/12*Math.PI, el = .15 + dayF*1.05;
    const dir = new THREE.Vector3(Math.cos(az)*Math.cos(el), Math.sin(el), Math.sin(az)*Math.cos(el)*.6 + .4).normalize();
    sun.position.copy(tgt).addScaledVector(dir, 50); sun.target.position.copy(tgt);
    sun.intensity = .15 + dayF*2.6; sun.color.copy(lerpC(0xfff2dc, 0xff9a4a, Math.min(1, golden)));
    hemi.intensity = .25 + dayF*.55; hemi.color.copy(lerpC(0x3a4a80, 0xbfd4ff, dayF)); amb.intensity = .08 + night*.1;
    let sky = lerpC(0x141c3a, 0x9fc0e8, dayF); sky.lerp(new THREE.Color(0xf0a060), Math.min(.7, golden*.6)); if(G.rain) sky.lerp(new THREE.Color(0x6a7280), .5);
    scene.background = sky; scene.fog.color.copy(sky); scene.fog.near = G.rain ? 14 : 28; scene.fog.far = G.rain ? 55 : 95;
    for(const m of emissive) m.emissiveIntensity = m.userData.ei * (.25 + night*1.4);
    renderer.toneMappingExposure = 1 + night*.35;
    // nearest street lamps get real point lights at night
    if(night > .2){ const lamps = STATICS.filter(s => s.lamp).map(s => ({ s, d:(V3(s.x+.85, s.y+.5).distanceToSquared(tgt)) })).sort((a,b) => a.d-b.d).slice(0, lampLights.length);
      lampLights.forEach((l,i) => { const L = lamps[i]; if(!L){ l.intensity = 0; return; } l.position.copy(V3(L.s.x+.85, L.s.y+.5, 2.4)); l.intensity = night*2.2; }); }
    else lampLights.forEach(l => l.intensity = 0);
  }

  /* ---------------- camera */
  function focus(){ return bros[G.mode==='solo' ? G.active : 0]; }
  function placeCamera(){
    const b = focus(), eye = (b.h||1.25)*.9;
    const F = new THREE.Vector3(Math.cos(CAM.yaw), 0, Math.sin(CAM.yaw));
    if(CAM.mode === 'first'){
      const p = V3(b.x, b.y, eye); camera.position.lerp(p, .6);
      const look = new THREE.Vector3(F.x*Math.cos(CAM.fpPitch), Math.sin(CAM.fpPitch), F.z*Math.cos(CAM.fpPitch));
      camera.lookAt(camera.position.clone().add(look)); camera.fov = 70;
    } else {
      const tgt = V3(b.x, b.y, eye + .15);
      const back = new THREE.Vector3(-F.x*Math.cos(CAM.pitch), Math.sin(CAM.pitch), -F.z*Math.cos(CAM.pitch)).normalize();
      let dist = CAM.dist; const ray = new THREE.Ray(tgt, back), hit = new THREE.Vector3();
      for(const bx of boxes){ if(bx.containsPoint(tgt)) continue; if(ray.intersectBox(bx, hit)){ const d = hit.distanceTo(tgt) - .3; if(d < dist) dist = Math.max(1.2, d); } }
      CAM.curDist = CAM.curDist === undefined ? dist : CAM.curDist + (dist - CAM.curDist) * (dist < CAM.curDist ? .5 : .08);
      const want = tgt.clone().addScaledVector(back, CAM.curDist);
      camera.position.lerp(want, .35); camera.lookAt(tgt); camera.fov = 58;
    }
    camera.updateProjectionMatrix();
    return V3(b.x, b.y, 0);
  }

  /* ---------------- per-frame */
  function draw(t){
    if(!ready) return () => true;
    cv3.style.display = 'block'; resize3();
    objs.forEach(o => { o.userData.seen = false; });
    const tgt = placeCamera(); light(tgt);
    // statics that can change
    for(const s of STATICS){
      if(s.sig && s.o3sig){ const st = sigState(s.sig); s.o3sig.r.visible = st==='r'; s.o3sig.a.visible = st==='a'; s.o3sig.g.visible = st==='g'; }
      if(s.o3 && s.o3name !== s.s){ scene.remove(s.o3); placeStatic(s); }
    }
    const fpSelf = CAM.mode === 'first' ? focus() : null;
    bros.forEach(b => syncChar(b, b.sp, b !== fpSelf));
    G.peds.forEach(p => syncChar(p, p.sp));
    G.cops.forEach(c => syncChar(c, 'havaldar'));
    syncChar(pakya, 'pakya');
    for(const n of NPCS){ if(n.vehicle) syncProp(n, 'v_taxi_px', n.x, n.y, vRot(-1,0)); else syncChar(n, n.sp); }
    for(const m of MISSIONS) if(missionAvailable(m) && m.giver && m.giver.sp !== 'kabir') syncChar(m.giver, m.giver.sp);
    for(const c of G.cars){ const p = carXY(c); syncProp(c, `${c.k.s}_px`, p.x, p.y, c.L.ax==='x' ? vRot(c.L.d,0) : vRot(0,c.L.d)); }
    if(G.train){ for(let i=0;i<2;i++){ const x = G.train.x + i*4.1 + 2; syncProp('train'+i, 'v_train_px', x, G.train.track, 0); } }
    for(const g of G.bags) if(!g.holder) syncProp(g, g.heavy ? 'i_trunk' : 'i_bag', g.x, g.y, 0);
    objs.forEach((o,k) => { if(!o.userData.seen){ o.visible = false; if(typeof k === 'object' && !G.cars.includes(k) && !G.bags.includes(k) && !G.peds.includes(k) && !NPCS.includes(k) && !bros.includes(k) && k !== pakya && !G.cops.includes(k) && !MISSIONS.some(m => m.giver === k)){ scene.remove(o); objs.delete(k); } } });
    bottles();
    // markers & cones
    const M = G.mission;
    marker('giver', (MISSIONS.find(m => missionAvailable(m)) || {}).giver, 0xffc83a);
    marker('target', M ? M.def.target(M) : G.tiffinJob ? G.tiffinJob.t : null, 0x4ade80);
    const cl = G.cops.map(c => ({ e:c, r:isNight()?4.5:6.5, col: G.heat>0 ? 0xff3c30 : 0x88aaff, op: G.heat>0 ? .3 : .18 }));
    if(M && M.guard) cl.push({ e:M.guard, r:5.2, col: M.distract>0 ? 0xffdc78 : 0xff3c30, op:.3 });
    cones(cl);
    renderer.render(scene, camera);
    return () => true;
  }
  function resize3(){ if(!renderer) return; const w = innerWidth, h = innerHeight; if(cv3.width !== Math.floor(w*renderer.getPixelRatio()) || camera.aspect !== w/h){ renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); } }
  function project(x, y, z){ const v = V3(x, y, z).project(camera); return [ (v.x*.5+.5)*RVW, (-v.y*.5+.5)*RVH, v.z > 1 || v.z < -1 ]; }

  /* ---------------- world-space UI for 3D (labels, prompts, floats) */
  function worldUI(t){
    setScreen();
    const lab = (e, text, col, z) => { const [sx,sy,behind] = project(e.x, e.y, z); if(behind || sx < -50 || sx > RVW+50) return; txt(text, sx, sy, 12, col, 'center', 800, FU, 'rgba(0,0,0,.7)'); };
    bros.forEach(b => { if(CAM.mode==='first' && b === focus()) return; lab(b, b.name, b.col, (b.h||1.25) + .45); });
    for(const c of G.cops) if(c.chase) lab(c, '!', '#ff4a3a', 1.9);
    for(const n of NPCS) if(n.name) lab(n, n.name, '#ffe8b0', 1.8);
    for(const m of MISSIONS) if(missionAvailable(m) && m.giver) lab(m.giver, m.title.split(' (')[0], '#ffc83a', 2.75);
    for(const f of G.floats){ const [sx,sy,behind] = project(f.x, f.y, f.z + .4); if(behind) continue; cx.globalAlpha = clamp(f.t,0,1); txt(f.text, sx, sy, 16, f.col, 'center', 800, FU, 'rgba(0,0,0,.75)'); cx.globalAlpha = 1; }
    // the active brother's prompt, centred low on screen (camera-relative games show it here)
    const b = focus();
    if(b.prompts && b.prompts[0] && !G.card){ const l = b.prompts[0].label.replace(/^\[E\] /,''); const key = IS_TOUCH ? '●' : 'E / Click';
      cx.font = `700 14px ${FU}`; const w = cx.measureText(l).width + 92, x0 = RVW/2 - w/2, y0 = RVH*.7;
      cx.fillStyle = b.prompts[0].mission ? 'rgba(120,70,0,.92)' : 'rgba(14,10,8,.82)'; rr(x0, y0, w, 30, 15); cx.fill();
      cx.fillStyle = '#f6ead2'; rr(x0+6, y0+6, 70, 18, 5); cx.fill(); txt(key, x0+41, y0+19.5, 11, '#1a120c', 'center', 900);
      txt(l, x0+84, y0+20, 14, '#fff3da', 'left', 700); }
    if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2, w = 160, x0 = RVW/2-w/2, y0 = RVH*.62; cx.fillStyle = 'rgba(0,0,0,.75)'; rr(x0-4,y0-4,w+8,18,9); cx.fill(); cx.fillStyle = '#d4a017'; cx.fillRect(x0+w*.38,y0,w*.24,10); cx.fillStyle = '#fff'; cx.fillRect(x0+w*p-2,y0-4,4,18); }
    if(CAM.mode === 'first'){ cx.fillStyle = 'rgba(255,243,218,.85)'; cx.beginPath(); cx.arc(RVW/2, RVH/2, 2.5, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.4)'; cx.lineWidth = 1; cx.stroke(); }
    if(!CAM.locked && !IS_TOUCH && !G.card && !G.menu){ const a = .55 + .25*Math.sin(t*3); txt('Click to look around with the mouse  ·  V to change camera', RVW/2, RVH - 70, 13, `rgba(255,243,218,${a})`, 'center', 700, FU, 'rgba(0,0,0,.6)'); }
  }

  return {
    boot, get ready(){ return ready; },
    active(){ return ready && CAM.mode !== 'iso' && G.scene !== 'title'; },
    draw, worldUI, project,
    hide(){ if(cv3) cv3.style.display = 'none'; },
    projectHUD(p){ const [x,y,behind] = project(p.x, p.y, 1); return behind ? [RVW/2/uiS, (RVH+999)/uiS] : [x/uiS, y/uiS]; },
    // camera-relative movement: screen-space input (dx right, dy down/back) → game-space direction
    moveDir(dx, dy){ const fx = Math.cos(CAM.yaw), fz = Math.sin(CAM.yaw); const mx = fx*(-dy) + (-fz)*dx, mz = fz*(-dy) + fx*dx; return { x: -mz, y: mx }; },
  };
})();
window.R3 = R3;

/* ---------------- camera switching */
const CAM_NAMES = { iso:'Isometric', third:'Third person', first:'First person' };
function setCamera(mode){
  CAM.mode = mode;
  if(mode !== 'iso'){ R3.boot(); const b = bros[G.mode==='solo' ? G.active : 0];
    if(Math.abs(b.fx)+Math.abs(b.fy) > .1){ const v = { x:b.fy, z:-b.fx }; CAM.yaw = Math.atan2(v.z, v.x); } }
  else { R3.hide(); if(document.pointerLockElement) document.exitPointerLock(); }
  banner('start', CAM_NAMES[mode], 'CAMERA');
}
function cycleCamera(){ setCamera({ iso:'third', third:'first', first:'iso' }[CAM.mode]); }

/* ---------------- mouse: look, click-to-act, click-to-move, menus */
(() => {
  const c2 = document.getElementById('c');
  const inPlay = () => G.scene === 'play' && !G.card && !G.menu;
  document.addEventListener('pointerlockchange', () => { CAM.locked = !!document.pointerLockElement; });
  addEventListener('mousemove', e => {
    if(CAM.locked && CAM.mode !== 'iso'){ const k = .0024 * CAM.sens;
      CAM.yaw += e.movementX * k;
      if(CAM.mode === 'first') CAM.fpPitch = clamp(CAM.fpPitch - e.movementY*k, -1.25, 1.25);
      else CAM.pitch = clamp(CAM.pitch + e.movementY*k, .06, 1.25);
      return; }
    // hover menus
    if((G.menu || G.scene==='title') && G.menuRects){ const r = G.menuRects.find(r2 => e.clientX >= r2.x && e.clientX <= r2.x+r2.w && e.clientY >= r2.y && e.clientY <= r2.y+r2.h); if(r && G.menu && G.menu.sel !== r.i){ G.menu.sel = r.i; } c2.style.cursor = r ? 'pointer' : 'default'; return; }
    c2.style.cursor = inPlay() && CAM.mode==='iso' && clickTarget(e.clientX, e.clientY).act ? 'pointer' : 'default';
  });
  c2.addEventListener('pointerdown', e => {
    if(e.pointerType !== 'mouse') return; AUD.init();
    const x = e.clientX, y = e.clientY;
    if(G.menu || G.scene === 'title'){
      if(e.button !== 0) return; const r = (G.menuRects||[]).find(r2 => x >= r2.x && x <= r2.x+r2.w && y >= r2.y && y <= r2.y+r2.h); if(!r || !G.menu) return;
      const it = menuItems(G.menu.id)[r.i]; G.menu.sel = r.i; AUD.sfx('ui'); if(it && it[2] && !it[1]) it[2](x < r.x + r.w*.55 ? -1 : 1); else if(it && it[1]) it[1](); return; }
    if(G.scene === 'vote'){ const v = G.vote; if(!v.a) v.a = x < RVW/2 ? 'T' : 'E'; return; }
    if(G.card){ pressed.Enter = true; return; }
    if(G.banner && G.banner.kind === 'fail' && G.retryDef && Math.abs(y - RVH*.42) < 80){ pressed.KeyR = true; return; }
    if(G.scene !== 'play') return;
    if(CAM.mode !== 'iso'){
      if(!CAM.locked && !IS_TOUCH){ c2.requestPointerLock && c2.requestPointerLock(); return; }
      if(e.button === 0) pressed.MouseL = true;
      if(e.button === 2) keys.MouseR = true;
      return; }
    // isometric: left = walk / use, right = sprint toward
    if(e.button === 0 || e.button === 2){ const b = bros[G.mode==='solo' ? G.active : 0]; const tgt = clickTarget(x, y);
      b.clickT = tgt; b.clickSprint = e.button === 2; G.clickFx = { x:tgt.x, y:tgt.y, t:0 }; }
  });
  addEventListener('pointerup', e => { if(e.pointerType === 'mouse' && e.button === 2) keys.MouseR = false; });
  c2.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if(CAM.mode === 'third' && G.scene === 'play') CAM.dist = clamp(CAM.dist * (e.deltaY > 0 ? 1.1 : .9), 1.8, 14); }, { passive:true });
  addEventListener('keydown', e => { if(e.code === 'KeyV' && G.scene === 'play' && !G.menu) cycleCamera(); });
})();
// screen point → game tile point (isometric view), snapped to whatever is clickable there
function clickTarget(sx, sy){
  const wx = (sx - RVW/2)/Z + camX, wy = (sy - RVH/2)/Z + camY;
  const a = wx/32, b = wy/16; let x = (a+b)/2, y = (b-a)/2;
  // characters are drawn tall: prefer an NPC / giver whose body covers the click
  const cands = [...G.peds, ...NPCS, ...MISSIONS.filter(m => missionAvailable(m) && m.giver).map(m => m.giver), ...G.bags.filter(g => !g.holder)];
  let best = null, bd = 1.1;
  for(const e of cands){ for(const zz of [0, .6, 1.1]){ const [px,py] = iso(e.x, e.y, zz); const d = Math.hypot(px - wx, py - wy)/26; if(d < bd){ bd = d; best = e; } } }
  if(best) return { x:best.x, y:best.y, act:true };
  for(const A of ACTS) if(Math.hypot(A.at.x - x, A.at.y - y) < 1.4) return { x:A.at.x, y:A.at.y, act:true };
  const car = G.cars.find(c => c.stopped && sigState(c.L.ax)==='r' && (() => { const p = carXY(c); return Math.hypot(p.x-x, p.y-y) < c.len/2 + .5; })());
  if(car){ const p = carXY(car); return { x:p.x + (car.L.ax==='x' ? 0 : -.9), y:p.y + (car.L.ax==='x' ? .9 : 0), act:true }; }
  return { x, y, act:false };
}
