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
  let loading = false, ready = false, renderer, scene, camera, sun, hemi, cv3, T = {}, composer, bloom, finalPass, sky, sea = [], floodP, envRT, pmrem, envKey = -1;
  let boxes = [], lampLights = [], M_ = {}, uni = { uT:{ value:0 }, uWet:{ value:0 } }, lampList = [], fps = { acc:0, n:0, q:0 };
  const objs = new Map(), V3 = (gx, gy, h=0) => new THREE.Vector3(gy, h, -gx);
  const groundH = (x,y) => x >= 46 && x < 56 && y >= 13 && y < 17 ? .22 : 0;
  function loadScript(src){ return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  async function boot(){
    if(loading || ready) return; loading = true;
    try{
      if(!window.THREE) await loadScript('vendor/three.min.js'); if(!THREE.GLTFLoader) await loadScript('vendor/GLTFLoader.js'); if(!THREE.EffectComposer) await loadScript('vendor/postfx.js'); if(!window.GLB3D) await loadScript('models3d.js');
      const loader = new THREE.GLTFLoader(); mats();
      await Promise.all(Object.keys(GLB3D).map(n => new Promise(res => { const bin = atob(GLB3D[n]), buf = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) buf[i] = bin.charCodeAt(i); loader.parse(buf.buffer, '', g => { T[n] = bakeTemplate(n, g.scene); res(); }, () => res()); })));
      window.GLB3D = null; build(); ready = true; loading = false;
    }catch(e){ loading = false; console.error('3D load failed', e); CAM.mode = 'iso'; toast('3D view could not load on this device. Staying in the isometric view.', 'Camera'); }
  }

  /* ---------------- materials: four shared, vertex-coloured. Weathering is computed in the shader. */
  const NOISE = `
    float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fbm(vec3 p){ return vn(p)*.5+vn(p*2.1)*.27+vn(p*4.3)*.15+vn(p*8.7)*.08; }`;
  function weather(m, kind){ m.onBeforeCompile = sh => { sh.uniforms.uT = uni.uT; sh.uniforms.uWet = uni.uWet;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uT; uniform float uWet;'+NOISE);
      const col = { wall:`float g = fbm(vWP*1.15); float side = 1.-abs(vWN.y); float st = vn(vec3(vWP.x*5.,vWP.y*.35,vWP.z*5.)); diffuseColor.rgb *= mix(.66,1.12,smoothstep(.18,.72,g)); diffuseColor.rgb *= 1.-.34*side*smoothstep(.52,.88,st)*smoothstep(.2,.7,g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.1,.08), side*.5*(1.-smoothstep(0.,.75,vWP.y+g*.3))); diffuseColor.rgb *= .93+.14*h3(floor(vWP*38.));`,
        ground:`float g = fbm(vWP*vec3(.55,1.,.55)); float f2 = vn(vWP*vec3(9.,1.,9.)); diffuseColor.rgb *= mix(.68,1.14,smoothstep(.2,.75,g))*(.9+.2*f2); diffuseColor.rgb *= .92+.16*h3(floor(vWP*30.)); float pud = uWet*smoothstep(.5,.62,fbm(vWP*vec3(.8,1.,.8)+7.)); diffuseColor.rgb *= 1.-.45*uWet; `,
        water:`float w1 = vn(vec3(vWP.xz*.9+uT*.35,uT*.3)), w2 = vn(vec3(vWP.xz*2.7-uT*.5,uT*.5)); diffuseColor.rgb *= .8+.4*w1; diffuseColor.rgb += diffuseColor.rgb*3.*smoothstep(.78,.95,w1*.55+w2*.55);` }[kind];
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+col);
      if(kind==='ground') sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, pud); roughnessFactor = mix(roughnessFactor, .5, uWet*.6*(1.-pud));');
      if(kind==='water') sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 wn = vec3(vn(vec3(vWP.xz*2.2+uT*.6,uT*.4))-.5, 0., vn(vec3(vWP.zx*2.4-uT*.5,uT*.4+9.))-.5); normal = normalize(normal + (viewMatrix*vec4(wn*.55,0.)).xyz);'); }; m.customProgramCacheKey = () => 'dbw_'+kind; return m; }
  function mats(){
    M_.wall = weather(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.9, side:THREE.DoubleSide, envMapIntensity:.55 }), 'wall');
    M_.gloss = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.2, metalness:.55, side:THREE.DoubleSide, envMapIntensity:1.25 });
    M_.soft = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.72, envMapIntensity:.7, side:THREE.DoubleSide });
    M_.glow = new THREE.MeshBasicMaterial({ vertexColors:true }); M_.lamp = new THREE.MeshBasicMaterial({ vertexColors:true, color:new THREE.Color(2.4,2.4,2.4) });
    M_.water = weather(new THREE.MeshStandardMaterial({ color:0x1d6478, roughness:.12, metalness:.1, envMapIntensity:1.1 }), 'water'); M_.flood = weather(new THREE.MeshStandardMaterial({ color:0x2e2a1c, roughness:.16, transparent:true, opacity:.9, envMapIntensity:.7 }), 'water');
  }
  const classOf = m => { const e = m.emissive; if(e && e.r+e.g+e.b > .05) return /winlit|bulb/.test(m.name) ? 'glow' : 'lamp'; return m.metalness > .45 || m.roughness < .32 ? 'gloss' : 'wall'; };
  // merge a list of {geo, matrix, mat} into one vertex-coloured geometry per material class
  function mergeByClass(list, soft){
    const by = {}; for(const it of list){ let k = it.cls || classOf(it.mat); if(soft && k==='wall') k = 'soft'; (by[k] = by[k]||[]).push(it); } const out = {};
    for(const k in by){ let nv = 0, ni = 0; for(const it of by[k]){ nv += it.geo.attributes.position.count; ni += it.geo.index ? it.geo.index.count : it.geo.attributes.position.count; }
      const P_ = new Float32Array(nv*3), N_ = new Int8Array(nv*4), C_ = new Uint8Array(nv*4), I_ = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0, oi = 0;
      for(const it of by[k]){ const p = it.geo.attributes.position, n = it.geo.attributes.normal, c0 = it.geo.attributes.color, id = it.geo.index, m4 = it.matrix; nm.getNormalMatrix(m4); const flip = m4.determinant() < 0, src = it.mat && (k==='glow'||k==='lamp' ? it.mat.emissive : it.mat.color), cr = src ? Math.min(255,src.r*255) : 0, cg = src ? Math.min(255,src.g*255) : 0, cb = src ? Math.min(255,src.b*255) : 0;
        for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(m4); P_.set([v.x,v.y,v.z],(o+i)*3); v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize(); N_.set([v.x*127,v.y*127,v.z*127,0],(o+i)*4); if(c0) C_.set([c0.array[i*4],c0.array[i*4+1],c0.array[i*4+2],255],(o+i)*4); else C_.set([cr,cg,cb,255],(o+i)*4); }
        const cnt = id ? id.count : p.count; for(let i=0;i<cnt;i+=3){ const A = id ? id.getX(i) : i, B = id ? id.getX(i+1) : i+1, D = id ? id.getX(i+2) : i+2; I_[oi+i] = o+A; I_[oi+i+1] = o+(flip?D:B); I_[oi+i+2] = o+(flip?B:D); } o += p.count; oi += cnt; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P_,3)); g.setAttribute('normal', new THREE.BufferAttribute(N_,4,true)); g.setAttribute('color', new THREE.BufferAttribute(C_,4,true)); g.setIndex(new THREE.BufferAttribute(I_,1)); g.computeBoundingSphere(); out[k] = g; }
    return out; }
  const mk3 = (k, g) => { const m = new THREE.Mesh(g, M_[k]); m.castShadow = k!=='glow' && k!=='lamp'; m.receiveShadow = m.castShadow; m.userData.cls = k; return m; };
  const PARTS = ['body','thighL','thighR','shinL','shinR','upperL','upperR','foreL','foreR'], partOf = n => PARTS.find(p => n.name && n.name.endsWith('_'+p));
  function bakeTemplate(name, root){
    root.updateMatrixWorld(true); const soft = /^[cvi]_|cow/.test(name), I = new THREE.Matrix4();
    if(name.startsWith('c_')){ // keep the skeleton: one group per joint, one or two meshes each
      const conv = n => { const g = new THREE.Group(); g.name = n.name; g.position.copy(n.position); g.quaternion.copy(n.quaternion); g.scale.copy(n.scale); const own = []; if(n.isMesh) own.push({ geo:n.geometry, matrix:I, mat:n.material });
        for(const c of n.children){ if(c.isMesh && !partOf(c)){ c.updateMatrix(); own.push({ geo:c.geometry, matrix:c.matrix, mat:c.material }); } else g.add(conv(c)); } if(own.length){ const G2 = mergeByClass(own, true); for(const k in G2) g.add(mk3(k,G2[k])); } return g; }; return conv(root); }
    const list = []; root.traverse(o => { if(o.isMesh) list.push({ geo:o.geometry, matrix:o.matrixWorld.clone(), mat:o.material }); }); const g = new THREE.Group(), G2 = mergeByClass(list, soft); for(const k in G2) g.add(mk3(k,G2[k])); return g; }
  const inst = n => T[n] ? T[n].clone(true) : null;

  /* ---------------- scene */
  function build(){
    cv3 = document.createElement('canvas'); cv3.id = 'c3'; cv3.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:none'; document.body.insertBefore(cv3, document.getElementById('c')); const c2 = document.getElementById('c'); c2.style.position = 'fixed'; c2.style.inset = '0';
    renderer = new THREE.WebGLRenderer({ canvas:cv3, antialias:IS_TOUCH, powerPreference:'high-performance' }); renderer.setPixelRatio(Math.min(IS_TOUCH ? 1.25 : 1.75, devicePixelRatio||1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xc9b8a0, 24, 125); camera = new THREE.PerspectiveCamera(60, 1, .08, 420);
    hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6a5440, .5); scene.add(hemi); sun = new THREE.DirectionalLight(0xffe0b8, 2.4); sun.castShadow = true; const sm = IS_TOUCH ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); Object.assign(sun.shadow.camera, { left:-27, right:27, top:27, bottom:-27, near:1, far:130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
    for(let i=0;i<(IS_TOUCH?3:7);i++){ const l = new THREE.PointLight(0xffa850, 0, 11, 1.7); scene.add(l); lampLights.push(l); } lampList = STATICS.filter(s2 => s2.lamp || /^s_|b_tarp|b_garage|p_ganpati|b_dargah/.test(s2.s)).map(s2 => V3(s2.x+(s2.lamp?.85:s2.w/2), s2.y+(s2.lamp?.5:s2.d+.4), s2.lamp?2.3:1.3));
    pmrem = new THREE.PMREMGenerator(renderer); buildSky(); buildGround(); buildWater(); buildWires();
    // bake the whole standing city into ~20-tile blocks
    const bl = {}; for(const s2 of STATICS){ if(s2.sig || s2 === HOME) { placeStatic(s2); continue; } const t = T[s2.s]; if(!t) continue; const key = Math.floor(s2.x/20)+','+Math.floor(s2.y/20), m4 = new THREE.Matrix4().setPosition(V3(s2.x,s2.y)); const bx = new THREE.Box3(); t.children.forEach(m => { (bl[key] = bl[key]||[]).push({ geo:m.geometry, matrix:m4, cls:m.userData.cls }); if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bx.union(m.geometry.boundingBox); }); if(s2.w*s2.d >= 2.5 && !/hoarding|canopy|boat|busstop|handcart/.test(s2.s)) boxes.push(bx.translate(V3(s2.x,s2.y))); }
    for(const k in bl){ const G2 = mergeByClass(bl[k]); for(const c in G2){ const m = mk3(c,G2[c]); m.matrixAutoUpdate = false; scene.add(m); } }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(4,.22,10), new THREE.MeshStandardMaterial({ color:0xa39d93, roughness:.9 })); plat.position.copy(V3(51,15,.11)); plat.receiveShadow = true; scene.add(plat); const edge = new THREE.Mesh(new THREE.BoxGeometry(.12,.01,10), new THREE.MeshStandardMaterial({ color:0xe8c22a })); edge.position.copy(V3(51,13.12,.226)); scene.add(edge);
    suns3(); if(!IS_TOUCH) buildPost(); resize3(); }
  const SKY_FS = `varying vec3 vD; uniform vec3 uTop, uHor, uSunC, uSunD; uniform float uT, uNight, uCloud;${NOISE}
    void main(){ vec3 d = normalize(vD); float y = max(d.y,0.); vec3 c = mix(uHor,uTop,pow(smoothstep(0.,.75,y),.55)); float s = max(dot(d,uSunD),0.); c += uSunC*(pow(s,900.)*7.+pow(s,24.)*.3+pow(s,5.)*.1); vec2 q = d.xz/(y+.18); float cl = fbm(vec3(q*1.5+uT*.012,uT*.01)); cl = smoothstep(.62-uCloud*.32,.86-uCloud*.2,cl)*smoothstep(.02,.22,y); c = mix(c, mix(uHor*1.12+uSunC*.14, uTop*.4+uHor*.35, uCloud), cl*.8); float st = step(.9975,h3(floor(d*190.)))*uNight*(1.-cl)*smoothstep(.05,.3,y); c += st*.8; gl_FragColor = vec4(c,1.); }`;
  function buildSky(){ sky = new THREE.Mesh(new THREE.SphereGeometry(300,32,18), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false, uniforms:{ uTop:{value:new THREE.Color()}, uHor:{value:new THREE.Color()}, uSunC:{value:new THREE.Color()}, uSunD:{value:new THREE.Vector3(0,1,0)}, uT:uni.uT, uNight:{value:0}, uCloud:{value:0} }, vertexShader:'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }', fragmentShader:SKY_FS })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); }
  function buildWater(){ const add = (x0,y0,x1,y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(y1-y0, x1-x0), M_.water); m.rotation.x = -Math.PI/2; m.position.copy(V3((x0+x1)/2,(y0+y1)/2,.03)); m.receiveShadow = true; scene.add(m); sea.push(m); };
    add(14,-210,W+160,3); add(-160,-210,14,1); add(-160,92,W+160,310); floodP = new THREE.Mesh(new THREE.PlaneGeometry(150,150), M_.flood); floodP.rotation.x = -Math.PI/2; floodP.visible = false; scene.add(floodP); }
  function buildWires(){ const pts = []; for(const w of WIRES){ let p = null; for(let i=0;i<=7;i++){ const f = i/7, q = V3(w.a.x+(w.b.x-w.a.x)*f, w.a.y+(w.b.y-w.a.y)*f, w.a.z+(w.b.z-w.a.z)*f - Math.sin(Math.PI*f)*w.sag); if(p) pts.push(p,q); p = q; } } scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color:0x14100e, transparent:true, opacity:.75 }))); }
  let sunMeshes = []; function suns3(){ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff8e0'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(64,64,22,0,7); for(let k=0;k<9;k++){ const a = k*.698; g.moveTo(64+Math.cos(a)*33,64+Math.sin(a)*33); g.lineTo(64+Math.cos(a)*54,64+Math.sin(a)*54); } g.stroke(); const tx = new THREE.CanvasTexture(c); sunMeshes = CITY.SUNS.map(q => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3), new THREE.MeshBasicMaterial({ map:tx, transparent:true, depthWrite:false })); m.rotation.x = -Math.PI/2; m.position.copy(V3(q[0],q[1],.03)); scene.add(m); return m; }); }
  function buildPost(){ const rt = new THREE.WebGLRenderTarget(4,4,{ type:THREE.HalfFloatType, samples:4 }); composer = new THREE.EffectComposer(renderer, rt); composer.addPass(new THREE.RenderPass(scene,camera)); bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256,256), .35, .55, .95); composer.addPass(bloom);
    finalPass = new THREE.ShaderPass({ uniforms:{ tDiffuse:{value:null}, uExp:{value:1}, uT:uni.uT, uWarm:{value:0} }, vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:`uniform sampler2D tDiffuse; uniform float uExp,uT,uWarm; varying vec2 vUv; vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 c = vUv-.5; float r = dot(c,c); vec3 col = vec3(texture2D(tDiffuse,vUv-c*r*.006).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv+c*r*.006).b); col = aces(col*uExp); float l = dot(col,vec3(.299,.587,.114)); col = mix(vec3(l),col,1.02); col = mix(col, col*vec3(1.06,1.,.9)+vec3(.012,.004,.018)*(1.-l), .5+uWarm*.2); col *= 1.-r*.62; col = pow(col,vec3(1./2.2)); col += (fract(sin(dot(vUv+fract(uT),vec2(12.99,78.23)))*43758.5)-.5)*.022; gl_FragColor = vec4(col,1.); }` }); composer.addPass(finalPass); }

  function buildGround(){
    const O = OUTER, PX = IS_TOUCH ? 14 : 24, GW = W+2*O, GH = H+2*O, c = document.createElement('canvas'); c.width = GW*PX; c.height = GH*PX; const g = c.getContext('2d'), u = PX/16;
    const col = { t_road:'#39383c', t_zebra_x:'#39383c', t_zebra_y:'#39383c', t_foot:'#a89a80', t_prom:'#cdbf9f', t_sand:'#dcc08a', t_water:'#174a5c', t_plat:'#9a948a', t_plat_edge:'#9a948a', t_track:'#57483b', t_grass:'#62803a', t_dirt:'#80644a', t_court:'#94876f' };
    for(let y=-O;y<H+O;y++) for(let x=-O;x<W+O;x++){ const t = tileAny(x,y), px = (x+O)*PX, py = (y+O)*PX, h1 = ((x*73856093)^(y*19349663))>>>0; g.fillStyle = col[t]||'#999'; g.fillRect(px,py,PX,PX);
      if(t==='t_foot'||t==='t_prom'){ for(let k=0;k<4;k++) for(let j=0;j<4;j++){ g.fillStyle = `rgba(${(h1>>(k+j*4))&1?'255,240,210':'40,28,16'},${.05+((h1>>(k*3+j))&3)*.02})`; g.fillRect(px+k*PX/4,py+j*PX/4,PX/4-1,PX/4-1); } }
      if(t==='t_zebra_x'||t==='t_zebra_y'){ g.fillStyle = 'rgba(228,222,204,.86)'; for(let k=0;k<4;k++) t==='t_zebra_x' ? g.fillRect(px+u+k*4*u,py+u,2*u,PX-2*u) : g.fillRect(px+u,py+u+k*4*u,PX-2*u,2*u); }
      if(t==='t_road'){ if(h1%6===0){ g.fillStyle = 'rgba(10,9,8,.3)'; g.beginPath(); g.ellipse(px+PX/2,py+PX/2,PX*.28,PX*.2,h1%3,0,7); g.fill(); } if(h1%23===0){ g.fillStyle = 'rgba(92,88,84,.5)'; g.fillRect(px+2*u,py+3*u,PX*.7,PX*.5); } }
      if(t!=='t_road' && !/zebra|water/.test(t)){ g.fillStyle = 'rgba(214,206,186,.8)'; if(isRoad2(x,y-1)) g.fillRect(px,py,PX,2*u); if(isRoad2(x,y+1)) g.fillRect(px,py+PX-2*u,PX,2*u); if(isRoad2(x-1,y)) g.fillRect(px,py,2*u,PX); if(isRoad2(x+1,y)) g.fillRect(px+PX-2*u,py,2*u,PX); }
      if(t==='t_track'){ g.fillStyle = '#3a2c22'; for(let k=0;k<4;k++) g.fillRect(px+(k*4+1)*u,py+2*u,2*u,PX-4*u); g.fillStyle = '#c0c0c4'; g.fillRect(px,py+4*u,PX,1.4*u); g.fillRect(px,py+PX-5*u,PX,1.4*u); }
      if(/grass|dirt|sand|court/.test(t)) for(let k=0;k<5;k++){ g.fillStyle = `rgba(${k%2?'255,250,200':'20,14,6'},.07)`; g.fillRect(px+((h1>>>k)%PX),py+((h1>>>(k+5))%PX),3*u,2*u); } }
    g.fillStyle = 'rgba(232,226,206,.72)'; for(const h of HR) for(let x=-O;x<W+O;x++) if((x&1)===0 && tileAny(x,h)==='t_road') g.fillRect((x+O)*PX+2,(h+1+O)*PX-1,PX*.62,2*u); for(const v of VR) for(let y=7;y<90;y++) if((y&1)===0 && tileAny(v,y)==='t_road') g.fillRect((v+1+O)*PX-1,(y+O)*PX+2,2*u,PX*.62);
    g.fillStyle = 'rgba(242,196,24,.8)'; g.fillRect((43+O)*PX,(20+O)*PX,PX*2,PX); g.fillStyle = '#1d1d1d'; g.save(); g.translate((44+O)*PX,(20.5+O)*PX); g.scale(-1,1); g.rotate(-Math.PI/2); g.font = `900 ${PX*.5}px sans-serif`; g.textAlign = 'center'; g.fillText('TAXI',0,PX*.2); g.restore();
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; const geo = new THREE.BufferGeometry(), a = V3(-O,-O), b = V3(W+O,-O), cc = V3(W+O,H+O), d = V3(-O,H+O); geo.setAttribute('position', new THREE.Float32BufferAttribute([a.x,0,a.z,b.x,0,b.z,cc.x,0,cc.z,d.x,0,d.z],3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0,1,1,1,1,0,0,0],2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3)); geo.setIndex([0,2,1,0,3,2]);
    const m = new THREE.Mesh(geo, weather(new THREE.MeshStandardMaterial({ map:tex, roughness:.94, side:THREE.DoubleSide, envMapIntensity:.6 }),'ground')); m.receiveShadow = true; scene.add(m); }
  const isRoad2 = (x,y) => /road|zebra/.test(tileAny(x,y));
  function placeStatic(s2){ const g = inst(s2.sig ? 'p_signal_g' : s2.s); if(!g) return; g.position.copy(V3(s2.x,s2.y)); scene.add(g); s2.o3 = g; s2.o3name = s2.s; if(s2.sig){ s2.o3sig = { r:inst('p_signal_r'), a:inst('p_signal_a'), g }; for(const k of ['r','a']){ const o = s2.o3sig[k]; o.position.copy(g.position); o.visible = false; scene.add(o); } } }

  /* ---------------- people and vehicles */
  function charObj(e, sp){ let o = objs.get(e); if(o && o.userData.sp === sp) return o; if(o) scene.remove(o); o = inst(`c_${sp}_2_idle`) || new THREE.Group(); o.userData = { sp, parts:{} }; o.traverse(n => { const p = partOf(n); if(p) o.userData.parts[p] = n; }); if(o.userData.parts.body) o.userData.baseY = o.userData.parts.body.position.y; scene.add(o); objs.set(e,o); return o; }
  const R_ = Math.PI/180;
  function poseChar(o, e, mode){
    const P_ = o.userData.parts; if(!P_.body) return; const walk = !!e.moving, run = !!e.sprinting || !!e.dive, ph = (e.anim||0)*1.05, A = run ? 1.55 : 1;
    if(mode === 'sit'){ for(const [sd,sg] of [['L',1],['R',-1]]){ P_['thigh'+sd].rotation.set(sg*8*R_,0,78*R_); P_['shin'+sd].rotation.set(0,0,-70*R_); P_['upper'+sd].rotation.set(sg*8*R_,0,42*R_); P_['fore'+sd].rotation.set(0,0,28*R_); } P_.body.position.y = o.userData.baseY; P_.body.rotation.set(0,0,-6*R_); return; }
    const leg = (sd, phi) => { P_['thigh'+sd].rotation.set(0,0,walk ? 26*A*Math.sin(phi)*R_ : (sd==='L'?-2:2)*R_); P_['shin'+sd].rotation.set(0,0,-(walk ? 5+34*A*Math.max(0,Math.cos(phi)) : 3)*R_); }; leg('L',ph); leg('R',ph+Math.PI);
    const br = Math.sin(performance.now()/620+(o.id%7)); P_.body.position.y = o.userData.baseY + (walk ? .016*A*Math.cos(2*ph) : .004*br); P_.body.rotation.set(0, walk ? 5*Math.sin(ph)*R_ : 0, (walk ? -4*A*(run?2:1) : 0)*R_);
    for(const [sd,sg] of [['L',1],['R',-1]]){ const up = P_['upper'+sd], fo = P_['fore'+sd]; if(mode==='carry'){ up.rotation.set((sd==='L'?-12:12)*R_,0,158*R_); fo.rotation.set(0,0,30*R_); continue; } if(mode==='piggy'){ up.rotation.set(sg*10*R_,0,-28*R_); fo.rotation.set(0,0,70*R_); continue; } if(mode==='hail' && sd==='R'){ up.rotation.set(20*R_,0,(150+Math.sin(performance.now()/160)*12)*R_); fo.rotation.set(0,0,10*R_); continue; } const a = walk ? sg*24*A*Math.sin(ph) : 0; up.rotation.set(sg*-6*R_,0,-a*R_); fo.rotation.set(0,0,(14+(run?48:0)+(walk ? 12*Math.max(0,-a/24) : 0))*R_); } }
  function syncChar(e, sp, visible=true){
    const o = charObj(e, sp); o.userData.seen = true; const d2 = (e.x-CAM.fx)**2+(e.y-CAM.fy)**2; o.visible = visible && d2 < 5200; if(!o.visible) return; o.position.copy(V3(e.x,e.y,groundH(e.x,e.y))); const tgt = Math.atan2(e.fx===undefined?0:e.fx, e.fy===undefined?1:e.fy); let d = tgt-o.rotation.y; d = Math.atan2(Math.sin(d),Math.cos(d)); o.rotation.y += d*.3; if(d2 > 2400 && (o.id+fps.n)%3) return;
    const kab = e.carry && e.carry.kind==='kabir', carry = e.carry && !kab && (sp==='arjun'||sp==='kabir') && e.carry.kind!=='balloons'; poseChar(o, e, carry ? 'carry' : kab ? 'piggy' : e.hail ? 'hail' : null);
    const ik = e.carry && !kab ? (e.carry.kind==='bag' ? (e.carry.heavy?'i_trunk':'i_bag') : CARRY_SPR[e.carry.kind]) : null; if(o.userData.itemK !== ik){ if(o.userData.item) o.remove(o.userData.item); o.userData.item = null; o.userData.itemK = ik; if(ik){ const it = inst(ik); if(it){ it.position.set(0,(e.h||1.3)+.1,0); o.add(it); o.userData.item = it; } } }
    if(kab){ const k = charObj(bros[1],'kabir'); k.userData.seen = true; k.visible = visible; const a = o.rotation.y; k.position.copy(o.position).add(new THREE.Vector3(-Math.cos(a)*.2,.36,Math.sin(a)*.2)); k.rotation.y = a; poseChar(k,{},'sit'); } }
  function syncProp(key, name, x, y, rotY, h=0){ let o = objs.get(key); if(!o || o.userData.n !== name){ if(o) scene.remove(o); o = inst(name) || new THREE.Group(); o.userData = { n:name }; scene.add(o); objs.set(key,o); } o.position.copy(V3(x,y,h)); o.rotation.set(0,rotY,0); o.visible = (x-CAM.fx)**2+(y-CAM.fy)**2 < 12000; o.userData.seen = true; return o; }
  const vRot = (dx,dy) => Math.atan2(-dy, dx);
  function syncRide(r){ const o = syncProp(r, `v_${r.kind}_px`, r.x, r.y, vRot(Math.cos(r.ang),Math.sin(r.ang)), groundH(r.x,r.y)); const v = CITY.speed(r); o.rotation.order = 'YXZ'; o.rotation.z = (r.kind==='scooter' ? 1 : -.32)*-r.steer*Math.min(1,v/6)*.42*-1; o.position.y += v > .4 ? Math.sin(performance.now()/34)*.006 : 0;
    if(r.kind !== 'scooter' && r.kind !== 'auto') return; const seat = (e, sp, off, h) => { const k = charObj(e,sp); k.userData.seen = true; k.visible = o.visible && !(CAM.mode==='first' && e===focus()); k.position.copy(o.position).add(V3(Math.cos(r.ang)*off,Math.sin(r.ang)*off,h)); k.rotation.set(0,Math.atan2(Math.cos(r.ang),Math.sin(r.ang)),0); poseChar(k,{},'sit'); };
    const sc = r.kind==='scooter'; if(r.driver) seat(r.driver, r.driver.sp, sc?-.12:.05, sc?.02:-.12); else if(r.rival) seat(r, 'pakya', sc?-.12:.05, sc?.02:-.12); if(r.pass[0]) seat(r.pass[0], r.pass[0].sp, sc?-.44:-.3, sc?.07:.02); }

  /* ---------------- markers, cones, bottles, swirls */
  const mk = {}; let coneMeshes = [], bottleMesh = null, swirls = [];
  function marker(key, p, color){ let m = mk[key]; if(!m){ if(!p) return; const g = new THREE.Group(), cc = new THREE.Color(color), d = new THREE.Mesh(new THREE.OctahedronGeometry(.2), new THREE.MeshBasicMaterial({ color:cc.clone().multiplyScalar(1.7) })); d.scale.y = 1.6; g.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(.62,.035,8,40), new THREE.MeshBasicMaterial({ color:cc.clone().multiplyScalar(1.5) })); r.rotation.x = Math.PI/2; r.position.y = .05; g.add(r); const b = new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,5,24,1,true), new THREE.MeshBasicMaterial({ color:cc, transparent:true, opacity:.13, side:THREE.DoubleSide, depthWrite:false })); b.position.y = 2.5; g.add(b); g.userData = { d, r }; scene.add(g); m = mk[key] = g; } m.visible = !!p; if(p){ const t = performance.now(); m.position.copy(V3(p.x,p.y,groundH(p.x,p.y))); m.userData.d.rotation.y = t/600; m.userData.d.position.y = 2.45+Math.sin(t/300)*.12; m.userData.r.scale.setScalar(1+Math.sin(t/200)*.09); } }
  function cones(list){ while(coneMeshes.length < list.length){ const m = new THREE.Mesh(new THREE.CircleGeometry(1,24,-.68,1.36), new THREE.MeshBasicMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide })); m.rotation.x = -Math.PI/2; m.rotation.order = 'YXZ'; scene.add(m); coneMeshes.push(m); } coneMeshes.forEach((m,i) => { const c = list[i]; m.visible = !!c; if(!c) return; m.position.copy(V3(c.e.x,c.e.y,.06+groundH(c.e.x,c.e.y))); m.scale.set(c.r,c.r,1); m.rotation.y = Math.atan2(c.e.fx,c.e.fy); m.material.color.set(c.col); m.material.opacity = c.op; }); }
  function bottles(){ if(!bottleMesh){ bottleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04,.05,.22,8), new THREE.MeshStandardMaterial({ color:0x8fd0f0, roughness:.15 }), 40); bottleMesh.frustumCulled = false; scene.add(bottleMesh); } const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.37,0,.6)), one = new THREE.Vector3(1,1,1); G.bottles.slice(0,40).forEach((b,i) => bottleMesh.setMatrixAt(i, m4.compose(V3(b.x,b.y,.05),q,one))); bottleMesh.count = Math.min(40,G.bottles.length); bottleMesh.instanceMatrix.needsUpdate = true; }
  function swirl(list, h){ while(swirls.length < list.length && swirls.length < 24){ const m = new THREE.Mesh(new THREE.RingGeometry(.18,.62,28,1,0,4.6), new THREE.MeshBasicMaterial({ color:0xf4ffff, transparent:true, opacity:.7, side:THREE.DoubleSide, depthWrite:false })); m.rotation.x = -Math.PI/2; scene.add(m); swirls.push(m); } swirls.forEach((m,i) => { const q = list[i]; m.visible = !!q; if(q){ m.position.copy(V3(q.x,q.y,h+.03)); m.rotation.z = performance.now()/130; } }); }
  // cheap camera-facing dust / smoke / steam / sparks
  let ptsM = null; const PC = { dust:[.62,.5,.36], steam:[.95,.95,.92], smoke:[.3,.3,.32], spark:[2.4,1.7,.5], splash:[.8,.9,1] };
  function particles(){ const N = 500; if(!ptsM){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3),3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(N*4),4)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N),1)); ptsM = new THREE.Points(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, vertexShader:'attribute vec4 aC; attribute float aS; varying vec4 vC; void main(){ vC = aC; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aS*620./max(.5,-mv.z); gl_Position = projectionMatrix*mv; }', fragmentShader:'varying vec4 vC; void main(){ float d = length(gl_PointCoord-.5); if(d > .5) discard; gl_FragColor = vec4(vC.rgb, vC.a*smoothstep(.5,.1,d)); }' })); ptsM.frustumCulled = false; scene.add(ptsM); }
    const g = ptsM.geometry, n = Math.min(N,PARTS.length); for(let i=0;i<n;i++){ const p = PARTS[PARTS.length-1-i], k = p.t/p.life, c = PC[p.type] || PC.dust; g.attributes.position.setXYZ(i,p.y,p.z+.04+groundH(p.x,p.y),-p.x); g.attributes.aC.setXYZW(i,c[0],c[1],c[2],(p.type==='spark'?1:p.type==='steam'?.22:.34)*(1-k)); g.attributes.aS.setX(i,p.type==='spark'?.05:p.s*.045*(1+k*2)); } g.setDrawRange(0,n); for(const a in g.attributes) g.attributes[a].needsUpdate = true; }

  /* ---------------- light by the hour */
  const KEY = [ [0,0x070b1c,0x1a2342,0x33467e,.0],[5.2,0x0b1230,0x3a3452,0x33467e,.05],[6.3,0x3c5a92,0xf0a070,0xff9a58,1.1],[7.6,0x3f7fc4,0xf2d8b4,0xffd9a8,2.5],[12,0x2f78cc,0xbfd8ea,0xfff4e2,2.65],[16.4,0x3a7cc0,0xe8d6b4,0xffe2b0,2.8],[17.9,0x43609c,0xf7b480,0xffa968,2.2],[19,0x2c2c5c,0xd8607a,0xff6a4a,.6],[20,0x0a1230,0x252a4c,0x33467e,.0],[24,0x070b1c,0x1a2342,0x33467e,.0] ];
  let kc = null, tmpC = null;
  function light(tgt){
    if(!kc){ kc = [0,1,2].map(() => new THREE.Color()); tmpC = new THREE.Color(); }
    const h = hour(); let i = 0; while(i < KEY.length-2 && KEY[i+1][0] <= h) i++; const a = KEY[i], b = KEY[i+1], f = clamp((h-a[0])/(b[0]-a[0]),0,1); for(let k=0;k<3;k++) kc[k].setHex(a[k+1]).convertSRGBToLinear().lerp(tmpC.setHex(b[k+1]).convertSRGBToLinear(),f); const I = a[4]+(b[4]-a[4])*f, night = clamp(h > 12 ? (h-18.4)/1.4 : (6.5-h)/1,0,1), wet = G.rain ? 1 : 0; uni.uWet.value += (wet-uni.uWet.value)*.03;
    if(wet){ const grey = tmpC.setRGB(.2,.24,.28).multiplyScalar(1-night*.8); kc[0].lerp(grey,.75); kc[1].lerp(grey,.7); } const az = (h-6)/13*Math.PI, dir = night > .6 ? new THREE.Vector3(.35,.8,.45).normalize() : new THREE.Vector3(Math.sin(az)*.35-.25, Math.max(.16,Math.sin(az)), Math.cos(az)*-.95).normalize();
    sun.position.copy(tgt).addScaledVector(dir,60); sun.target.position.copy(tgt); sun.color.copy(night > .6 ? tmpC.setRGB(.45,.6,1) : kc[2]); sun.intensity = Math.max(I*(wet?.35:1), night*.3); hemi.color.copy(kc[0]).lerp(kc[1],.4); hemi.groundColor.setRGB(.24,.18,.12).multiplyScalar(1-night*.7); hemi.intensity = .5+night*.28;
    const U = sky.material.uniforms; U.uTop.value.copy(kc[0]); U.uHor.value.copy(kc[1]); U.uSunC.value.copy(kc[2]).multiplyScalar(wet ? .1 : Math.min(1,I)); U.uSunD.value.copy(dir); U.uNight.value = night; U.uCloud.value = wet ? 1 : .25; sky.position.copy(camera.position); scene.fog.color.copy(kc[1]); const fk = IS_TOUCH ? .5 : fps.q >= 3 ? .5 : fps.q >= 1 ? .75 : 1; scene.fog.near = (wet ? 10 : 22)*fk; scene.fog.far = (wet ? 70 : 128)*fk; camera.far = scene.fog.far+12;
    M_.glow.color.setScalar(.5+night*2.1); const ek = Math.round(h*2)+(wet?100:0); if(ek !== envKey){ envKey = ek; const es = new THREE.Scene(), s2 = sky.clone(); s2.position.set(0,0,0); es.add(s2); const rt = pmrem.fromScene(es,.02,.1,1000); if(envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; }
    if(night > .05){ const near = lampList.map(v => [v,v.distanceToSquared(tgt)]).sort((p,q) => p[1]-q[1]); lampLights.forEach((l,j) => { l.position.copy(near[j][0]); l.intensity = night*1.35; }); } else lampLights.forEach(l => l.intensity = 0); if(bloom){ bloom.strength = .14+night*.3; finalPass.uniforms.uExp.value = .92+night*.12; finalPass.uniforms.uWarm.value = clamp(1-Math.abs(h-17.9)/1.6,0,1); } }

  /* ---------------- camera */
  const focus = () => bros[G.mode==='solo' ? G.active : 0]; let roll = 0;
  function placeCamera(){
    const b = focus(), r = b.ride, eye = (b.h||1.25)*.92, gh = groundH(b.x,b.y); CAM.fx = b.x; CAM.fy = b.y;
    if(r && performance.now()-(CAM.touched||0) > 1300){ const want = Math.atan2(-Math.cos(r.ang),Math.sin(r.ang)); let d = want-CAM.yaw; d = Math.atan2(Math.sin(d),Math.cos(d)); CAM.yaw += d*.075; if(CAM.mode==='third') CAM.pitch += (.27-CAM.pitch)*.05; else CAM.fpPitch += (-.06-CAM.fpPitch)*.06; }
    const F = new THREE.Vector3(Math.cos(CAM.yaw),0,Math.sin(CAM.yaw)), v = r ? CITY.speed(r) : 0, sh = (G.shake||0)*.006; let fov;
    if(CAM.mode === 'first'){ camera.position.lerp(V3(b.x,b.y,gh+(r ? (r.kind==='scooter'?1.22:1.02) : eye)), camSnap ? 1 : .65); camera.lookAt(camera.position.clone().add(new THREE.Vector3(F.x*Math.cos(CAM.fpPitch),Math.sin(CAM.fpPitch),F.z*Math.cos(CAM.fpPitch)))); fov = 72+v*1.3; }
    else { const tgt = V3(b.x,b.y,gh+(r ? .95 : eye+.12)); if(!r) tgt.add(new THREE.Vector3(-F.z*.32,0,F.x*.32)); const back = new THREE.Vector3(-F.x*Math.cos(CAM.pitch),Math.sin(CAM.pitch),-F.z*Math.cos(CAM.pitch)).normalize(); let dist3 = CAM.dist*(r ? 1.05+v*.035 : .82); const ray = new THREE.Ray(tgt,back), hit = new THREE.Vector3(); for(const bx of boxes){ if(bx.containsPoint(tgt)) continue; if(ray.intersectBox(bx,hit)){ const d = hit.distanceTo(tgt)-.3; if(d < dist3) dist3 = Math.max(.9,d); } }
      CAM.curDist = CAM.curDist===undefined || camSnap ? dist3 : CAM.curDist+(dist3-CAM.curDist)*(dist3 < CAM.curDist ? .5 : .07); camera.position.lerp(tgt.clone().addScaledVector(back,CAM.curDist), camSnap ? 1 : .4); if(camera.position.y < .25) camera.position.y = .25; camera.lookAt(tgt); fov = 58+v*1.7; }
    camSnap = false; roll += ((r ? -r.steer*Math.min(1,v/7)*.035 : 0)-roll)*.1; camera.rotateZ(roll); if(sh){ camera.position.x += (Math.random()-.5)*sh; camera.position.y += (Math.random()-.5)*sh; } camera.fov += (fov-camera.fov)*.1; camera.updateProjectionMatrix(); return V3(b.x,b.y); }

  /* ---------------- frame */
  let lastT = 0;
  function draw(t){
    cv3.style.display = 'block'; resize3(); uni.uT.value = t; fps.n++; const ms = (t-lastT)*1000; lastT = t; if(ms < 400 && !document.hidden){ fps.acc += ms; if(fps.n % 100 === 0){ const avg = fps.acc/100; fps.acc = 0; if(avg > 27 && fps.q < 4 && !window.NO_AUTOQ){ fps.q++; if(fps.q===1) renderer.setPixelRatio(Math.min(renderer.getPixelRatio(),1)); if(fps.q===2 && bloom) bloom.enabled = false; if(fps.q===3){ renderer.setPixelRatio(.75); } if(fps.q===4){ renderer.shadowMap.enabled = false; scene.traverse(o => { if(o.material) o.material.needsUpdate = true; }); } CAM.w = 0; } } }
    objs.forEach(o => { o.userData.seen = false; }); const tgt = placeCamera(); light(tgt);
    for(const s2 of STATICS){ if(s2.o3sig){ const st = sigState(s2.sig); for(const k of ['r','a','g']) s2.o3sig[k].visible = st===k; } } if(HOME.o3name !== HOME.s){ scene.remove(HOME.o3); placeStatic(HOME); }
    const self = CAM.mode==='first' ? focus() : null, M = G.mission; bros.forEach(b => { if(!b.off && !b.ride) syncChar(b,b.sp,b!==self); }); G.peds.forEach(p => syncChar(p,p.sp)); if(!G.aai) G.cops.forEach(c => syncChar(c,'havaldar')); if(!G.aai) syncChar(pakya,'pakya');
    for(const n of NPCS){ if(n.vehicle) syncProp(n,'v_taxi_px',n.x,n.y,vRot(-1,0)); else syncChar(n,n.sp); } for(const m of MISSIONS) if(missionAvailable(m) && m.giver && m.giver.sp!=='kabir') syncChar(m.giver,m.giver.sp);
    for(const c of G.cars){ const p = carXY(c); syncProp(c,`${c.k.s}_px`,p.x,p.y,c.L.ax==='x' ? vRot(c.L.d,0) : vRot(0,c.L.d)); const q = objs.get(c); if(q && (p.y-camera.position.x)**2+(-p.x-camera.position.z)**2 < (c.len*.5+1.1)**2) q.visible = false; } for(const r of [...G.rides,...G.jeeps,...(G.race?G.race.riv:[])]) syncRide(r); for(const c of G.cows||[]) syncProp(c,'p_cow',c.x,c.y,vRot(Math.cos(c.ang),Math.sin(c.ang)));
    if(G.train) for(let i=0;i<2;i++) syncProp('train'+i,'v_train_px',G.train.x+i*4.1+2,G.train.track,0); for(const g of G.bags) if(!g.holder) syncProp(g,g.heavy?'i_trunk':'i_bag',g.x,g.y,0,groundH(g.x,g.y));
    if(fps.n%2===0) PIGEONS.forEach((g,i) => { if(!mk.pg){ mk.pg = new THREE.InstancedMesh(new THREE.SphereGeometry(.075,8,6).scale(1.5,1,1), new THREE.MeshStandardMaterial({ color:0x6d7280, roughness:.8 }), PIGEONS.length); mk.pg.frustumCulled = false; mk.pg.userData = {}; scene.add(mk.pg); } mk.pg.setMatrixAt(i,new THREE.Matrix4().makeRotationY(i*2.1).scale(new THREE.Vector3(1,g.st==='fly'?1+Math.sin(g.f)*.7:1,1)).setPosition(V3(g.x,g.y,g.z+.09))); if(i===PIGEONS.length-1) mk.pg.instanceMatrix.needsUpdate = true; });
    objs.forEach((o,k) => { if(!o.userData.seen){ o.visible = false; o.userData.idle = (o.userData.idle||0)+1; if(o.userData.idle > 240 && !bros.includes(k)){ scene.remove(o); objs.delete(k); } } else o.userData.idle = 0; });
    bottles(); particles(); sunMeshes.forEach((m,i) => { m.visible = !!G.flags.suns; m.material.opacity = G.suns[i] ? .25 : .95; });
    marker('giver', G.aai ? null : (MISSIONS.find(m => missionAvailable(m))||{}).giver, 0xffc83a); const cur = CITY.currentTarget(); marker('target', cur, 0x4ade80); const hl = G.peds.filter(p => p.hail); for(let i=0;i<5;i++) marker('hail'+i, hl[i], 0x9ff07a);
    const cl = G.aai ? [] : G.cops.filter(c => (c.x-CAM.fx)**2+(c.y-CAM.fy)**2 < 900).map(c => ({ e:c, r:isNight()?4.5:6.5, col:G.heat>0?0xff3c30:0x88aaff, op:G.heat>0?.3:.15 })); if(M && M.guard) cl.push({ e:M.guard, r:5.2, col:M.distract>0?0xffdc78:0xff3c30, op:.3 }); if(M && M.watch) M.watch.forEach(w => cl.push({ e:w, r:w.range||2.7, col:w.alert>.2?0xff3c30:0xffb050, op:.38 })); if(M && M.w && M.w.lookDir) cl.push({ e:{ x:M.w.x, y:M.w.y, fx:M.w.lookDir[0], fy:M.w.lookDir[1] }, r:4.5, col:0xff78c8, op:.3 }); cones(cl);
    const fh = .34*G.flood; floodP.visible = G.flood > .02; floodP.position.set(tgt.x,fh,tgt.z); swirl(M && M.holes ? M.holes.filter(q => q.show) : [], fh); if(G.jeeps[0] && G.jeeps[0].siren && lampLights.length){ const l = lampLights[lampLights.length-1]; l.position.copy(V3(G.jeeps[0].x,G.jeeps[0].y,1.4)); l.color.setHex(Math.sin(t*12)>0?0xff2010:0x2050ff); l.intensity = 3; } else lampLights[lampLights.length-1].color.setHex(0xffa850);
    renderer.info.autoReset = false; renderer.info.reset(); if(composer) composer.render(); else { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputEncoding = THREE.sRGBEncoding; renderer.render(scene,camera); } return () => true; }
  function resize3(){ const w = innerWidth, h = innerHeight; if(CAM.w === w && CAM.hh === h) return; CAM.w = w; CAM.hh = h; renderer.setSize(w,h,false); if(composer){ composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w,h); } camera.aspect = w/h; camera.updateProjectionMatrix(); }
  function project(x,y,z){ const v = V3(x,y,z+groundH(x,y)).project(camera); return [(v.x*.5+.5)*RVW, (-v.y*.5+.5)*RVH, v.z > 1 || v.z < -1]; }
  function worldUI(t){
    setScreen(); const b = focus(), lab = (e,text,col,z,far=18,size=12) => { const d = Math.hypot(e.x-b.x,e.y-b.y); if(d > far) return; const [sx,sy,bh] = project(e.x,e.y,z); if(bh || sx < -50 || sx > RVW+50) return; cx.globalAlpha = clamp((far-d)/4,0,1); txt(text,sx,sy,size,col,'center',800,FU,'rgba(0,0,0,.7)'); cx.globalAlpha = 1; };
    bros.forEach(q => { if(q.off || q===b || q.ride) return; lab(q,q.name,q.col,(q.h||1.25)+.24); }); for(const c of G.cops) if(c.chase) lab(c,'!','#ff4a3a',1.75,30,26); for(const n of NPCS) if(n.name) lab(n,n.name,'#ffe8b0',1.7,20,n.name==='?'?26:12); for(const m of MISSIONS) if(missionAvailable(m) && m.giver) lab(m.giver,m.title.split(' (')[0],'#ffc83a',2.95,40,14); for(const p of G.peds) if(p.hail) lab(p,'₹ '+p.hail.dest[0],'#a6f28a',2.95,30,13);
    for(const f of G.floats){ const [sx,sy,bh] = project(f.x,f.y,f.z+.2); if(bh) continue; cx.globalAlpha = clamp(f.t,0,1); txt(f.text,sx,sy,16,f.col,'center',800,FU,'rgba(0,0,0,.75)'); cx.globalAlpha = 1; }
    if(b.prompts && b.prompts[0] && !G.card && !G.menu){ const p0 = b.prompts[0], l = p0.label.replace(/^\[\w\] /,''), key = IS_TOUCH ? '●' : p0.label[1]==='F' ? 'F' : 'E'; cx.font = `700 14px ${FU}`; const w = cx.measureText(l).width+52, x0 = RVW/2-w/2, y0 = RVH*.7; cx.fillStyle = p0.mission ? 'rgba(120,70,0,.92)' : 'rgba(14,10,8,.82)'; rr(x0,y0,w,30,15); cx.fill(); cx.fillStyle = '#f6ead2'; rr(x0+7,y0+6,20,18,5); cx.fill(); txt(key,x0+17,y0+19.5,12,'#1a120c','center',900); txt(l,x0+36,y0+20,14,'#fff3da','left',700); }
    if(b.polish){ const p = (Math.sin(b.polish.t*4.4)+1)/2, w = 160, x0 = RVW/2-w/2, y0 = RVH*.62; cx.fillStyle = 'rgba(0,0,0,.75)'; rr(x0-4,y0-4,w+8,18,9); cx.fill(); cx.fillStyle = '#d4a017'; cx.fillRect(x0+w*.38,y0,w*.24,10); cx.fillStyle = '#fff'; cx.fillRect(x0+w*p-2,y0-4,4,18); }
    if(G.cricket){ const C = G.cricket, p = clamp(C.t/1.25,0,1), w = 200, x0 = RVW/2-w/2, y0 = RVH*.62; cx.fillStyle = 'rgba(0,0,0,.75)'; rr(x0-4,y0-4,w+8,20,10); cx.fill(); cx.fillStyle = '#3ddc6a'; cx.fillRect(x0+w*.6,y0,w*.35,12); cx.fillStyle = '#d4a017'; cx.fillRect(x0+w*.72,y0,w*.14,12); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x0+w*p,y0+6,7,0,7); cx.fill(); txt(`Ball ${C.ball+1}/${C.balls}  ·  ${C.runs} runs (need 12)`,RVW/2,y0-12,14,'#fff','center',700,FU,'rgba(0,0,0,.7)'); }
    if(CAM.mode==='first'){ cx.fillStyle = 'rgba(255,243,218,.85)'; cx.beginPath(); cx.arc(RVW/2,RVH/2,2.5,0,7); cx.fill(); } if(!CAM.locked && !IS_TOUCH && !G.card && !G.menu) txt('Click to look around  ·  V camera  ·  M map',RVW/2,RVH-84,13,`rgba(255,243,218,${.55+.25*Math.sin(t*3)})`,'center',700,FU,'rgba(0,0,0,.6)'); }
  return { boot, get ready(){ return ready; }, active(){ return ready && CAM.mode!=='iso' && G.scene!=='title'; }, draw, worldUI, project, hide(){ if(cv3) cv3.style.display = 'none'; }, info(){ return { calls:renderer.info.render.calls, tris:renderer.info.render.triangles, q:fps.q }; },
    projectHUD(p){ const [x,y,bh] = project(p.x,p.y,1); return bh ? [RVW/2/uiS,(RVH+999)/uiS] : [x/uiS,y/uiS]; },
    moveDir(dx,dy){ const fx = Math.cos(CAM.yaw), fz = Math.sin(CAM.yaw), mx = fx*-dy-fz*dx, mz = fz*-dy+fx*dx; return { x:-mz, y:mx }; } };
})();
window.R3 = R3;

