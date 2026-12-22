/* =====================================================================
   DO BHAI — procedural audio engine (WebAudio, no sample files)
   Score: tanpura drone + teentaal tabla + bansuri (Raag Yaman), chase dhol mode.
   Ambience: traffic bed, horns, sea, rain.  SFX: coins, whistle, train, hits, stings.
   ===================================================================== */
'use strict';
const AUD = (() => {
  let ctx = null, master, musicBus, sfxBus, ambBus, noiseBuf, started = false;
  const vol = { music: .55, sfx: .8 };
  const SA = 138.59; // C#3 — tonic
  const YAMAN = [0, 2, 4, 6, 7, 9, 11]; // Sa Re Ga Ma# Pa Dha Ni
  const st = { mode: 'menu', step: 0, next: 0, bpm: 76, melodyIdx: 9, rest: 0, drone: null, amb: {} };

  function init(){
    if(ctx) { if(ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = .9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = vol.sfx * .9; ambBus.connect(master);
    // shared noise buffer (brown-ish + white)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    // reverb (synthetic impulse) for music
    const rev = ctx.createConvolver(); const ir = ctx.createBuffer(2, ctx.sampleRate*2.2, ctx.sampleRate);
    for(let c=0;c<2;c++){ const ch = ir.getChannelData(c); for(let i=0;i<ch.length;i++) ch[i] = (Math.random()*2-1) * Math.pow(1 - i/ch.length, 2.6); }
    rev.buffer = ir; const revG = ctx.createGain(); revG.gain.value = .28; rev.connect(revG); revG.connect(musicBus);
    st.rev = rev;
    buildDrone(); buildAmbience();
    st.next = ctx.currentTime + .1; started = true;
    setInterval(schedule, 25);
  }
  const hz = semis => SA * Math.pow(2, semis/12);
  function env(g, t, a, peak, dcy, sus=0, rel=.1){ g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t+a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus||.0001), t+a+dcy); if(rel) g.gain.exponentialRampToValueAtTime(.0001, t+a+dcy+rel); }
  function noise(t, dur, type, freq, q, gain, bus, pan=0){
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, .003, gain, dur);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    s.connect(f); f.connect(g); g.connect(p); p.connect(bus || sfxBus); s.start(t, Math.random()); s.stop(t+dur+.2);
    return f;
  }
  function tone(t, freq, dur, type='sine', gain=.2, bus, a=.005, toFreq=null, pan=0){
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if(toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t+dur);
    const g = ctx.createGain(); env(g, t, a, gain, dur);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    o.connect(g); g.connect(p); p.connect(bus || sfxBus); o.start(t); o.stop(t+dur+.25); return o;
  }

  /* ---------------- drone (tanpura) */
  function buildDrone(){
    const out = ctx.createGain(); out.gain.value = 0; out.connect(musicBus); out.connect(st.rev);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 6; lp.connect(out);
    const lfo = ctx.createOscillator(); lfo.frequency.value = .13; const lg = ctx.createGain(); lg.gain.value = 500; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    [[-5,.05],[0,.06],[0,.05],[-12,.07],[7-12,.04]].forEach(([s,g],i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(s) * (1 + (i-2)*.0012);
      const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(lp); o.start(); });
    st.drone = out;
  }
  /* ---------------- tabla */
  function bayan(t, g=.5){ tone(t, 110, .35, 'sine', g, musicBus, .002, 62); }
  function dayan(t, g=.3, ring=true){ tone(t, hz(24), ring ? .28 : .07, 'triangle', g*.55, musicBus, .001); tone(t, hz(31), ring ? .12 : .05, 'sine', g*.3, musicBus, .001); noise(t, .025, 'bandpass', 3200, 2, g*.4, musicBus); }
  const TEENTAAL = ['dha','dhin','dhin','dha','dha','dhin','dhin','dha','dha','tin','tin','ta','ta','dhin','dhin','dha'];
  function bol(t, b, acc){ const g = acc ? 1 : .75;
    if(b==='dha'){ bayan(t,.45*g); dayan(t,.3*g); } else if(b==='dhin'){ bayan(t,.3*g); dayan(t,.22*g,true); } else if(b==='tin'){ dayan(t,.2*g,true); } else { dayan(t,.22*g,false); } }
  /* ---------------- dhol (chase) */
  function dhol(t, s){ if(s%4===0||s%8===3){ tone(t, 72, .22, 'sine', .6, musicBus, .002, 48); noise(t,.05,'lowpass',600,1,.25,musicBus); } else noise(t, .04, 'bandpass', 1800, 3, .22, musicBus, (s%2?.3:-.3)); }
  /* ---------------- bansuri */
  function flute(t, semis, dur, amp=.12){
    const f = hz(semis + 12);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f*.985, t); o.frequency.exponentialRampToValueAtTime(f, t+.08);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2; const vg = ctx.createGain(); vg.gain.value = f*.006; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t+dur+.3);
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f*2; const g2 = ctx.createGain(); g2.gain.value = .12;
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(amp, t+.09); g.gain.setTargetAtTime(amp*.6, t+.2, .4); g.gain.exponentialRampToValueAtTime(.0001, t+dur+.2);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(musicBus); g.connect(st.rev);
    o.start(t); o2.start(t); o.stop(t+dur+.3); o2.stop(t+dur+.3);
    noise(t, .12, 'bandpass', f*2, 1.5, amp*.35, musicBus);  // breath
  }
  function nextNote(){
    // random walk on Yaman scale (index into extended scale), phrase-aware
    const scale = []; for(let o=-1;o<=1;o++) YAMAN.forEach(s => scale.push(s + o*12));
    st.melodyIdx = Math.max(4, Math.min(scale.length-3, st.melodyIdx + [-2,-1,-1,1,1,2,0][Math.floor(Math.random()*7)]));
    return scale[st.melodyIdx];
  }
  function schedule(){
    if(!ctx) return;
    const m = st.mode; const bpm = m==='chase' ? 132 : m==='radio1' ? 124 : m==='radio2' ? 74 : m==='aai' ? 58 : m==='night' ? 64 : m==='menu' ? 70 : 78;
    const stepDur = 60 / bpm / 2;
    const droneTarget = m==='chase' ? .25 : m==='radio1' || m==='radio2' ? 0 : m==='silent' ? 0 : .75;
    st.drone.gain.setTargetAtTime(droneTarget * .5, ctx.currentTime, .8);
    while(st.next < ctx.currentTime + .15){
      const t = st.next, s = st.step % 32, beat = s % 16;
      if(m === 'chase'){ dhol(t, s); if(s%2===0) tone(t, hz([0,0,3,0,5,3,0,-2][(s/2)%8]), .12, 'sawtooth', .045, musicBus, .003); }
      else if(m==='radio1' || m==='radio2' || m==='aai') station(m, t, st.step, stepDur);
      else if(m !== 'silent'){
        const playTabla = m !== 'menu' || st.step > 64;
        if(playTabla && s % 2 === 0) bol(t, TEENTAAL[s/2], s === 0);
        if(m==='night' && s%2===1 && Math.random()<.15) dayan(t,.08,false);
        if(s % 4 === 0){
          if(st.rest > 0) st.rest--;
          else if(Math.random() < (m==='night' ? .35 : .55)){ const dur = stepDur * (Math.random()<.4 ? 6 : 3); flute(t, nextNote(), dur, m==='night'?.08:.11); if(Math.random()<.25) st.rest = 2; }
        }
      }
      st.next += stepDur; st.step++;
    }
  }

  /* ---------------- radio stations + Aai's theme */
  function kick(t,g=.5){ tone(t,120,.16,'sine',g,musicBus,.002,44); } function clap(t,g=.2){ noise(t,.09,'bandpass',1700,1.2,g,musicBus); } function hat(t,g=.07){ noise(t,.03,'highpass',7000,.7,g,musicBus); }
  function pluck(t,semi,g=.09,d=.35,type='sawtooth'){ const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(3200,t); lp.frequency.exponentialRampToValueAtTime(500,t+d); lp.connect(musicBus); lp.connect(st.rev); tone(t,hz(semi),d,type,g,lp,.004); }
  const HOOK = [0,3,5,7,5,3,5,null,7,10,12,10,7,5,3,null], LULL = [12,11,9,7,null,9,7,6,4,null,2,4,6,4,2,0];
  function station(m,t,s,d){ const b = s%16;
    if(m==='radio1'){ if(b%4===0) kick(t,.55); if(b%8===4) clap(t,.26); if(b%2===1) hat(t); if([3,6,11,14].includes(b)) dayan(t,.2,false); const n = HOOK[(st.step>>1)%16]; if(b%2===0 && n!==null) pluck(t,n+12,.075,.22); if(b%4===2) tone(t,hz([0,0,-4,-2][(st.step>>4)%4]-12),.18,'square',.07,musicBus); }
    else if(m==='radio2'){ if(b===0||b===10) kick(t,.4); if(b===4||b===12) clap(t,.12); if(b%2===0) hat(t,.03); const ch = [[0,4,7,11],[-3,0,4,7],[-5,-1,2,6],[-7,-3,0,4]][(st.step>>4)%4]; if(b===0||b===7) ch.forEach((n,i) => pluck(t+i*.02,n+12,.04,1.1,'triangle')); if(b===3 && Math.random()<.6) flute(t,YAMAN[Math.floor(Math.random()*7)]+12,d*5,.06); }
    else if(m==='aai'){ if(b%2===0){ const n = LULL[(st.step>>1)%16]; if(n!==null) flute(t,n,d*2.4,.1); } if(b===0) bayan(t,.16); } }
  function engine(v,thr,kind){ if(!ctx) return; if(!st.eng){ if(!kind) return; const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), am = ctx.createOscillator(), ag = ctx.createGain(); o.type='sawtooth'; o2.type='square'; lp.type='lowpass'; am.type='square'; ag.gain.value = 0; g.gain.value = 0; o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(sfxBus); am.connect(ag); ag.connect(g.gain); [o,o2,am].forEach(q => q.start()); st.eng = { o,o2,g,lp,am,ag }; }
    const E = st.eng, t = ctx.currentTime, on = !!kind, base = kind==='auto' ? 46 : kind==='scooter' ? 62 : 40, f = base*(1+v*2.1+thr*.18); E.o.frequency.setTargetAtTime(f,t,.06); E.o2.frequency.setTargetAtTime(f*.5,t,.06); E.lp.frequency.setTargetAtTime(260+v*900+thr*260,t,.08); E.am.frequency.setTargetAtTime(kind==='auto' ? 13+v*26 : 22+v*30,t,.08); const G_ = on ? .05+v*.05+thr*.02 : 0; E.g.gain.setTargetAtTime(G_,t,.08); E.ag.gain.setTargetAtTime(on ? G_*(kind==='auto'?.8:.3) : 0,t,.08); }
  function sirenLoop(on){ if(!ctx || (!on && !st.sir)) return; if(!st.sir){ const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type='triangle'; o.frequency.value = 760; l.frequency.value = .9; lg.gain.value = 260; l.connect(lg); lg.connect(o.frequency); g.gain.value = 0; o.connect(g); g.connect(sfxBus); o.start(); l.start(); st.sir = g; } st.sir.gain.setTargetAtTime(on ? .055 : 0, ctx.currentTime, .3); }

  /* ---------------- ambience */
  function loopNoise(type, freq, q){ const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(ambBus); s.start(); return { g, f }; }
  function buildAmbience(){
    st.amb.city = loopNoise('lowpass', 320, .7);
    st.amb.sea = loopNoise('bandpass', 480, .6);
    st.amb.rain = loopNoise('highpass', 1800, .5);
    st.amb.seaLfo = 0; st.amb.hornT = 2;
  }
  function ambience(s, dt){
    if(!ctx) return;
    const t = ctx.currentTime, A = st.amb;
    A.city.g.gain.setTargetAtTime(.05 + s.traffic * .14, t, .5);
    A.seaLfo += dt; A.sea.g.gain.setTargetAtTime(s.sea * (.07 + .06*Math.sin(A.seaLfo*.7)), t, .3);
    A.rain.g.gain.setTargetAtTime(s.rain ? .09 : 0, t, .8);
    A.hornT -= dt;
    if(A.hornT < 0 && s.traffic > .15){ A.hornT = .8 + Math.random()*4.5; const f = [392,349,440,415][Math.floor(Math.random()*4)], pan = Math.random()*1.6-.8, g = .02 + s.traffic*.03;
      const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = 1400; lp.connect(ambBus);
      const n = Math.random()<.5 ? 1 : 2; for(let i=0;i<n;i++){ const tt = t + i*.22; tone(tt, f, .18, 'square', g, lp, .01, null, pan); tone(tt, f*1.26, .18, 'square', g*.7, lp, .01, null, pan); } }
  }

  /* ---------------- sfx */
  const SFX = {
    horn(){ const t = ctx.currentTime; [523,659].forEach(f => tone(t,f,.22,'square',.05,null,.008)); },
    hornLow(){ const t = ctx.currentTime; [330,415].forEach(f => tone(t,f,.3,'sawtooth',.06,null,.01)); },
    dice(){ const t = ctx.currentTime; for(let i=0;i<9;i++) noise(t+i*.07+i*i*.004,.03,'bandpass',1500+Math.random()*1600,3,.2); },
    hum(){ const t = ctx.currentTime; [12,11,9,7].forEach((n,i) => tone(t+i*.42,hz(n),.4,'sine',.09,null,.06)); },
    sun(){ const t = ctx.currentTime; [12,16,18,23].forEach((n,i) => tone(t+i*.11,hz(n+12),.7,'sine',.07,null,.01)); },
    coin(){ const t = ctx.currentTime; tone(t, 1318, .08, 'triangle', .16); tone(t+.07, 1975, .18, 'triangle', .14); tone(t+.07, 3950, .1, 'sine', .03); },
    spend(){ const t = ctx.currentTime; tone(t, 880, .07, 'triangle', .1); tone(t+.06, 660, .12, 'triangle', .09); },
    pickup(){ const t = ctx.currentTime; tone(t, 660, .06, 'sine', .1, null, .002, 990); },
    hit(){ const t = ctx.currentTime; noise(t, .18, 'lowpass', 900, .8, .5); tone(t, 95, .25, 'sine', .55, null, .002, 40); },
    whistle(){ const t = ctx.currentTime; const o = tone(t, 2950, .7, 'sine', .09); const lfo = ctx.createOscillator(); lfo.frequency.value = 28; const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t+.9); tone(t+.75, 2950, .25, 'sine', .07); },
    siren(){ const t = ctx.currentTime; for(let i=0;i<3;i++){ tone(t+i*.6, 700, .3, 'sawtooth', .04, null, .05, 1100); tone(t+i*.6+.3, 1100, .3, 'sawtooth', .04, null, .05, 700); } },
    train(){ const t = ctx.currentTime; const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = 1600; lp.connect(sfxBus); [311,370,466].forEach(f => { tone(t, f, 1.3, 'sawtooth', .035, lp, .06); tone(t+1.5, f, .5, 'sawtooth', .03, lp, .04); }); noise(t, 2.2, 'lowpass', 200, .5, .06); },
    pass(){ const t = ctx.currentTime; [0,4,7,12].forEach((s,i) => tone(t+i*.09, hz(s+24), .5, 'triangle', .1)); const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = 2200; lp.connect(sfxBus); [0,4,7].forEach(s => tone(t+.3, hz(s+12), 1.6, 'sawtooth', .05, lp, .15)); bol(t+.3,'dha',true); bol(t+.55,'dha',true); },
    fail(){ const t = ctx.currentTime; tone(t, 440, .7, 'sawtooth', .06, null, .01, 196); tone(t, 110, .9, 'sine', .3, null, .01, 55); },
    start(){ const t = ctx.currentTime; bayan(t,.6); dayan(t+.18,.4); bayan(t+.36,.6); tone(t+.36, hz(19), .9, 'triangle', .08); },
    ui(){ tone(ctx.currentTime, 1200, .04, 'sine', .06); },
    tick(){ tone(ctx.currentTime, 2400, .015, 'square', .012); },
    flap(){ const t = ctx.currentTime; for(let i=0;i<5;i++) noise(t+i*.07, .05, 'bandpass', 900+Math.random()*500, 1.5, .09, null, Math.random()-.5); },
    splash(){ noise(ctx.currentTime, .12, 'highpass', 2500, .7, .05); },
    six(){ const t = ctx.currentTime; noise(t, .06, 'bandpass', 2500, 2, .3); for(let i=0;i<10;i++) noise(t+.1+i*.05, .3, 'bandpass', 600+Math.random()*900, 1, .05, null, Math.random()-.5); },
  };
  return {
    init, get ready(){ return started; }, engine(v,t,k){ try{ engine(v,t,k); }catch(e){} }, sirenLoop(on){ try{ sirenLoop(on); }catch(e){} },
    sfx(n){ if(ctx && SFX[n]) try{ SFX[n](); }catch(e){} },
    mode(m){ if(st.mode !== m){ st.mode = m; } },
    ambience(s, dt){ try{ ambience(s, dt); }catch(e){} },
    setVol(k, v){ vol[k] = v; if(musicBus){ musicBus.gain.value = vol.music; sfxBus.gain.value = vol.sfx; ambBus.gain.value = vol.sfx*.9; } },
    vol,
  };
})();