/* ---------------- camera switching */
const CAM_NAMES = { iso:'Isometric', third:'Third person', first:'First person' };
function setCamera(mode, silent){
  CAM.mode = mode; S.cam = mode; saveSettings(); camSnap = true;
  if(mode !== 'iso'){ R3.boot(); const b = bros[G.mode==='solo' ? G.active : 0];
    if(Math.abs(b.fx)+Math.abs(b.fy) > .1){ const v = { x:b.fy, z:-b.fx }; CAM.yaw = Math.atan2(v.z, v.x); } }
  else { R3.hide(); if(document.pointerLockElement) document.exitPointerLock(); }
  if(!silent) banner('start', CAM_NAMES[mode], 'CAMERA');
}
function cycleCamera(){ setCamera({ iso:'third', third:'first', first:'iso' }[CAM.mode]); }

/* ---------------- mouse: look, click-to-act, click-to-move, menus */
(() => {
  const c2 = document.getElementById('c');
  const inPlay = () => G.scene === 'play' && !G.card && !G.menu;
  document.addEventListener('pointerlockchange', () => { CAM.locked = !!document.pointerLockElement; });
  addEventListener('mousemove', e => {
    if(CAM.locked && CAM.mode !== 'iso'){ const k = .0024 * CAM.sens; CAM.touched = performance.now();
      CAM.yaw += e.movementX * k;
      if(CAM.mode === 'first') CAM.fpPitch = clamp(CAM.fpPitch - e.movementY*k, -1.25, 1.25);
      else CAM.pitch = clamp(CAM.pitch + e.movementY*k, .06, 1.25);
      return; }
    if(G.card && G.card.choices){ const r = (G.choiceRects||[]).find(r2 => e.clientX>=r2.x && e.clientX<=r2.x+r2.w && e.clientY>=r2.y && e.clientY<=r2.y+r2.h); if(r && !G.card.roll) G.card.sel = r.i; c2.style.cursor = r ? 'pointer' : 'default'; return; }
    // hover menus
    if((G.menu || G.scene==='title') && G.menuRects){ const r = G.menuRects.find(r2 => e.clientX >= r2.x && e.clientX <= r2.x+r2.w && e.clientY >= r2.y && e.clientY <= r2.y+r2.h); if(r && G.menu && G.menu.sel !== r.i){ G.menu.sel = r.i; } c2.style.cursor = r ? 'pointer' : 'default'; return; }
    c2.style.cursor = inPlay() && CAM.mode==='iso' && clickTarget(e.clientX, e.clientY).act ? 'pointer' : 'default';
  });
  c2.addEventListener('pointerdown', e => {
    if(e.pointerType !== 'mouse') return; AUD.init();
    const x = e.clientX, y = e.clientY;
    if(G.menu && G.menu.id === 'map'){ CITY.mapClick(x, y); return; }
    if(G.menu || G.scene === 'title'){
      if(e.button !== 0) return; const r = (G.menuRects||[]).find(r2 => x >= r2.x && x <= r2.x+r2.w && y >= r2.y && y <= r2.y+r2.h); if(!r || !G.menu) return;
      const it = menuItems(G.menu.id)[r.i]; G.menu.sel = r.i; AUD.sfx('ui'); if(it && it[2] && !it[1]) it[2](x < r.x + r.w*.55 ? -1 : 1); else if(it && it[1]) it[1](); return; }
    if(G.scene === 'vote'){ const v = G.vote; if(!v.a) v.a = x < RVW/2 ? 'T' : 'E'; return; }
    if(G.card){ const q = G.card.choices && G.card.t*55 >= G.card.text.length && !G.card.roll && (G.choiceRects||[]).find(r2 => x>=r2.x && x<=r2.x+r2.w && y>=r2.y && y<=r2.y+r2.h); if(q) pressed['Digit'+(q.i+1)] = true; else if(!G.card.choices || G.card.roll || G.card.t*55 < G.card.text.length) pressed.Enter = true; return; }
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
  const cands = [...G.rides.filter(r => !r.driver), ...G.peds, ...NPCS, ...MISSIONS.filter(m => missionAvailable(m) && m.giver).map(m => m.giver), ...G.bags.filter(g => !g.holder)];
  let best = null, bd = 1.1;
  for(const e of cands){ for(const zz of [0, .6, 1.1]){ const [px,py] = iso(e.x, e.y, zz); const d = Math.hypot(px - wx, py - wy)/26; if(d < bd){ bd = d; best = e; } } }
  if(best) return { x:best.x, y:best.y, act:true };
  for(const A of ACTS) if(Math.hypot(A.at.x - x, A.at.y - y) < 1.4) return { x:A.at.x, y:A.at.y, act:true };
  const car = G.cars.find(c => c.stopped && sigState(c.L.ax)==='r' && (() => { const p = carXY(c); return Math.hypot(p.x-x, p.y-y) < c.len/2 + .5; })());
  if(car){ const p = carXY(car); return { x:p.x + (car.L.ax==='x' ? 0 : -.9), y:p.y + (car.L.ax==='x' ? .9 : 0), act:true }; }
  return { x, y, act:false };
}
