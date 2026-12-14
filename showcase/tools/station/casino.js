import * as StationOrbit from './scene/floor.js';
import {bays} from './directory.js';
let stationSound,routeKey,stationMotion;
export function connect(sound,getKey,pause){stationSound=sound;routeKey=getKey;stationMotion=pause;}
// One 16-bar theme, heard from the different rooms of the station.
// Notes use MIDI pitch numbers. The clock is the listener's AudioContext.
function stationScore(ctx,output,scene,startAt){
  // Tempo, first measure, arrangement, trim. Each district enters at a
  // different phrase of the score. The band's two-beat sway is 5.9 rad/s.
  const parts={
    station:[76,0,'sky',1.35],lower:[63,8,'glass',1.29],train:[108,4,'rail',1.26],
    projects:[80,2,'pulse',1.18],products:[87,10,'keys',1.03],
    agents:[72,1,'sky',1.18],machines:[92,12,'pulse',1.19],
    marketing:[92,6,'keys',1.04],money:[65,14,'glass',1.14],
    atrium:[94,0,'lounge',1.43],bridge:[98,9,'keys',1.11],penthouse:[82,12,'lounge',1.31],
    directory:[86,4,'lounge',1.22],orrery:[69,6,'glass',1.27],gardens:[73,2,'glass',1.29],
    aquarium:[58,13,'sky',1.21],club:[5.9*60/Math.PI,0,'band',1.33],table:[83,8,'trio',1.02]
  };
  const [bpm,offset,style,trim]=parts[scene]||parts.station;
  const beat=60/bpm,band=style==='band',lounge=style==='lounge'||style==='trio'||band;
  const glass=style==='glass',rail=style==='rail',pulse=style==='pulse'||rail;
  // Four-note voicings, melodic line in swung or even eighths, and the
  // walking bass. Every eighth has its own place, including the rests.
  const bars=[
    [[53,60,64,69],[69,0,76,74,0,0,72,0],[38,41,45,44]], // Dm9
    [[53,59,64,69],[71,0,0,69,67,0,0,0],[43,47,50,49]], // G13
    [[52,59,62,67],[0,67,71,74,76,0,0,79],[36,40,43,44]], // Cmaj9
    [[52,55,60,71],[76,0,0,0,0,0,0,0],[45,43,40,37]], // Am9
    [[53,60,64,67],[65,0,69,72,0,76,74,0],[38,45,48,44]],
    [[53,59,62,64],[0,0,71,0,69,0,67,0],[43,47,50,47]],
    [[53,57,60,62],[65,0,0,64,65,0,69,0],[46,41,38,44]], // Bbmaj9
    [[55,58,61,64],[67,0,64,0,0,0,0,0],[45,40,37,40]], // A7b9
    [[52,57,60,67],[69,0,76,0,0,79,76,72],[41,45,48,45]], // Fmaj9
    [[53,57,60,64],[74,0,0,72,69,0,0,65],[38,41,45,44]],
    [[53,59,64,69],[67,0,69,71,0,74,0,0],[43,47,50,51]],
    [[55,59,62,66],[71,0,0,0,0,0,0,0],[40,43,47,46]], // Em9
    [[52,55,60,71],[0,64,69,0,71,72,76,0],[45,40,43,45]],
    [[53,57,60,62],[74,0,0,0,72,0,69,0],[46,41,45,47]],
    [[52,57,62,67],[0,67,69,72,0,0,76,0],[36,40,43,44]],
    [[55,57,61,64],[73,0,0,0,0,0,0,0],[45,40,37,33]]
  ];
  // Broken chords follow each location. Digits select voices from the
  // current harmony. The orrery completes a three-step pattern against four.
  const picking={
    lower:'.0..2.3.',money:'1....0..',gardens:'.32..10.',orrery:'0..1..2..3..',
    projects:'0.1.2.3.',machines:'0.2..13.',train:'02131203',
    agents:'.....2.0',bridge:'...1..3.',marketing:'.3...2..',penthouse:'.....0..'
  }[scene];
  const sources=new Map();
  function start(source,to,at,end){
    source.connect(to);
    source.onended=()=>sources.delete(source);
    source.start(at);source.stop(end);sources.set(source,end);
  }
  // A pair of low-passed early reflections opens into longer echoes on the
  // exterior. Feed-forward taps leave no live delay loop after a room change.
  function gain(level,to){
    const n=ctx.createGain();n.gain.value=level;n.connect(to);return n;
  }
  function pan(position,to){
    if(!ctx.createStereoPanner)return gain(1,to);
    const p=ctx.createStereoPanner();p.pan.value=position;p.connect(to);return p;
  }
  let target=output;
  if(scene==='aquarium'){
    target=ctx.createBiquadFilter();
    target.type='lowpass';target.frequency.value=780;target.Q.value=.4;
    target.connect(output);
  }
  const main=gain(trim,target),space=ctx.createBiquadFilter();
  space.type='lowpass';space.frequency.value=2050;
  const voices=[-.62,-.24,.18,.56].map(x=>{
    const p=pan(x,main);p.connect(space);return p;
  });
  for(const [time,amp,pos] of [[.047,.12,-.63],[.079,.105,.69],[beat*.75,.21,.51],[beat*1.5,.107,-.6]]){
    const delay=ctx.createDelay(2);
    delay.delayTime.value=time;
    space.connect(delay);delay.connect(gain(lounge&&time>.2?amp*.26:amp,pan(pos,main)));
  }
  function timbre(...a){
    return ctx.createPeriodicWave(new Float32Array(a.length+1),Float32Array.of(0,...a));
  }
  const felt=timbre(1,.34,.2,.042,.08,.02,.02);
  const bow=timbre(1,.21,.073,.058,.026,.017,.01,.005);
  const chime=timbre(1,.082,.085,.008,.02,.004,.031);
  const wood=timbre(1,.56,.21,.14,.04,.03);
  const reed=timbre(1,.43,.51,.27,.12,.08,.071,.031,.023);
  const hz=n=>440*2**((n-69)/12);
  function note(bus,wave,n,at,amplitude,attack,decay,bend=0){
    const v=ctx.createOscillator(),env=gain(0,bus),end=at+attack+decay;
    v.setPeriodicWave(wave);
    const f=hz(n);
    v.frequency.setValueAtTime(f*2**(bend/12),at);
    if(bend)v.frequency.exponentialRampToValueAtTime(f,at+Math.min(.11,attack+.026));
    if(wave===reed){
      // Lip vibrato appears only after the initial pitch scoop.
      for(let i=1;i*.095<decay-.08;i++){
        const depth=Math.min(i,4)*.00145;
        v.frequency.linearRampToValueAtTime(f*(1+(i%2?depth:-depth)),at+.10+i*.095);
      }
    }
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(amplitude,at+attack);
    if(wave===bow||wave===reed)env.gain.exponentialRampToValueAtTime(amplitude*.5,at+attack+decay*.32);
    env.gain.exponentialRampToValueAtTime(amplitude*.004,end);
    env.gain.linearRampToValueAtTime(0,end+.008);
    start(v,env,at,end+.008);
  }
  // Hand-brushed kit. Only the rhythmic arrangements allocate noise.
  let brush;
  function sweep(at,strength,length,cutoff){
    if(!brush){
      brush=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.5),ctx.sampleRate);
      const data=brush.getChannelData(0);
      let seed=590;
      for(let i=0;i<data.length;i++){
        seed=Math.imul(48271,seed)|0;data[i]=seed/2147483648;
      }
    }
    const src=ctx.createBufferSource(),b=ctx.createBiquadFilter(),env=gain(0,voices[3]);
    src.buffer=brush;
    b.type='bandpass';b.Q.value=.76;
    b.frequency.setValueAtTime(cutoff,at);
    b.frequency.exponentialRampToValueAtTime(cutoff*.64,at+length);
    b.connect(env);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(strength,at+length*.13);
    env.gain.exponentialRampToValueAtTime(.0001,at+length);
    start(src,b,at,at+length);
  }
  function play(i,time){
    const measure=Math.floor(i/4),bar=(measure+offset)%16,step=i%4;
    const [chord,line,bass]=bars[bar],verse=Math.floor(measure/16)%4;
    const off=lounge ? .64 : .5;
    // In orbit the bass is a held pedal. On the rail it plays half notes.
    // The club uses all four walking notes and passes into the next chord.
    if(band||step===0||((rail||lounge||style==='keys')&&step===2)){
      note(main,wood,bass[step],time,band ? .216 : .18,.018,beat*(band?2.24:step===0?5.5:3.2),-.18);
    }
    if(!lounge&&step===0){
      chord.forEach((p,k)=>{
        const t=time+.021*k;
        note(voices[k],bow,p,t,.073,.42*beat,6.3*beat);
        note(voices[3-k],bow,p+(k%2 ? .068 : -.054),t,.044,.72*beat,7.1*beat);
      });
    }
    if(lounge||style==='keys'){
      const later=step===2&&bar%3!==2;
      if(step===0||later)chord.forEach((p,k)=>{
        const t=time+k*.012+beat*((later?bar%2:bar%4===3)?off:0);
        note(voices[k],felt,p,t,later ? .073 : .098,.013,(later?1.9:3.6)*beat);
      });
    }
    if(lounge){
      const back=step%2===1;
      sweep(time,back ? .128 : .064,back ? .35 : .19,back?2650:5600);
      if(band&&back)sweep(time+off*beat,.07,.14,6850);
      if(band||step===0)note(main,wood,35,time,.078,.009,.235,10);
    }else if(pulse||style==='keys'){
      if(step%2===0||rail)note(main,wood,34,time,.09,.007,.29,13);
      sweep(time+off*beat,step%2 ? .081 : .051,.18,3950);
    }
    for(let sub=0;sub<2;sub++){
      const j=step*2+sub,t=time+sub*off*beat;
      const key=picking?picking[(i*2+sub)%picking.length]:
        (bar%4===3&&j%3===2?String((j+2)%4):'.');
      if(key!=='.'){
        const k=Number(key);
        note(voices[k],glass?chime:felt,chord[k]+(glass?12:0),t,.059,.017,beat*(glass?3.5:1.3));
      }
      // Swapping soloists and leaving alternate phrases open gives the same
      // motif a different answer on each pass.
      if((verse===1&&bar%4===2)||(verse===3&&bar%4<2)){
        // Answer the head with a low descending counterline.
        if(!sub&&step!==2)note(voices[2],felt,chord[3-step],t,.103,.027,beat*2.5);
        continue;
      }
      const pitch=line[j],quiet=style==='trio'||scene==='aquarium';
      if(!pitch||(quiet&&sub))continue;
      const held=!line[j+1];
      const p=pitch-((lounge&&!band)||verse===2||scene==='aquarium'?12:0);
      const v=(sub ? .79 : 1)*(quiet ? .78 : 1)*(pulse ? .83 : 1);
      if(band&&bar%4!==3&&verse!==2){
        note(voices[2],reed,p-12,t+.018,.159*v,.05,(held?2.6:1.22)*beat,-.38);
      }else{
        note(voices[1],glass||style==='sky'?chime:felt,p,t+.014,.108*v,.029,(held?4:2.4)*beat,-.042);
        note(voices[2],felt,p-12,t,.049*v,.018,1.85*beat);
      }
    }
  }
  let count=0,stopped=false;
  function schedule(){
    if(stopped)return;
    const now=ctx.currentTime;
    // Skip any stale beats after suspension instead of replaying a backlog.
    if(startAt+count*beat<now-.055)count=Math.ceil((now-startAt)/beat);
    while(startAt+count*beat<now+.45){
      play(count,Math.max(now,startAt+count*beat));count++;
    }
  }
  schedule();
  const timer=setInterval(schedule,100);
  return {stop(when=ctx.currentTime){
    if(stopped)return;
    stopped=true;clearInterval(timer);
    for(const [voice,end] of sources)if(end>when)voice.stop(when);
    sources.clear();
  }};
}

// Environmental layers are short, independently cycling stereo tapes. The
// audio clock runs the loops and rail ramps, even during a busy WebGL frame.
function stationAcoustics(ctx, output, scene, startAt) {
  const hz = 12000, tau = 2 * Math.PI;
  const sources = new Set();
  let stopped = false, parked = false, wheels, traction, doors;
  let seed = 8471;
  for (const c of scene) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Paint one grain into a circular buffer. Air and friction use a band of
  // noise between two one-pole filters with energy matched across registers.
  // Glass, machinery and the trains use continuous-phase glides instead.
  function tape(seconds, paint) {
    const n = Math.round(seconds * hz), buf = ctx.createBuffer(2, n, hz);
    const l = buf.getChannelData(0), r = buf.getChannelData(1);
    function grain(air, t, duration, level, pan, freq, end, rise, to) {
      const count = Math.round(duration * hz), attack = Math.max(1, count * rise);
      const a = 1 - Math.exp(-tau * freq / hz), b = a * .24;
      const norm = air ? Math.sqrt(3 / (a / (2-a) + b / (2-b) - 2*a*b / (a+b-a*b))) : 1;
      const step = tau / hz;
      let near = 0, far = 0, phase = 0, j = Math.round(t * hz) % n;
      for (let i = 0; i < count; i++) {
        const u = i / count, p = pan + (to - pan) * u;
        const v = i < attack ? i / attack : (count - i) / (count - attack);
        let sample;
        if (air) {
          const x = 2 * random() - 1;
          near += a * (x - near);
          far += b * (x - far);
          sample = (near - far) * norm;
        } else {
          phase += step * (freq + (end - freq) * u);
          sample = Math.sin(phase);
        }
        const x = level * sample * v * v * (3 - 2 * v);
        l[j] += x * (1 - p);
        r[j] += x * (1 + p);
        if (++j === n) j = 0;
      }
    }
    const air = (t, d, level, p, f, rise = .4, to = p) => grain(true, t, d, level, p, f, f, rise, to);
    const tone = (t, d, level, p, f, end = f, rise = .03, to = p) => grain(false, t, d, level, p, f, end, rise, to);
    paint(air, tone);
    return buf;
  }
  function play(buffer, bus = output, loop = true) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.connect(bus);
    node.onended = () => { sources.delete(node); node.disconnect(); };
    sources.add(node);
    node.start(Math.max(ctx.currentTime, startAt));
    return node;
  }

  // Hull resonance, ducts and room tone. Muting the low end around the
  // band and game tables leaves space for upright bass and table sounds.
  const reef = scene === 'aquarium' || scene === 'reef';
  const hall = ['atrium', 'directory', 'products', 'club', 'table'].includes(scene);
  const quiet = scene === 'table' ? .37 : scene === 'club' ? .53 : 1;
  const ducts = {machines:295, gardens:730, marketing:355, agents:245, penthouse:150, bridge:565};
  const cutoff = reef ? 112 : hall ? 420 : ducts[scene] || 185;
  play(tape(5.6, (air, tone) => {
    for (let i = 0; i < 4; i++) {
      const p = i % 2 ? .57 : -.57;
      air(i * 1.4, 4, .024 * quiet, p, cutoff * (.78 + .42 * random()));
      const f = (i % 2 ? 110 : 73.42) + random() * .48;
      tone(i * 1.4, 4.4, .023 * quiet, -p * .42, f, f - .19, .48);
    }
  }));

  // Couriers approach from one side and bank away. The same motion in
  // the maintenance bays becomes a slow overhead hoist and a double latch.
  if (['station', 'bridge', 'machines', 'lower', 'projects'].includes(scene)) {
    const yard = scene === 'lower' || scene === 'projects';
    play(tape(yard ? 10.4 : 12.9, (air, tone) => {
      for (const p of [-.72, .72]) {
        const t = p < 0 ? 0 : 5.65, d = p < 0 ? 3.35 : 2.6;
        const a = yard ? 189 : p < 0 ? 248 : 183, b = yard ? 221 : a * .68;
        if (scene === 'bridge') {
          // A line of train carriages passing the glass in succession.
          for (let i = 0; i < 5; i++) {
            air(t + i * .31, .72, .017, p, 925, .43, -p);
            tone(t + i * .31, .55, .014, p, 317, 288, .44, -p);
          }
        }
        air(t, d, .033, p, yard ? 310 : 490, .47, -p);
        tone(t, d, .028, p, a, b, .5, -p);
        tone(t, d, .011, p, a * 2.01, b * 2, .45, -p);
        if (yard) for (const dt of [0, .118]) {
          air(t+d+dt, .086, .039, -p, 935, .05);
          tone(t+d+dt, .35, .035, -p, 182, 154);
        }
      }
    }));
  }

  if (reef || scene === 'gardens' || scene === 'lower') {
    // A fountain, rising bubbles in the tank, and occasional canopy calls.
    play(tape(8.75, (air, tone) => {
      for (let i = 0; i < 6; i++) {
        const p = i % 2 ? -.51 : .51;
        air(i * 1.45, 3.8, reef ? .024 : .009, p, reef ? 185 : 1620, .54);
        for (let k = 0; k < 5; k++) {
          const f = (reef ? 230 : 670) * (1 + random() * .8);
          tone(i * 1.45 + random() * .77, .062 + .09 * random(), reef ? .032 : .014, p, f, f * 1.34, .07);
        }
      }
      if (scene === 'gardens') for (const t of [.8, 5.94]) {
        const p = t < 1 ? .6 : -.6;
        tone(t, .19, .016, p, 1370, 1950, .45);
        tone(t + .23, .23, .012, p, 1780, 1420, .35);
      }
    }));
  }

  if (hall || scene === 'penthouse') {
    // Indistinct overlapping syllables and a few distant glass rims.
    play(tape(9.62, (air, tone) => {
      for (let i = 0; i < 18; i++) {
        const p = random() - .5, f = 124 + 73 * random(), t = random() * 9.62;
        for (let j = 0; j < 3; j++) {
          const a = f * (1.85 + .32 * random());
          tone(t + .21*j, .31, .015 * quiet, p, a, a * .92, .42);
          air(t + .21*j, .36, .012 * quiet, p, 660, .44);
        }
      }
      for (const t of [1.8, 2.03, 7.62]) {
        tone(t, .79, .013 * quiet, -.45, t < 2 ? 1175 : 880);
        tone(t, .32, .005 * quiet, -.45, 1984);
      }
    }));
  }

  if (['orrery', 'lower', 'money', 'agents', 'marketing'].includes(scene)) {
    // Glass rings in sympathy with the dynamo. Elsewhere, relay chatter,
    // short radio squelches and a brass escapement color the quieter rooms.
    const crystal = scene === 'orrery' || scene === 'lower';
    play(tape(11.25, (air, tone) => {
      [587.33, 880, 659.25, 440].forEach((f, i) => {
        const t = [1.12, 2.29, 6.74, 8.4][i], p = random() - .5;
        tone(t, crystal ? 2.5 : .75, crystal ? .023 : .009, p, f, f + .45, .18);
        tone(t + .068, 1.14, .006, -p, f * 2.01, f * 2, .15);
        if (scene === 'marketing') {
          air(t, .73, .019, p, 1030, .14);
          tone(t + .09, .41, .011, p, 643, 408, .34);
        }
        if (scene === 'agents') {
          for (let j = 0; j < 4; j++) {
            const time = t + j * .063 + random() * .04;
            air(time, .043, .032, p, 1280, .08);
            tone(time, .052, .025, p, 321, 178);
          }
        }
        if (scene === 'money') {
          for (const dt of [0, .32]) {
            air(t + dt, .039, .03, p, 775, .12);
            tone(t + dt, .24, .023, p, dt ? 551 : 438);
          }
        }
      });
    }));
  }

  if (scene === 'train') {
    traction = ctx.createGain();
    traction.connect(output);
    wheels = play(tape(1.64, (air, tone) => {
      for (let i = 0; i < 4; i++) {
        const t = .41*i, p = i % 2 ? .37 : -.37;
        air(t, .98, .025, p, 210);
        tone(t, .99, .032, p, 146.83, 147.06, .5);
        for (const dt of [0, .102]) {
          air(t+dt, .072, .035, -p, 620, .05);
          tone(t+dt, .135, .055, -p, 112, 72);
          tone(t+dt, .086, .018, p, 487, 427);
        }
      }
    }), traction);
    doors = [false, true].map(open => tape(.64, (air, tone) => {
      air(0, .52, .032, -.2, open ? 1440 : 835, .22, .2);
      tone(.03, .43, .024, -.24, open ? 369 : 282, open ? 282 : 369, .23, .24);
      air(.42, .11, .041, .2, 428, .04);
      tone(.421, .191, .046, .2, 145, 85);
    }));
  }
  function arrival(at) {
    if (stopped || !wheels || parked === at) return;
    parked = at;
    const t = Math.max(startAt, ctx.currentTime);
    const ramp = (param, value, duration) => {
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
      else { const now = param.value; param.cancelScheduledValues(t); param.setValueAtTime(now, t); }
      param.linearRampToValueAtTime(value, t + duration);
    };
    ramp(traction.gain, at ? 0 : 1, at ? .21 : 1.08);
    ramp(wheels.playbackRate, at ? .36 : 1, at ? .24 : 1.5);
    if (!at) {
      // Each 4.8s ride eases into its platform. The renderer, not this
      // clock, triggers the actual stop, so a pause cannot open the doors.
      wheels.playbackRate.setValueAtTime(1, t + 3.3);
      wheels.playbackRate.linearRampToValueAtTime(.53, t + 4.8);
      traction.gain.setValueAtTime(1, t + 3.72);
      traction.gain.linearRampToValueAtTime(.43, t + 4.8);
    }
    play(doors[Number(at)], output, false);
  }
  function stop(when) {
    if (stopped) return;
    stopped = true;
    for (const source of sources) source.stop(when);
  }
  return {stop, arrival};
}

// One listener for the whole station. The score, environment and short
// effects have independent buses. Nothing constructs a device on page load.
export function stationLevels(value){
  const settings={music:57,ambience:68,effects:82};
  for(const name of Object.keys(settings)){
    const level=value?.[name];
    if(Number.isFinite(level))settings[name]=Math.round(Math.max(0,Math.min(100,level)));
  }
  return settings;
}
export function stationRoom(vista,atTable){
  if(atTable)return 'table';
  if(['station','projects','products','marketing','money','agents','machines'].includes(vista))return vista;
  if(vista==='reef')return 'aquarium';
  return ['atrium','bridge','penthouse','orrery','gardens','club','aquarium'].includes(vista)?vista:'directory';
}

// Train rides and the shopping promenade change what surrounds the listener
// without restarting the band in the room they are still travelling through.
export function stationSurroundings(room,trip){
  if(room==='table')return room;
  if(trip==='ride')return 'train';
  if(trip==='walk')return 'bridge';
  if(trip==='shops')return 'products';
  return room;
}

export function createStationSound(stationRoot,casinoRoot){
  // Reuse the existing opt-out, including tabs still running the older casino.
  const muteKey='prismet.arcade.station.casino-muted.v1',mixKey='prismet.arcade.station.mix.v1';
  let muted=false,levels=stationLevels(),ctx,master,buses,page='',wanted='',surroundings='';
  const layers=new Map(),cues=new Set();
  let stopFoley,blocked=false,parked=false,unlocked=false,atStop=false,switchTimer,sleepTimer;
  try{muted=localStorage.getItem(muteKey)==='1';levels=stationLevels(JSON.parse(localStorage.getItem(mixKey)));}catch{}
  const controls=document.createElement('div'),panel=document.createElement('div');
  controls.className='st-audio';
  controls.innerHTML='<button type="button" data-act="sound" aria-label="Station sound">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path class="sa-state"/></svg><span>Sound</span></button>'+
    '<button type="button" data-act="mixer" aria-label="Sound levels" title="Sound levels" aria-controls="station-levels" aria-expanded="false">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/></svg></button>';
  const [power,mixer]=controls.children;
  panel.id='station-levels';panel.hidden=true;
  panel.setAttribute('role','group');panel.setAttribute('aria-label','Sound levels');
  for(const [key,name] of Object.entries({music:'Music',ambience:'Ambience',effects:'Effects'})){
    const label=document.createElement('label');
    label.innerHTML=name+'<input type="range" min="0" max="100" data-channel="'+key+'" aria-label="'+name+' volume"><output></output>';
    panel.append(label);
  }
  const inputs=panel.querySelectorAll('input');
  function refresh(){
    const playing=ready();
    power.setAttribute('aria-pressed',String(playing));
    power.title=blocked?'Sound unavailable. Try again':playing?'Mute sound':'Play sound';
    power.setAttribute('aria-label',power.title);
    power.querySelector('.sa-state').setAttribute('d',playing?'M16 8q4 4 0 8M19 5q7 7 0 14':muted||blocked?'M16 9l6 6m0-6-6 6':'M16 8l6 4-6 4z');
    for(const input of inputs){
      const n=levels[input.dataset.channel];
      input.value=n;
      input.setAttribute('aria-valuetext',n+'%');
      input.nextElementSibling.textContent=n+'%';
    }
  }
  function mix(open){
    panel.hidden=!open;
    mixer.setAttribute('aria-expanded',String(open));
    if(open){
      if(panel.getBoundingClientRect().top<0)panel.scrollIntoView({block:'center'});
      inputs[0].focus({preventScroll:true});
    }
  }
  mixer.onclick=()=>mix(panel.hidden);
  panel.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();mix(false);mixer.focus();}
  };
  function apply(){
    if(buses)for(const key of Object.keys(levels))buses[key].gain.setTargetAtTime(levels[key]/100,ctx.currentTime,.016);
    refresh();
  }
  panel.oninput=e=>{
    const key=e.target.dataset.channel;
    if(!Object.hasOwn(levels,key))return;
    levels[key]=+e.target.value;
    if(!muted&&!ready())unlock();
    apply();
    try{localStorage.setItem(mixKey,JSON.stringify(levels));}catch{}
  };
  panel.onchange=e=>{if(e.target.dataset.channel==='effects')bell([74,81],.09);};
  controls.addEventListener('click',e=>e.stopPropagation());
  power.onclick=()=>{
    muted=ready();
    try{localStorage.setItem(muteKey,muted?'1':'0');}catch{}
    if(muted)rest();
    else{unlock();bell([62,69,76],.10);}
    refresh();
  };
  window.addEventListener('storage',e=>{
    if(e.key===muteKey||e.key===null){
      muted=e.newValue==='1';
      if(muted)rest();
      else resume();
    }
    if(e.key===mixKey||e.key===null){
      try{levels=stationLevels(JSON.parse(e.newValue));}catch{return;}
      apply();
    }
    refresh();
  });

  function ready(){return !!(ctx&&unlocked&&!muted&&!blocked&&!parked&&page&&!document.hidden);}
  function connect(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    const device=new Audio({latencyHint:'interactive'});
    try{
      const output=device.createGain(),channels={};
      // A gentle peak ceiling for overlapping room tails, card deals and chimes.
      const ceiling=device.createWaveShaper();
      ceiling.curve=Float32Array.from({length:2049},(_,i)=>.9*Math.tanh((i-1024)/922));
      output.gain.value=0;
      output.connect(ceiling);ceiling.connect(device.destination);
      for(const key of Object.keys(levels)){
        const node=device.createGain();node.gain.value=levels[key]/100;
        node.connect(output);channels[key]=node;
      }
      ctx=device;master=output;buses=channels;
    }catch(e){device.close().catch(()=>{});throw e;}
  }
  function failed(){
    blocked=true;unlocked=false;rest();refresh();
  }
  function resume(){
    if(!unlocked||!page||document.hidden||document.body.hidden||muted||blocked)return;
    clearTimeout(sleepTimer);
    parked=false;
    try{
      if(ctx.state!=='running')ctx.resume().catch(failed);
      master.gain.setTargetAtTime(.80,ctx.currentTime,.026);
      change();
    }catch{failed();}
    refresh();
  }
  function unlock(){
    if(!page||muted||document.hidden)return;
    if(ready()&&ctx.state==='running')return;
    try{
      if(!ctx)connect();
      blocked=false;unlocked=true;
      resume();
    }catch{failed();}
  }
  function finish(channel,fade){
    const old=layers.get(channel);
    if(!old)return;
    layers.delete(channel);
    const t=ctx.currentTime,end=t+fade,param=old.bus.gain;
    const value=param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(value,t);param.linearRampToValueAtTime(0,end);
    try{old.source.stop(end);}catch{}
    setTimeout(()=>old.bus.disconnect(),fade*1000+100);
  }
  function rest(){
    clearTimeout(switchTimer);clearTimeout(sleepTimer);
    parked=true;stopFoley?.();
    if(ctx){
      master.gain.setTargetAtTime(0,ctx.currentTime,.007);
      for(const channel of layers.keys())finish(channel,.04);
      for(const osc of cues)osc.stop(ctx.currentTime+.04);
      cues.clear();
      sleepTimer=setTimeout(()=>{if(parked&&ctx.state==='running')ctx.suspend().catch(()=>{});},85);
    }
    refresh();
  }
  function change(){
    clearTimeout(switchTimer);
    if(!ready()||!wanted)return;
    const t=ctx.currentTime+.025;
    for(const [name,scene,create] of [['music',wanted,stationScore],['ambience',surroundings,stationAcoustics]]){
      if(layers.get(name)?.scene===scene)continue;
      const fading=layers.has(name);
      finish(name,1.2);
      const bus=ctx.createGain();
      bus.gain.setValueAtTime(0,ctx.currentTime);
      bus.gain.linearRampToValueAtTime(1,t+(fading ? .9 : .32));
      bus.connect(buses[name]);
      try{
        const source=create(ctx,bus,scene,t);
        layers.set(name,{scene,source,bus});
        if(scene==='train')source.arrival?.(atStop);
      }catch{bus.disconnect();}
    }
    if(!layers.size)failed();
  }
  function visit(next,background=next){
    if(!page||!next||(next===wanted&&background===surroundings))return;
    if(background==='train')atStop=false;
    wanted=next;surroundings=background;
    // Ignore transient camera positions during a rebuild or fast transfer.
    clearTimeout(switchTimer);
    switchTimer=setTimeout(change,page==='casino'?150:55);
  }
  function arrival(at){
    if(wanted!=='train'||atStop===at)return;
    atStop=at;
    const current=layers.get('ambience');
    if(!ready()||current?.scene!=='train')return;
    current.source.arrival(at);
    if(at)bell([74,69],.14);
  }

  // Tuned ceramic transients with a faint inharmonic rim. Keep them separate
  // from card voices so a casino redraw never cancels the station's score.
  let lastCue=-1;
  function bell(notes,gap){
    if(!ready()||!levels.effects||ctx.currentTime-lastCue<.22)return;
    lastCue=ctx.currentTime;
    notes.forEach((note,i)=>{
      const t=ctx.currentTime+.018+i*gap;
      for(const [ratio,amp,decay] of [[1,.068,.65],[2.008,.017,.36],[3.95,.007,.12]]){
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.frequency.value=440*2**((note-69)/12)*ratio;
        gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(amp,t+.009);
        gain.gain.exponentialRampToValueAtTime(.00001,t+decay);
        osc.connect(gain);gain.connect(buses.effects);
        cues.add(osc);
        osc.onended=()=>{cues.delete(osc);osc.disconnect();gain.disconnect();};
        osc.start(t);osc.stop(t+decay+.01);
      }
    });
  }
  function interact(e){
    if(!e.isTrusted||!page||e.target.closest('input,select,textarea,[role=dialog],.st-audio,#station-levels,[data-act=motion],[data-camera=pause]'))return;
    if(e.type==='keydown'&&!stationRoot.contains(e.target)&&!casinoRoot.contains(e.target)&&
      (page!=='casino'||e.target!==document.body||!casinoRoot.querySelector('.cs-grand:not(.cs-at-table)')))return;
    if(e.type==='keydown'&&(e.repeat||e.metaKey||e.altKey||e.ctrlKey||!['w','a','s','d','q','e','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key)))return;
    unlock();
    if(e.type==='click'){
      const target=e.target.closest('button,a,[data-pin]');
      if(!target)return;
      if(target.matches('[data-camera=deck]'))bell(wanted==='lower'?[62,69]:[69,62],.115);
      else if(target.matches('[data-camera=ride],[data-trip-choice=ride]'))bell([62,65,69],.09);
      else if(target.matches('[data-trip-choice=shops],[data-trip-choice=next]'))bell([76,81],.07);
      else if(target.matches('[data-deck],[data-pin],[data-vista-choice],.st-disembark,.st-casino,[data-game]'))bell([69,76],.073);
    }
  }
  for(const root of [stationRoot,casinoRoot]){
    root.addEventListener('click',interact,true);
    root.addEventListener('pointerup',e=>{
      if(e.target.closest('.cs-glass,.cs-stick,.st-space'))interact(e);
    },true);
  }
  document.addEventListener('keydown',interact,true);
  document.addEventListener('visibilitychange',()=>document.hidden?rest():resume());
  window.addEventListener('pagehide',rest);
  window.addEventListener('pageshow',resume);
  const observer=new MutationObserver(()=>readRoom());
  function readRoom(){
    const room=casinoRoot.querySelector('.cs-room');
    if(page!=='casino'||!room)return;
    const area=stationRoom(room.dataset.vista,room.classList.contains('cs-at-table'));
    visit(area,stationSurroundings(area,room.dataset.trip));
  }
  function casino(room,stop){
    stopFoley=stop;
    room.querySelector('.cs-head>div').append(controls);
    observer.disconnect();observer.observe(room,{attributes:true,attributeFilter:['data-vista','data-trip']});
    readRoom();
  }
  function show(next){
    if(next===page)return;
    observer.disconnect();stopFoley=null;
    page=next;mix(false);controls.remove();panel.remove();
    if(!page){wanted='';rest();return;}
    stationRoot.before(panel);
    if(next==='station')document.getElementById('audioDock').after(controls);
    visit(page==='station'?'station':'atrium');
    if(parked)resume();
    refresh();
  }
  return {show,casino,visit,arrival,unlock,ready,
    effects:()=>ready()?{ctx,output:buses.effects}:null};
}

// Each table uses an independent deck. Persist only play chips and funded rounds,
// never dashboard records. The renderer has no role in settling a wager.
export const casinoPlay = (()=>{
  const range = n=>Array.from({length:n},(_,i)=>i);
  const reds = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
  const wheel = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const rouletteColor = n=>!n?'Green':reds.has(n)?'Red':'Black';
  const slots = ['✦','♠','♥','♦','♣','7'];
  const games = [
    // id, name, game piece, verb, rules, choices (optional)
    ['roulette','European Roulette','wheel','Spin','Red, black, odd or even pays 1 to 1. A number pays 35 to 1. Green 0 wins only on a direct hit.',['Red','Black','Odd','Even','Number']],
    ['slots','Nova Slots','reels','Spin','Any pair returns your stake. Three alike pay 9 to 1. Triple sevens pay 75 to 1.'],
    ['wheel','Fair Wheel','wheel','Spin','Pick a color on the 12-sector wheel. Six sectors each. Pays 1 to 1.',['Ivory','Emerald']],
    ['numbers','Number Draw','balls','Draw','Pick three of twelve. Two matches pay 5 to 1 and three pay 50 to 1. Fewer than two lose.',range(12).map(i=>String(i+1))],
    ['coin','Coin Call','coin','Flip','Call the coin. A correct call pays 1 to 1.',['Heads','Tails']],

    ['blackjack','Blackjack','cards','Deal','Beat the dealer without going over 21. Dealer stands on all 17s. A natural pays 3 to 2, other wins pay 1 to 1. Ties push.'],
    ['baccarat','Mini Baccarat','cards','Deal','Closest to 9 wins. Tens and faces count 0. Only the last digit counts. Player and Banker pay 1 to 1 and push on ties. Tie pays 8 to 1.',['Player','Banker','Tie']],
    ['war','Casino War','cards','Deal','High card wins 1 to 1. Draw once more on a tie. A second tie pushes. Aces high.'],
    ['high','High Card','cards','Deal','High card wins 1 to 1. Aces high. Equal ranks push.'],
    ['higher','Higher or Lower','cards','Deal','Deal one card, then call the next rank. Aces high. Correct calls pay 1 to 1. Equal ranks push.'],
    ['color','Red or Black','cards','Deal','Call the suit color for a 1 to 1 payout. Hearts and diamonds are red.',['Red','Black']],

    ['draw','Five-Card Draw','cards','Deal','Select cards to hold, then draw once. A pair of jacks or better wins.',''],
    ['holdem','Texas Hold’em','cards','Deal','Heads-up showdown. Make the best five from your two cards and the board. Win 1 to 1, ties push.'],
    ['omaha','Omaha','cards','Deal','Showdown using exactly two hole cards and three board cards. Win 1 to 1, ties push.'],
    ['three','Three-Card Poker','cards','Deal','Beat the dealer’s three cards for 1 to 1. A straight beats a flush. Trips beat a straight. Ties push.'],
    ['stud','Caribbean Stud','cards','Deal','Stand for a showdown at 1 to 1 or fold for half your stake. Dealer needs ace-king or better to qualify. Otherwise you win. Ties push.'],
    ['pai','Pai Gow','cards','Deal','Choose two low cards. Your other five must outrank them. Win both comparisons for 1 to 1. A split pushes. Dealer takes exact ties. No wilds.'],

    ['craps','Craps','dice','Roll','Pass line pays 1 to 1. First roll wins on 7 or 11, loses on 2, 3 or 12. Otherwise repeat your point before a 7.'],
    ['sicbo','Sic Bo','dice','Roll','Small (4–10) and big (11–17) pay 1 to 1 unless all three dice match. Any triple pays 30 to 1.',['Small','Big','Triple']],
    ['duel','Dice Duel','dice','Roll','Beat the house die for 1 to 1. Ties push.'],
    ['seven','Over or Under Seven','dice','Roll','Call the total of two dice. Correct calls pay 1 to 1. A seven pushes.',['Under 7','Over 7']],
    ['parity','Odd or Even','dice','Roll','Call the total of two dice. Correct calls pay 1 to 1.',['Odd','Even']]
  ].map(([id,title,type,verb,rules,choices])=>({id,title,type,verb,rules,choices:choices||[]}));
  const groups = [['Wheel & reels',0,5],['Card room',5,11],['Poker room',11,17],['Dice pit',17,22]];
  const stakes = [10,20,50,100,250];
  const game = id=>games.find(g=>g.id===id);
  const rank = c=>c%13+2;
  const suit = c=>Math.floor(c/13);
  const sum = list=>list.reduce((a,b)=>a+b,0);
  const rankLabel = n=>['J','Q','K','A'][n-11]||String(n);
  const bj = hand=>{
    const n=sum(hand.map(c=>rank(c)===14?1:Math.min(10,rank(c))));
    return n<=11 && hand.some(c=>rank(c)===14)?n+10:n;
  };
  const pip = c=>rank(c)===14?1:rank(c)>=10?0:rank(c);
  const baccarat = cards=>sum(cards.map(pip))%10;
  function random(n) {
    // Reject the incomplete top interval before reducing to a die or card.
    const sample=new Uint32Array(1);
    do { crypto.getRandomValues(sample); } while(sample[0]>=Math.floor(4294967296/n)*n);
    return sample[0]%n;
  }
  function combinations(list,n){
    if(!n)return [[]];
    return list.slice(0,list.length-n+1).flatMap((x,i)=>
      combinations(list.slice(i+1),n-1).map(tail=>[x,...tail]));
  }
  // Category followed by all relevant kickers in descending priority. Two-card
  // low hands use only pair or high card. Aces also play low in A23 and A2345.
  function poker(hand){
    const size=hand.length, values=hand.map(rank).sort((a,b)=>b-a);
    const count=n=>values.filter(v=>v===n).length;
    const keys=[...new Set(values)].sort((a,b)=>count(b)-count(a)||b-a);
    const flush=size>2 && hand.every(c=>suit(c)===suit(hand[0]));
    const low=keys[0]===14 && keys[1]===size && keys.at(-1)===2;
    const straight=size>2 && keys.length===size && (low||keys[0]-keys.at(-1)===size-1);
    const high=low?size:keys[0];
    const max=count(keys[0]),second=count(keys[1]);
    let category=0,label='High card';
    if(straight && flush) { category=8; label=size===5 && high===14?'Royal flush':'Straight flush'; }
    else if(max===4) { category=7;label='Four of a kind'; }
    else if(max===3 && second===2) { category=6;label='Full house'; }
    else if(max===3) { category=size===3?6:3;label='Three of a kind'; }
    else if(flush) { category=size===3?4:5;label='Flush'; }
    else if(straight) { category=size===3?5:4;label='Straight'; }
    else if(max===2 && second===2) { category=2;label='Two pair'; }
    else if(max===2) { category=1;label='Pair'; }
    return {label,category,keys:straight?[high]:keys};
  }
  function compare(a,b){
    if(a.category!==b.category)return Math.sign(a.category-b.category);
    for(let i=0;i<Math.max(a.keys.length,b.keys.length);i++){
      const d=(a.keys[i]||0)-(b.keys[i]||0);
      if(d)return Math.sign(d);
    }
    return 0;
  }
  const best = (holes,board,omaha)=>{
    const candidates=omaha?combinations(holes,2).flatMap(h=>combinations(board,3).map(b=>[...h,...b])):
      combinations([...holes,...board],5);
    return candidates.map(poker).reduce((a,b)=>compare(a,b)>0?a:b);
  };
  const split = (cards,indexes)=>{
    const low=cards.filter((_,i)=>indexes.includes(i)),high=cards.filter((_,i)=>!indexes.includes(i));
    return {low,high,legal:low.length===2 && compare(poker(high),poker(low))>0};
  };
  function dealerSplit(cards){
    const all=combinations(range(7),2).map(pair=>split(cards,pair)).filter(s=>s.legal);
    // Maximize the low hand while preserving the best legal high-hand category.
    all.sort((a,b)=>poker(b.high).category-poker(a.high).category || compare(poker(b.low),poker(a.low)));
    return all[0];
  }
  const drawPay=['Jacks or better · 1','Two pair · 2','Trips · 3','Straight · 4','Flush · 6',
    'Full house · 9','Quads · 25','Straight flush · 50','Royal flush · 250'];
  const drawWin = hand=>hand.label==='Royal flush'?250:hand.category===1 && hand.keys[0]<11?-1:
    [-1,1,2,3,4,6,9,25,50][hand.category];

  // Positive odds are profit per chip. Zero is a push, minus one loses the stake.
  function deal(r,action,picks,rng){
    const {id,player,house,board}=r;
    const roll=()=>rng(6)+1;
    const take=()=>r.deck.splice(rng(r.deck.length),1)[0];
    const cards=n=>range(n).map(take);
    const finish=(odds,detail)=>{
      r.paid=r.stake*(1+odds);
      r.detail=detail;
    };
    const called=(result,odds=1)=>finish(r.call===result?odds:-1,result);
    const showdown=(mine,theirs)=>{
      r.playerName=mine.label;
      r.houseName=theirs.label;
      finish(compare(mine,theirs),'Showdown');
    };
    switch(id){
      case 'roulette': {
        const n=wheel[rng(37)],color=rouletteColor(n);
        r.faces=[n];
        const number=r.call==='Number';
        const win=number?n===r.number:n!==0 && [color,n%2?'Odd':'Even'].includes(r.call);
        finish(win?(number?35:1):-1,color+' '+n);
        break;
      }
      case 'wheel': {
        const i=rng(12);r.faces=[i];
        called(i%2?'Emerald':'Ivory');
        break;
      }
      case 'coin': called(rng(2)?'Heads':'Tails'); break;
      case 'numbers': {
        const balls=range(12).map(i=>i+1);
        r.faces=[1,2,3].map(()=>balls.splice(rng(balls.length),1)[0]);
        const matches=r.faces.filter(n=>r.picks.includes(n)).length;
        finish([-1,-1,5,50][matches],matches+(matches===1?' match':' matches'));
        break;
      }
      case 'slots': {
        r.faces=range(3).map(()=>rng(slots.length));
        const unique=new Set(r.faces).size;
        if(unique===1)finish(r.faces[0]===5?75:9,'Three alike');
        else if(unique===2)finish(0,'Pair');
        else finish(-1,'No match');
        break;
      }
      case 'blackjack': {
        if(action==='play'){
          player.push(...cards(2));house.push(...cards(2));
          if(bj(player)===21 || bj(house)===21)finish(bj(player)===bj(house)?0:bj(player)===21?1.5:-1,'Blackjack');
          break;
        }
        if(action==='hit'){
          player.push(take());
          if(bj(player)>21)finish(-1,'Bust');
          if(bj(player)!==21)break;
        }
        while(bj(house)<17)house.push(take());
        if(bj(house)>21)finish(1,'Dealer bust');
        else finish(Math.sign(bj(player)-bj(house)),bj(player)+' vs '+bj(house));
        break;
      }
      case 'baccarat': {
        player.push(...cards(2));house.push(...cards(2));
        const p=baccarat(player),b=baccarat(house);
        if(Math.max(p,b)<8){
          if(p<6)player.push(take());
          const third=pip(player[2]);
          if(player.length===2?b<6:b<=2 || b===3 && third!==8 || b===4 && third>=2 && third<=7 ||
             b===5 && third>=4 && third<=7 || b===6 && (third===6||third===7))house.push(take());
        }
        const diff=baccarat(player)-baccarat(house);
        if(!diff && r.call!=='Tie')finish(0,'Tie');
        else called(diff===0?'Tie':diff>0?'Player':'Banker',diff===0?8:1);
        break;
      }
      case 'high':
      case 'war': {
        player.push(take());house.push(take());
        if(id==='war' && rank(player[0])===rank(house[0])){player.push(take());house.push(take());}
        finish(Math.sign(rank(player.at(-1))-rank(house.at(-1))),player.length>1?'Tie-break':'High card');
        break;
      }
      case 'color': player.push(take());called(suit(player[0])<2?'Red':'Black');break;
      case 'higher': {
        player.push(take());
        if(action==='play')break;
        const diff=rank(player[1])-rank(player[0]);
        r.call=action==='higher'?'Higher':'Lower';
        if(!diff)finish(0,'Same rank');
        else called(diff>0?'Higher':'Lower');
        break;
      }
      case 'draw': {
        if(action==='play'){player.push(...cards(5));break;}
        for(let i=0;i<5;i++)if(!picks.includes(i))player[i]=take();
        const hand=poker(player);
        finish(drawWin(hand),hand.label);
        break;
      }
      case 'holdem':
      case 'omaha': {
        if(action==='play'){
          const n=id==='omaha'?4:2;
          player.push(...cards(n));house.push(...cards(n));break;
        }
        board.push(...cards(board.length?1:3));
        if(board.length===5)showdown(best(player,board,id==='omaha'),best(house,board,id==='omaha'));
        break;
      }
      case 'three': player.push(...cards(3));house.push(...cards(3));showdown(poker(player),poker(house));break;
      case 'stud': {
        if(action==='play'){player.push(...cards(5));house.push(...cards(5));break;}
        if(action==='fold'){finish(-.5,'Folded');break;}
        const dealer=poker(house);
        if(!dealer.category && (dealer.keys[0]!==14||dealer.keys[1]!==13))finish(1,'Dealer did not qualify');
        else showdown(poker(player),dealer);
        break;
      }
      case 'pai': {
        if(action==='play'){player.push(...cards(7));house.push(...cards(7));break;}
        const mine=split(player,picks);
        if(!mine.legal)throw Error('Your five-card hand must outrank your two low cards.');
        const theirs=dealerSplit(house);
        const win=side=>compare(poker(mine[side]),poker(theirs[side]))>0;
        const low=win('low'),high=win('high');
        r.player=[...mine.low,...mine.high];r.house=[...theirs.low,...theirs.high];
        finish(Number(low)+Number(high)-1,'Low '+(low?'won':'lost')+' · High '+(high?'won':'lost'));
        break;
      }
      case 'duel':
      case 'parity':
      case 'seven':
      case 'craps':
      case 'sicbo': {
        r.faces=range(id==='sicbo'?3:2).map(roll);
        const total=sum(r.faces);
        if(id==='duel')finish(Math.sign(r.faces[0]-r.faces[1]),'You '+r.faces[0]+' · House '+r.faces[1]);
        if(id==='parity')called(total%2?'Odd':'Even');
        if(id==='seven'){
          if(total===7)finish(0,'Seven');else called(total<7?'Under 7':'Over 7');
        }
        if(id==='sicbo'){
          const triple=new Set(r.faces).size===1;
          called(triple?'Triple':total<=10?'Small':'Big',triple?30:1);
        }
        if(id==='craps'){
          if(r.point){
            if(total===7)finish(-1,'Seven out');
            if(total===r.point)finish(1,'Point made');
          }else if([7,11].includes(total))finish(1,'Natural');
          else if([2,3,12].includes(total))finish(-1,'Craps');
          else r.point=total;
        }
        break;
      }
      default: throw Error('Choose a table.');
    }
  }

  const nextActions = {
    blackjack:['hit','stand'], higher:['higher','lower'], draw:['draw'], holdem:['street'],
    omaha:['street'], pai:['split'], stud:['show','fold'], craps:['roll']
  };
  const fresh=()=>({chips:1000,rounds:{}});
  function advance(bank,{id,action='play',stake,picks=[],number=0},rng=random){
    const g=game(id),before=bank.rounds[id];
    if(!g||!Array.isArray(picks)||new Set(picks).size!==picks.length)throw Error('Check your picks.');
    const playing=action==='play';
    if(playing){
      if(before||!stakes.includes(stake)||stake>bank.chips)throw Error('Choose an available bet.');
      if(picks.length!==(id==='numbers'?3:g.choices.length?1:0) ||
        picks.some(p=>!Number.isInteger(p)||p<0||p>=g.choices.length))throw Error('Check your picks.');
      if(!wheel.includes(number))throw Error('Choose a number from 0 to 36.');
    }else if(!before||!nextActions[id]?.includes(action)||
      picks.some(p=>!Number.isInteger(p)||p<0||p>=before.player.length))throw Error('Choose a valid move.');
    const round=playing?{
      id,stake,player:[],house:[],board:[],deck:g.type==='cards'?range(52):[],faces:[],
      call:g.choices[picks[0]]||'',picks:picks.map(i=>i+1),number
    }:structuredClone(before);
    deal(round,action,picks,rng);
    const chips=bank.chips-(playing?stake:0)+(round.paid||0);
    const rounds={...bank.rounds};
    if(round.paid===undefined)rounds[id]=round;
    else delete rounds[id];
    return {bank:{chips,rounds},round};
  }
  return {games,groups,game,stakes,range,slots,rank,suit,sum,rankLabel,bj,baccarat,wheel,rouletteColor,
    drawPay,drawWin,poker,compare,best,split,advance,fresh,nextActions};
})();

// Fixed composition keeps the keyboard order stable across camera sizes.
// Positions are percentages inside each salon. Start at the rear and sweep
// clockwise around its landmark. Use a longer loop on a narrow screen.
export const casinoPlan=[
  [[43,12,40,13],[82,30,80,36],[74,76,74,79],[35,82,24,85],[15,47,20,46]],
  [[27,21,23,14],[66,12,73,18],[85,46,80,53],[72,83,73,86],[34,82,23,81],[15,49,20,46]],
  [[32,15,25,19],[70,21,75,13],[85,55,80,46],[63,86,77,81],[26,78,25,86],[15,44,20,52]],
  [[56,14,58,13],[85,48,80,43],[65,86,73,85],[24,76,25,76],[17,33,20,39]]
];

// Draw in local coordinates without paint-server IDs so a table can appear twice.
export function casinoEmblem(id) {
  const ink='#100e28',blue='#285aff',sky='#50edff',mint='#25f6b2',red='#ff3656',
    rose='#ff4ab3',gold='#ffc04a',cream='#fff4ae',ivory='#fffdf2',violet='#9b59ff';
  const paint=(f,s,w)=>`fill="${f}"${s?` stroke="${s}" stroke-width="${w}"`:''}`;
  const p=(d,f,s,w=2)=>`<path d="${d}" ${paint(f,s,w)}/>`;
  const line=(d,s,w)=>p(d,'none',s,w);
  const dot=(x,y,r,f,s,w=2)=>`<circle cx="${x}" cy="${y}" r="${r}" ${paint(f,s,w)}/>`;
  const box=(x,y,w,h,r,f,s,t=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${paint(f,s,t)}/>`;
  const at=(x,y,a,z,art)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${z})">${art}</g>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const mirror=art=>art+`<g transform="translate(64 0) scale(-1 1)">${art}</g>`;
  const glint=(x,y,z=1)=>at(x,y,0,z,p('M0-8 2-2 7 0 2 2 0 8-2 2-7 0-2-2Z',ivory));
  const gem=(x,y,r,f,s)=>dot(x,y,r,s,ink,1.6)+dot(x-r*.13,y-r*.23,r*.78,f)+dot(x-r*.33,y-r*.48,r*.25,ivory);
  const star='M0-24 6-8 24-7 10 4 15 21 0 11-15 21-10 4-24-7-6-8Z';
  const spade='M0-15C-4-9-15-4-14 4Q-12 14-3 8L-6 15H6L3 8Q12 14 14 4C15-4 4-9 0-15Z';
  const heart='M0 15C-31-6-9-22 0-10 9-22 31-6 0 15Z';
  const diamond='M0-16 12 0 0 16-12 0Z';
  const seven='M-11-16H12V-10Q1 3 1 16H-9Q-7 2 4-9H-5L-6-5H-12Z';
  const ace=line('M-5 6 0-6 5 6M-3 2H3',ink,3);
  const card=(face,f=ivory,rim='#acd7f6')=>box(-16,-21,32,45,4,rim,ink,3)+
    box(-16,-23,32,44,4,f,ink,2.4)+line('M-12 16V-18H11',rim,1.6)+face;
  const wheelBase=(r,f)=>dot(32,34,r,'#a64d23',ink,3)+dot(32,31,r,gold,cream,2)+dot(32,31,r-3,f,ink,1.8);
  const die=(x,y,a,z,n,f,edge,pip=ivory)=>{
    const points=n===1?[[0,0]]:n===2?[[-6,-6],[6,6]]:n===3?[[-7,-7],[0,0],[7,7]]:
      [[-7,-7],[7,7],[-7,7],[7,-7],...(n===5?[[0,0]]:[])];
    return at(x,y,a,z,box(-16,-13,32,31,6,edge,ink,3)+box(-16,-17,32,30,6,f,ink,2.5)+
      line('M-13-9Q-13-14-8-14H9',ivory,1.7)+
      points.map(([u,v])=>dot(u,v-1,n===1?5:3,pip)).join(''));
  };
  function draw() {
    switch (id) {
      case 'roulette':
        return wheelBase(27,ink)+repeat(17,i=>at(32,31,i*360/17,1,
          p('M-4-23A23 23 0 0 1 4-23L2-13H-2Z',!i?mint:i%2?red:'#252039',gold,.8)))+
          dot(32,31,13,'#6d1a25',cream,2)+
          at(32,31,25,1,line('M-10 0H10M0-10V10',gold,4)+dot(0,0,5,cream,ink,1.4))+
          gem(13,23,5,ivory,'#91a4ce')+glint(48,10);
      case 'slots':
        return line('M44 44H56V21',ink,9)+line('M44 44H56V21',gold,5)+gem(56,17,6,red,'#ab123b')+
          p('M5 54V21Q5 8 27 6Q49 8 49 21V54Z','#6125ad',ink,3)+
          line('M6 22Q9 6 27 7Q45 6 48 22',rose,3)+
          repeat(5,i=>dot(11+8*i,12+Math.abs(i-2)*3,2.2,cream))+
          box(3,21,48,24,4,gold,ink,2.5)+repeat(3,i=>box(6+i*14,24,14,18,1.5,ivory,ink,1.4)+
            at(13+i*14,33,0,.44,p(seven,'#ec1052')))+box(3,51,48,6,2,rose,ink)+line('M13 48H41',cream,2)+glint(28,10,.8);
      case 'wheel':
        return at(0,3,0,1,wheelBase(24,'#008d73')+repeat(6,i=>at(32,31,60*i,1,
          p('M0 0V-20A20 20 0 0 1 10-17.32Z',ivory)+dot(0,-23,1.6,cream))))+
          gem(32,34,7,gold,'#cf6218')+p('M23 4H41L32 22Z',red,ink,2.5)+line('M27 7H36',cream,2)+glint(13,18,.8);
      case 'numbers': {
        const ball=(x,y,a,f,edge,glyph)=>at(x,y,a,1,gem(0,0,16,f,edge)+dot(1,2,10,ivory)+
          line(glyph,ink,3.4)+line('M-11-7Q-9-11-3-12',ivory,2.3));
        return ball(19,22,-22,rose,'#bb075d','M-2-2 1-4V8')+
          ball(45,22,20,sky,blue,'M-3-4H5L-1 8')+
          ball(32,43,-8,gold,'#e56b0b','M-3-2Q1-7 5-2Q6 1 1 2H0Q6 2 5 6Q2 10-3 7')+glint(51,42,.85);
      }
      case 'coin':
        return at(32,32,20,1,p('M-20 0A20 27 0 0 1 0-27H6A20 27 0 0 1 6 27H0Z','#e57819',ink,3)+
          line('M16-16H21M20-8H24M21 0H25M20 8H24M16 16H21',cream,1.7)+
          '<g transform="scale(.78 1)">'+dot(0,0,27,gold,cream,2)+dot(0,0,21,'#ed8a11','#9e4310',2)+
          dot(0,1,19,gold)+at(0,1,0,.69,p(star,'#a54b12'))+at(0,-2,0,.67,p(star,cream))+
          line('M-24-3Q-22-20-7-23',ivory,3)+'</g>')+glint(24,11)+glint(48,34,.7);
      case 'blackjack':
        return at(23,31,-14,.98,card(at(-7,-12,0,.9,line('M-4-5V5M4-5-3 0 4 5',red,3))+at(0,4,0,.81,p(heart,red))))+
          at(41,34,13,1,card(at(-8,-13,0,.8,ace)+at(2,4,0,.79,p(spade,ink))))+glint(53,12,.75);
      case 'baccarat':
        return p('M5 13 19 23 32 5 45 23 59 13 52 40 32 59 12 40Z',gold,ink,3)+
          p('M12 24 22 29 32 14 42 29 52 24 47 40 32 54 17 40Z','#a60044',ink,1.8)+
          p('M12 24 22 29 32 14 42 29 52 24 47 34 17 34Z',red)+
          mirror(gem(6,13,4,rose,'#bc1757'))+gem(32,8,5,sky,blue)+
          line('M37 36A7 7 0 1 1 38 32Q39 39 28 46',ink,8)+line('M37 36A7 7 0 1 1 38 32Q39 39 28 46',ivory,5)+glint(18,21,.75);
      case 'war':
        return mirror(at(32,32,-45,1,p('M-5 20V-24L0-38 5-24V20Z','#99c9ff',ink,2.6)+
          p('M0-34V18H-4V-23Z',ivory)+line('M0 18V32',ink,9)+line('M0 18V32',red,5)+
          box(-11,15,22,6,2,gold,ink)+dot(0,32,4,gold,ink)))+
          at(6.4,6.4,0,.8,p('M32 11Q39 17 48 17V31Q48 44 32 53Q16 44 16 31V17Q25 17 32 11Z',gold,ink,2.6)+
          p('M32 16 43 21V32Q43 40 32 47Q21 40 21 32V21Z','#a60030')+
          p('M32 16V47Q21 40 21 32V21Z',red)+at(32,31,0,.6,p(diamond,cream)))+glint(13,11,.7);
      case 'high':
        return mirror(p('M26 44Q5 42 3 9L26 19Z',sky,ink,2.5)+
          p('M5 13 25 21V26Z',ivory)+p('M7 24 25 32 25 36 11 31Z',blue))+
          at(32,33,0,1,card(at(0,-4,0,1.85,ace)+at(0,12,0,.31,p(spade,ink)),ivory,sky))+glint(18,12);
      case 'higher':
        return at(32,32,13,.94,card(p(diamond,gold),ink,cream))+
          p('M3 23 18 4 33 23H25V45H11V23Z',mint,ink,3)+p('M18 9 8 21H18V41H22V20H18Z',ivory)+
          p('M31 41 46 60 61 41H53V19H39V41Z',red,ink,3)+p('M42 22H46V54L36 43H42Z','#ffadc0');
      case 'color':
        return at(24,25,-16,1.18,p(heart,red,ink,2.4)+line('M-10-5Q-9-11-4-9','#ffccd7',2.5))+
          at(42,38,14,1.3,p(spade,ink,ivory,2.5)+p('M0-11V4Q-7 8-10 4Q-12 1 0-11Z','#3c4885'))+glint(52,12);
      case 'draw':
        return repeat(5,i=>{
          const a=(i-2)*17;
          const f=[sky,mint,gold,red,violet][i];
          return at(32,52,a,1,at(0,-21,0,.71,card(
            at(-8,-13,0,.29,p(diamond,ivory))+at(1,1,0,.76,p(spade,ivory)),f,cream)));
        })+glint(54,18)+glint(13,13,.7);
      case 'holdem':
        return p('M12 41 19 13Q20 7 26 9L32 12 38 9Q44 7 45 13L52 41Z','#d06522',ink,3)+
          p('M17 34 22 13 32 17 42 13 47 34Z',gold)+line('M21 23 23 15 30 18',cream,2.5)+
          p('M14 30Q32 37 50 30L52 40H12Z',red,ink)+
          p('M3 31Q32 50 61 31 60 54 32 54 4 54 3 31Z',gold,ink,3)+
          line('M6 36Q32 52 58 36',cream,2.5)+at(32,37,0,.66,p(star,sky,ink,4)+p('M0-18V0L-17-5H-4Z',ivory))+
          glint(43,12,.8);
      case 'omaha':
        return mirror(at(17,27,-23,.62,card(at(-6,-10,0,.46,p(diamond,ink)),mint,ivory))+
          at(24,20,-10,.62,card(at(-6,-10,0,.46,p(heart,red)),ivory,sky)))+
          dot(32,41,19,'#360b77',ink,3)+dot(32,39,18,violet,cream,1.6)+
          repeat(8,i=>at(32,39,45*i,1,box(-3,-17,6,5,.5,ivory)))+
          dot(32,39,12,ink,cream,1.5)+p('M21 36 26 31H38L43 36 32 48Z',sky)+
          p('M21 36 26 31 29 36H35L38 31 43 36Z',ivory)+p('M29 36H35L32 48Z',blue)+glint(47,28,.7);
      case 'three':
        return mirror(at(18.5,35,-23,.72,card(at(-3,0,0,.97,p(diamond,ink)),gold,cream)))+
          at(32,28,0,.87,card(at(0,0,0,.85,p(heart,red))))+
          at(32,50,0,1,p('M-12-5H12L0 11Z','#ab123b',ink,2)+
            p('M-12-5-7-10H7L12-5Z',rose,ink,1.6)+p('M-5-5H5L0 9Z',red)+line('M-6-8H1',cream,2));
      case 'stud':
        return dot(32,34,24,'#ff8771',ink,3)+dot(32,30,19,gold)+
          p('M10 40Q21 34 35 41T54 39Q51 56 32 58Q16 57 10 40Z',sky,ink,2)+
          line('M23 47H39M29 52H37',ivory,2.5)+
          p('M25 44Q37 29 27 18L30 16Q43 28 35 44Z','#9e3518',ink,2)+
          p('M28 19Q8 23 8 34Q2 25 13 17L4 18Q10 7 23 12L19 4Q30 4 31 13Q46 3 53 11L36 16Q53 15 56 30Q43 22 32 20L22 33Q18 26 28 19Z',mint,ink,2.5)+
          p('M6 17 28 15 23 8 31 14 46 10 32 17 21 17Z',cream)+gem(29,20,4,gold,'#773620')+glint(47,34,.75);
      case 'pai':
        return p('M21 5H43L59 21V43L43 59H21L5 43V21Z','#ca244c',ink,3)+
          p('M22 8H42L56 22V42L42 56H22L8 42V22Z','none',gold,2.5)+
          repeat(8,i=>at(32,32,i*45,1,line('M-4-24H4',cream,2.5)))+
          dot(32,32,20,ink,cream,2)+at(32,32,28,1,
            p('M0-19A19 19 0 0 1 0 19A9.5 9.5 0 0 1 0 0A9.5 9.5 0 0 0 0-19Z',mint)+
            dot(0,-10,4,mint)+dot(0,10,4,ink))+glint(14,15,.85);
      case 'craps':
        return die(22,23,-19,.95,5,red,'#84133b')+die(42,41,17,.97,2,red,'#84133b')+glint(45,12,.8);
      case 'sicbo':
        return gem(32,9,6,gold,'#aa5218')+p('M6 47 10 29A22 19 0 0 1 54 29L58 47Z','#11507b',ink,3)+
          line('M10 40 13 28Q16 14 31 14Q49 14 51 28L54 40',sky,2)+
          die(32,27,0,.58,1,ivory,gold,red)+die(20,41,-8,.59,4,ivory,gold,'#c52238')+
          die(44,41,8,.59,3,ivory,gold,ink)+
          box(4,49,56,8,3,'#d97418',ink,2.5)+line('M8 51H56',cream,3)+glint(14,19,.85);
      case 'duel':
        return die(18,27,-15,.82,4,blue,'#211789')+die(46,37,15,.82,3,rose,'#a21b5f')+
          p('M44 3 18 35H29L20 61 47 27H36Z',gold,ink,2.6)+p('M37 14 23 33H33L27 49 42 30H32Z',ivory);
      case 'seven':
        return at(32,32,0,1,
          p('M-14-19 0-29 14-19Z',mint,ink,2.4)+p('M-14 19 0 29 14 19Z',red,ink,2.4)+
          p('M-13-13-20-6-28-6-17-17ZM-22 0H-16L-23 7H-29ZM10 13 20 4H28L17 17ZM18-2H24L29-8H23Z',cream,ink,1.5)+
          at(0,0,0,1,p(seven,red,ink,4))+at(0,-2,0,1,p(seven,gold,ink,1.6))+
          line('M-9-13H8M1-5Q-5 4-5 10',cream,2.5))+glint(44,17,.8);
      case 'parity':
        return at(32,32,45,1,box(-21,-21,42,42,8,ink,cream,2.6)+
          p('M-19-12Q-19-19-12-19H-2V19H-12Q-19 19-19 12Z',violet)+
          p('M2-19H12Q19-19 19-12V12Q19 19 12 19H2Z',sky)+
          line('M-16-12Q-16-16-12-16H-6M5-16H13',ivory,2)+
          dot(-10,0,5,ivory)+dot(10,-8,4,ink)+dot(10,8,4,ink))+glint(49,15,.8);
      default: return at(32,32,0,1,p(star,gold,ink,3))+glint(30,27);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${draw()}</svg>`;
}

// Vector engraving for the deck. The corners are indexed from both ends.
function casinoBack(){
  return '<svg viewBox="0 0 100 140" aria-hidden="true" focusable="false">'+
    '<rect x="5" y="5" width="90" height="130" rx="5" fill="none" stroke="#f3ca80" stroke-width="2"/>'+
    '<path d="M50 11 89 70 50 129 11 70ZM50 24 81 70 50 116 19 70Z" fill="#152548" stroke="#e0b56c" stroke-width="1.5"/>'+
    [0,180].map(a=>'<g transform="rotate('+a+' 50 70)" fill="#ffd580"><path d="M10 10H38L32 18H18V33L10 42ZM90 10H62L68 18H82V33L90 42Z"/><path d="M50 15 54 25 50 35 46 25Z"/></g>').join('')+
    '<g transform="translate(50 70)"><circle r="27" fill="#192c4a" stroke="#f5bb6e" stroke-width="2"/>'+
    '<ellipse rx="40" ry="13" transform="rotate(-33)" fill="none" stroke="#ffe3a0" stroke-width="2"/>'+
    '<path fill="#fff1c7" d="M0 -28 6 -6 22 0 6 6 0 28 -6 6 -22 0 -6 -6Z"/><circle r="5" fill="#db3155"/></g></svg>';
}

export function casinoFace(card){
  const n=casinoPlay.rank(card),s=casinoPlay.suit(card),label=casinoPlay.rankLabel(n);
  const ink=s<2?'#bd123b':'#10203a';
  const symbol=[
    'M0 9C-1 6-10 1-10-5Q-8-14 0-7Q8-14 10-5C10 1 1 6 0 9Z',
    'M0-11 8 0 0 11-8 0Z',
    'M-2 2 Q-8 9-11 2 Q-13-5-5-5 C-10-14 10-14 5-5 Q13-5 11 2 Q8 9 2 2 L5 10 H-5Z',
    'M0-11C-2-8-10-4-10 1Q-9 9-2 4L-5 10H5L2 4Q9 9 10 1C10-4 2-8 0-11Z'
  ][s];
  const pip=(x,y,k=1)=>'<path fill="'+ink+'" d="'+symbol+'" transform="translate('+x+' '+y+') scale('+k+')"/>';
  const mirror=art=>art+'<g transform="rotate(180 50 70)">'+art+'</g>';
  const index='<text x="15.5" y="31" text-anchor="middle" font-family="Barlow,Arial,sans-serif" font-weight="800" font-size="'+(n===10?28:33)+'" fill="'+ink+'">'+label+'</text>'+pip(15,44,.85);
  let design='';
  if(n===14){
    design='<g fill="none" stroke="#c49a55"><circle cx="50" cy="70" r="31"/><ellipse cx="50" cy="70" rx="40" ry="16" transform="rotate(-32 50 70)" stroke-width="2.5"/></g>'+pip(50,70,2.47);
  }else if(n>10){
    // Double-ended orbital court, with a visor, a diadem or a crown.
    const trim='#dfaa50',jacket=s<2?'#182748':'#a81239';
    const head=n===11?'<path fill="#173656" d="M35 36Q43 24 65 32L62 47Q41 51 35 36Z"/><path d="M40 36 57 33" stroke="#63e7e2" stroke-width="3"/>':
      '<path fill="#46233a" d="M36 36 46 35 45 38H39ZM51 35 61 36 57 38H52ZM44 46H53L48 49Z"/>'+
      (n===13?'<path fill="#4e2130" d="M33 37 43 48H55L64 37 60 53 49 62 37 54Z"/>':'<path fill="'+jacket+'" d="M40 43 48 41 56 43 49 45Z"/>');
    const crown=n===11?'M30 32Q45 5 65 28L69 33Z':n===12?'M32 31 29 19 40 23 49 10 57 23 68 19 64 31Z':'M32 30 27 12 40 21 49 9 58 21 71 12 65 30Z';
    design='<rect x="25" y="8" width="50" height="124" rx="3" fill="'+ink+'"/>'+
      mirror('<path fill="'+jacket+'" d="M19 72V55L48 45 81 55V72Z"/><path fill="'+trim+'" d="M19 53 48 66 81 53V61L48 75 19 61Z"/>'+
        '<path fill="#ffddae" d="M32 26H65L60 48 49 56 37 48Z"/>'+head+
        '<path d="'+crown+'" fill="'+trim+'" stroke="#5b3720"/><path fill="#ffe7a0" d="M44 24 49 18 54 24 49 29Z"/>')+
      '<circle cx="50" cy="70" r="13" fill="#fffae3" stroke="'+trim+'" stroke-width="2"/>'+pip(50,70,.83);
  }else{
    const count=n<=3?n:n<=5?2:n<=8?3:4;
    for(let i=0;i<count;i++){
      const y=count===1?70:29+82*i/(count-1);
      for(const x of n<=3?[50]:[36,64])design+=pip(x,y,(y>70?-1:1)*(n<=3?1.65:1.03));
    }
    if(n===5||n===9)design+=pip(50,70);
    if(n===7||n===8||n===10)design+=pip(50,n===10?42:49);
    if(n===8||n===10)design+=pip(50,n===10?98:91,-1);
  }
  return '<svg viewBox="0 0 100 140" aria-hidden="true" focusable="false">'+design+mirror(index)+'</svg>';
}

// The next move is already committed. Only visible cards and positions drive
// the presentation. A hidden dealer card never needs a face ID in the DOM.
export function casinoDealPlan(before,after,opening){
  const changes=[],positions=new Map(before.filter(a=>a.face!=null).map(a=>[a.face,a]));
  for(const a of after){
    const old=before.find(b=>b.row===a.row&&b.i===a.i);
    const same=a.face==null?(old?.face===null?old:null):positions.get(a.face);
    const mode=same?'keep':old?.face===null?'turn':old?'replace':'deal';
    changes.push({...a,mode,source:same||old});
  }
  // Alternate seats on the initial pass. For later streets burn through
  // new community cards before exposing opponents' hole cards.
  const priority=a=>opening?a.i*2+Number(a.row==='house'):
    (a.row==='house'?30:a.row==='board'?10:0)+a.i;
  changes.sort((a,b)=>priority(a)-priority(b));
  const moving=changes.filter(a=>a.mode!=='keep');
  const gap=moving.length<4?126:moving.length<8?98:68;
  let at=opening?104:12,openingHouse=false;
  for(const a of moving){
    if(!opening&&!openingHouse&&a.row==='house'&&at>12){at+=175;openingHouse=true;}
    a.delay=at+(a.mode==='replace'?132:0);
    a.duration=a.mode==='turn'?335:374;
    at+=gap;
  }
  return changes;
}


// One short, cached PCM clip per cue and timing. A spin uses one scheduled
// source regardless of the number of pegs. No audio work before a gesture.
function casinoFoley(){
  let ctx,output,variation=0;
  const cache=new Map(),voices=new Set();
  const lengths={swoosh:.26,land:.13,flip:.27,chip:.135,pay:.37,dice:.85,
    roulette:1.30,wheel:1.25,reels:1.18,stop:.17,coin:.88,ball:.19,win:.54,push:.34,loss:.26};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const rate=32000,turn=2*Math.PI;
  function unlock(){
    stationSound.unlock();
    const bus=stationSound.effects();
    if(bus){ctx=bus.ctx;output=bus.output;}
  }
  function clip(name,d){
    const key=name+':'+d;
    if(cache.has(key))return cache.get(key);
    const buffer=ctx.createBuffer(1,Math.ceil((d+.14)*rate),rate);
    const a=buffer.getChannelData(0);
    let seed=52473;
    // Damped modes give ceramic, wood and metal different pitches and tails.
    function ring(t,len,hz,level,drop=0){
      const first=Math.round(t*rate),n=Math.min(Math.ceil(len*rate),a.length-first);
      const fade=Math.exp(-6/(len*rate)),w=turn*hz/rate;
      let p=0;
      for(let i=0;i<n;i++){
        a[first+i]+=level*Math.min(1,i/13)*Math.sin(p);
        p+=w*(1-drop*i/n);level*=fade;
      }
    }
    // Swept bandpass noise models paper friction, felt and impact transients.
    function rub(t,len,from,to,gain,peak=.055){
      const first=Math.round(t*rate),n=Math.min(Math.ceil(len*rate),a.length-first);
      const f=2*Math.sin(Math.PI*from/rate),df=(2*Math.sin(Math.PI*to/rate)-f)/n;
      let low=0,band=0;
      for(let i=0;i<n;i++){
        seed=(Math.imul(seed,1664525)+1013904223)|0;
        const u=i/n,k=f+df*i;
        low+=k*band;band+=k*(seed/2147483648-low-.78*band);
        const x=u<peak?u/peak:(1-u)/(1-peak);
        a[first+i]+=band*gain*x*x*(3-2*x);
      }
    }
    function felt(t,v){
      ring(t,.109,192,.28*v,.53);ring(t,.048,537,.13*v,.37);
      rub(t,.036,2200,530,.34*v);rub(t+.009,.089,1050,260,.18*v);
    }
    function ceramic(t,v,k){
      rub(t,.021,5200,1600,.34*v);
      ring(t,.061,1053*k,.31*v);ring(t,.085,2321*k,.25*v);
      ring(t,.043,3716*k,.13*v);ring(t,.07,324*k,.23*v,.14);
    }
    function edge(t,v){
      rub(t,.016,5750,2300,.52*v);
      ring(t,.032,880,.23*v,.69);ring(t+.003,.021,1720,.13*v,.56);
    }
    function metal(t,v,k){
      for(const [h,q] of [[1331,.26],[2197,.33],[3643,.13],[4871,.07]])ring(t,.19,h*k,q*v);
    }
    let volume=.115;
    switch(name){
      case 'swoosh':
        rub(0,d*.82,1070,490,.39,.51);
        rub(d*.13,d*.86,3860,1220,.18,.51);
        rub(d*.42,d*.38,5650,2480,.065,.21);
        edge(.002,.32);volume=.082;break;
      case 'land':
        edge(0,.8);felt(.004,1);rub(.014,.061,3400,890,.14);
        break;
      case 'flip':
        rub(0,d*.57,650,3290,.24,.66);
        ring(d*.37,.075,437,.23,.61);edge(d*.42,.87);
        rub(d*.47,d*.49,3990,660,.28,.29);felt(d*.89,.86);
        break;
      case 'chip':
        ceramic(0,1,1);ceramic(.018,.52,1.19);felt(.023,.57);break;
      case 'pay':
        rub(0,d,670,1360,.13,.43);
        [.03,.16,.33,.42,.64,.73,.91].forEach((u,i)=>ceramic(d*u,.65+i%3*.17,.87+(i*5%7)*.061));
        felt(d,.6);volume=.126;break;
      case 'dice':
        rub(0,d*.68,710,1210,.11,.46);
        [.017,.128,.264,.382,.557,.69,.815,.907,.972].forEach((u,i)=>{
          const t=d*u,v=(1-u*.57)*(i%2?.72:1),k=i%2?.91:1.16;
          rub(t,.022,3900,1170,.41*v);
          ring(t,.067,773*k,.42*v,.22);ring(t,.034,1785*k,.23*v,.26);felt(t,.54*v);
        });
        volume=.137;break;
      case 'roulette':case 'wheel':{
        const wheel=name==='wheel',count=Math.max(4,Math.round(d*(wheel?14:26)));
        rub(0,d,wheel?640:1360,290,.096,.28);
        for(let i=0;i<count;i++){
          // Invert a slowing angular trajectory to find each crossing.
          const x=i/count,t=d*(1-Math.pow(1-x,.56));
          const v=.57+.20*x+.1*(i%3);
          rub(t,.012,wheel?1900:4050,950,.34*v);
          ring(t,.037,wheel?736:1637,.32*v,.42);
          ring(t,.049,wheel?322:854,.23*v,.21);
        }
        if(wheel){felt(d,.92);edge(d,.33);}
        else{ceramic(d-.04,.46,.84);ceramic(d,.74,.83);felt(d,.52);}
        break;
      }
      case 'reels':
        rub(0,d,1340,437,.17,.19);
        for(let i=0,t=0;t<d;i++,t+=.037+.024*t/d){
          rub(t,.018,2410,640,.092);ring(t,.046,i%2?411:338,.11,.19);
        }
        volume=.064;break;
      case 'stop':
        felt(0,1);ring(.003,.069,484,.47,.21);edge(.008,.69);ceramic(.035,.47,.83);
        break;
      case 'coin':
        edge(0,.57);metal(.005,.83,1.16);
        for(let t=.055;t<d*.85;t+=.062+.044*t/d)rub(t,.049,4150,1770,.093,.35);
        metal(d*.88,.78,1);metal(d,.55,1.02);felt(d,.75);break;
      case 'ball':
        rub(0,.076,720,1160,.16,.31);ring(.024,.095,607,.51,.48);
        felt(.026,.74);ring(.096,.071,859,.21,.35);volume=.098;break;
      case 'win':case 'push':{
        const notes=name==='win'?[523.25,659.26,880]:[440,554.37];
        notes.forEach((hz,i)=>{
          const t=.068*i;
          ring(t,.378,hz,.26);ring(t,.22,hz*2.008,.065);ring(t,.33,hz*.5,.11);
        });
        volume=name==='win'?.085:.061;break;
      }
      case 'loss':
        rub(0,d,1190,280,.24,.17);ring(.012,.187,181,.19,.18);
        volume=.045;break;
    }
    let max=1e-5;
    for(let i=0;i<a.length;i++)max=Math.max(max,Math.abs(a[i]));
    const norm=volume/max;
    for(let i=0;i<a.length;i++)a[i]*=norm*Math.min(1,(a.length-1-i)/72);
    if(cache.size>=32)cache.delete(cache.keys().next().value);
    cache.set(key,buffer);
    return buffer;
  }
  function play(name,delaySeconds=0,pan=0,durationSeconds=0){
    if(!ctx||!output||!stationSound.ready()||voices.size>=48||!Object.hasOwn(lengths,name))return;
    try{
      const d=durationSeconds>0?clamp(Math.round(durationSeconds*1000)/1000,.08,5):lengths[name];
      const time=ctx.currentTime+Math.max(0,delaySeconds);
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=clip(name,d);
      // Small independent pitch variations, without using any game RNG.
      if(['chip','land','stop','ball','swoosh'].includes(name))source.playbackRate.value=1+.021*Math.sin(variation++*2.4);
      const spatial=ctx.createStereoPanner?.();
      source.connect(gain);
      if(spatial){
        const to=clamp(pan,-1,1);
        spatial.pan.setValueAtTime(name==='swoosh'?-to*.31:to,time);
        if(name==='swoosh')spatial.pan.linearRampToValueAtTime(to,time+d*.82);
        gain.connect(spatial);spatial.connect(output);
      }else gain.connect(output);
      const voice={source,gain,time};
      source.onended=()=>{
        voices.delete(voice);source.disconnect();gain.disconnect();spatial?.disconnect();
      };
      source.start(time);voices.add(voice);
    }catch{ /* The table stays playable if the audio device is unavailable. */ }
  }
  function stop(){
    if(!ctx)return;
    const t=ctx.currentTime;
    for(const {source,gain,time} of voices){
      if(time>t)source.stop(t);
      else{
        gain.gain.setValueAtTime(1,t);
        gain.gain.linearRampToValueAtTime(0,t+.009);
        source.stop(t+.01);
      }
    }
    voices.clear();
  }
  return {unlock,play,stop};
}


// The table owns one short presentation at a time. Game state is never
// advanced by a timer, a sound callback or an animation event.
function casinoChoreography(root,audio,signal){
  const find=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
  const bounds=node=>node?.getBoundingClientRect();
  const center=(a,b)=>[a.left-b.left+(a.width-b.width)/2,a.top-b.top+(a.height-b.height)/2];
  const hand=()=>all('.cs-hand .cs-card').map(node=>({
    row:node.closest('.cs-hand').dataset.row,
    i:Number(node.dataset.slot),face:node.dataset.face??null,node,rect:bounds(node)
  }));
  function snapshot(){
    const spokes=find('.cs-spokes');
    return {hand:hand(),stack:bounds(find('[data-chip][aria-pressed=true]')),
      old:find('.cs-rail'),wallet:find('.cs-wallet b').textContent,
      index:Number(spokes?.dataset.stop||0),reels:all('.cs-drum').map(n=>Number(n.dataset.stop))};
  }
  const clock=new Set(),effects=[],extras=[];
  let release;
  function later(fn,ms){
    const timer=setTimeout(()=>{clock.delete(timer);fn();},ms);clock.add(timer);
  }
  function stop(){
    for(const t of clock)clearTimeout(t);
    clock.clear();audio.stop();signal(null);
    for(const a of effects.splice(0))a.cancel();
    for(const e of extras.splice(0))e.remove();
    release?.(false);
  }
  function move(el,frames,ms,delay=0,easing='linear'){
    if(!el)return;
    const a=el.animate(frames,{duration:ms,delay,easing,fill:'backwards'});
    effects.push(a);
    return a;
  }
  function loose(node,rect){
    const table=find('.cs-table'),b=bounds(table),el=node.cloneNode(true);
    el.setAttribute('aria-hidden','true');el.inert=true;
    for(const attr of ['data-act','data-chip','data-slot','data-card','data-face','aria-pressed'])el.removeAttribute(attr);
    el.classList.add('cs-loose');
    Object.assign(el.style,{width:rect.width+'px',height:rect.height+'px',
      left:rect.left-b.left-table.clientLeft+'px',top:rect.top-b.top-table.clientTop+'px'});
    table.append(el);extras.push(el);return el;
  }
  function sweep(card,delay){
    const el=loose(card.node,card.rect);
    const felt=bounds(find('.cs-felt'));
    const x=felt.left+felt.width*.12-card.rect.left,y=felt.top-card.rect.top;
    move(el,[{transform:'none',opacity:1},{transform:'translate('+x+'px,'+y+'px) rotate(-27deg) scale(.56)',opacity:0}],228,delay,'ease-in').onfinish=()=>el.remove();
  }
  function deal(before,opening){
    const shoe=bounds(find('.cs-shoe')),felt=bounds(find('.cs-felt'));
    const plan=casinoDealPlan(opening?[]:before.hand,hand(),opening);
    if(opening&&before.hand.length){
      for(const [i,card] of before.hand.entries())sweep(card,6*i);
      audio.play('swoosh',0,.18,.19);
    }
    if(plan.some(c=>c.mode==='replace'))audio.play('swoosh',0,-.34,.17);
    let finish=120;
    for(const entry of plan){
      const {node,mode,rect,face,delay,duration,source}=entry;
      const [dx,dy]=center(mode==='deal'||mode==='replace'?shoe:source.rect,rect);
      const pan=Math.max(-.6,Math.min(.6,(rect.left+rect.width/2-felt.left)/felt.width-.5));
      if(mode==='keep'){
        if(Math.abs(dx)+Math.abs(dy)>1)move(node,[
          {transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}
        ],226,0,'cubic-bezier(.2,.74,.24,1)');
        continue;
      }
      if(mode==='replace')sweep(source,delay-132);
      const turn=mode==='turn',land=delay+duration;
      const pose=(offset,x,y,z,angle,roll,scale=1)=>({
        offset,transform:'translate3d('+x+'px,'+y+'px,'+z+'px) rotateZ('+roll+'deg) rotateY('+
          (face==null?0:angle)+'deg) scale('+scale+')'
      });
      // The leading edge lifts off the shoe. The card levels out on its
      // approach, makes contact at 85%, slides a little, then comes to rest.
      const scale=shoe.width/rect.width;
      const frames=turn?[
        pose(0,dx,dy,0,180,0),pose(.18,dx*.58,dy*.58-3,8,165,-3),
        pose(.49,rect.width*.27,-13,46,88,-7),pose(.8,-2,-1,6,-6,2),pose(1,0,0,0,0,0)
      ]:[
        {...pose(0,dx,dy,1,180,10,scale),visibility:"hidden"},
        {...pose(.08,dx*.96,dy*.96-5,12,180,12,scale),visibility:"visible"},
        pose(.33,dx*.63,dy*.68-22,58,163,-10,.96),
        pose(.57,dx*.24,dy*.24-15,44,71,-8),
        pose(.85,dx*.022,-2,3,-3,2),pose(1,0,0,0,0,0)
      ];
      move(node,frames,duration,delay);
      if(turn)audio.play('flip',delay/1000,pan,.32);
      else{
        audio.play('swoosh',delay/1000,pan,.274);
        audio.play('land',(delay+duration*.85)/1000,pan);
      }
      finish=Math.max(finish,land);
    }
    if(plan.some(p=>p.mode==='deal'||p.mode==='replace'))
      move(find('.cs-shoe'),[{transform:'rotate(10deg)'},{transform:'rotate(7deg) translateY(-4px)'},{transform:'rotate(10deg)'}],286);
    return finish;
  }
  function animatePiece(g,before,opening){
    if(g.type==='cards')return deal(before,opening);
    const stagger=78;
    if(g.type==='dice'){
      const beds=all('.cs-cube-bed');
      beds.forEach((bed,i)=>{
        const side=i%2?1:-1;
        const hops=[[0,-.56,-1.27,0],[.32,.08,.04,6],[.49,.15,-.48,28],[.65,.055,.01,0],
          [.76,-.025,-.145,6],[.86,0,0,0],[.935,.01,-.037,2],[1,0,0,0]];
        move(bed,hops.map(([offset,x,y])=>({offset,transform:'translate('+x*side*100+'%,'+y*100+'%)'})),789,i*stagger);
        move(bed.querySelector('.cs-die'),hops.map(([offset,,,height])=>{
          const p=(1-offset)**1.55;
          return {offset,transform:'translateZ('+height+'px) rotateX('+(-19-p*(580+i*30))+'deg) rotateY('+(-23+side*p*385)+'deg) rotateZ('+(-5+side*p*110)+'deg)'};
        }),789,i*stagger);
      });
      const end=789+stagger*(beds.length-1);
      audio.play('dice',0,0,end/1000);return end;
    }
    if(g.type==='wheel'){
      const spokes=find('.cs-spokes'),slots=g.id==='roulette'?37:12;
      const duration=slots===37?1740:1480;
      const start=(Number(spokes.dataset.stop)-before.index)*360/slots-1080;
      move(spokes,[{transform:'rotate('+start+'deg)'},{transform:'rotate(0deg)'}],duration,0,'cubic-bezier(.22,.52,.18,1)');
      move(find('.cs-ball-path'),[
        {transform:'rotate(1440deg)'},{offset:.77,transform:'rotate(28deg)'},
        {offset:.91,transform:'rotate(-4deg)'},{transform:'rotate(0deg)'}
      ],duration,0,'cubic-bezier(.15,.43,.35,1)');
      move(find('.cs-ball-path ellipse'),[{transform:'translateY(0)'},{offset:.1,transform:'translateY(-12px)'},
        {offset:.72,transform:'translateY(-12px)'},{offset:.84,transform:'translateY(2px)'},{offset:.92,transform:'translateY(-3px)'},{transform:'translateY(0)'}],duration);
      audio.play(g.id,0,0,duration/1000);return duration;
    }
    if(g.type==='reels'){
      audio.play('reels',0,0,1.22);
      all('.cs-drum').forEach((drum,i)=>{
        const end=770+i*243;
        const start=(Number(drum.dataset.stop)-before.reels[i])*60-(3+i)*360;
        const frame=(offset,angle,easing)=>({offset,easing,transform:'translateZ(calc(var(--height)*-.866)) rotateX('+angle+'deg)'});
        move(drum,[frame(0,start,'cubic-bezier(.33,.01,.54,.98)'),frame(.91,7,'ease-out'),frame(.955,-2,'ease-in'),frame(1,0,'linear')],end);
        audio.play('stop',end*.00091,(i-1)*.35);
      });
      return 1256;
    }
    if(g.type==='coin'){
      const flight=[[0,20,-1430,0],[.28,-32,-950,8],[.45,-38,-641,16],[.68,-10,-212,-3],
        [.77,5,-54,0],[.86,-7,28,-6],[.93,2,14,-1],[1,0,19,0]];
      move(find('.cs-coin'),flight.map(([offset,y,a,r])=>({
        offset,transform:'translateY('+y+'%) rotateZ('+r+'deg) rotateX('+a+'deg) rotateY(-13deg)'
      })),949);
      audio.play('coin',0,0,.949);return 949;
    }
    all('.cs-balls span').forEach((ball,i)=>{
      move(ball,[{opacity:0,transform:'translate(68%,-110%) rotate(148deg)'},{opacity:1,offset:.45,transform:'translate(17%,5%) rotate(52deg)'},
        {offset:.67,transform:'translate(7%,-21%) rotate(13deg)'},{offset:.87,transform:'translate(-3%,0) rotate(-4deg)'},{transform:'none'}],498,i*192);
      audio.play('ball',.211+i*.192,(i-1)*.38);
    });
    return 882;
  }
  function play(g,before,opening,round,focusNext){
    const table=find('.cs-table'),wallet=find('.cs-wallet b'),recap=find('.cs-recap'),options=find('.cs-options');
    const chips=wallet.textContent,net=round.paid-round.stake;
    const outcome=round.paid===undefined?null:net>0?'win':net<0?'loss':'push';
    const status=find('.cs-felt [role=status]');
    const pot=find('.cs-pot');
    const deal=find('.cs-deal');
    deal.inert=true;
    table.classList.add('cs-running');status.setAttribute('aria-busy','true');
    // Keep the next action and the final balance from revealing the outcome early.
    const amount=Number(before.wallet.replaceAll(',',''))-(opening?round.stake:0);
    wallet.textContent=amount.toLocaleString('en-US');
    if(recap)recap.hidden=true;
    const previous=before.old.querySelector('.cs-options');
    options.replaceWith(previous);previous.inert=true;
    const hadFocus=document.activeElement;
    release=focus=>{
      release=null;
      deal.inert=false;
      table.classList.remove('cs-running');wallet.textContent=chips;
      if(recap)recap.hidden=false;
      previous.replaceWith(options);status.removeAttribute('aria-busy');
      if(focus&&(document.activeElement===hadFocus||document.activeElement===document.body))focusNext();
    };
    if(opening&&before.stack&&pot){
      const rect=bounds(pot),[x,y]=center(before.stack,rect),k=before.stack.width/rect.width;
      move(pot,[{transform:'translate('+x+'px,'+y+'px) scale('+k+') rotate(-52deg)'},
        {transform:'translate('+(x*.3)+'px,'+(y*.3-24)+'px) scale(1.12) rotate(9deg)',offset:.65},{transform:'none'}],280,0,'ease-out');
      audio.play('chip',.197,-.22);
    }
    signal(g.type==='cards'?'deal':g.type==='dice'?'roll':'spin');
    const end=animatePiece(g,before,opening);
    if(outcome){
      const start=end/1000;
      audio.play(outcome,start+.046,0);
      if(net>=0)audio.play('pay',start+.06,.19);
    }
    later(()=>{
      release?.(true);
      if(!outcome)return;
      signal(net>0?'pay':outcome);
      const result=find('.cs-result');
      move(result,[{opacity:0,transform:'translateY(7px) scale(.96)'},{opacity:1,transform:'none'}],208,0,'ease-out');
      if(net<0&&pot){
        const rect=bounds(pot),felt=bounds(find('.cs-felt'));
        const chips=loose(pot,rect);chips.classList.remove('cs-pot');
        move(chips,[{opacity:1,transform:'none'},
          {opacity:0,transform:'translate('+(felt.width*.39)+'px,'+(felt.top-rect.top-23)+'px) rotate(64deg) scale(.78)'}],352,0,'ease-in').onfinish=()=>chips.remove();
      }
      if(net>=0){
        move(wallet,[{transform:'scale(1)'},{transform:'scale(1.14)',color:'#c1ffdf'},{transform:'none'}],346);
        if(pot){
          const rect=bounds(pot),[x,y]=center(bounds(wallet),rect);
          for(let i=0;i<(net>0?3:1);i++){
            const pay=loose(pot,rect);pay.classList.remove('cs-pot');
            move(pay,[{transform:'none',opacity:1},{offset:.45,transform:'translate('+(x*.4-i*13)+'px,'+(y*.4-46)+'px) scale(1.13)',opacity:1},
              {transform:'translate('+x+'px,'+y+'px) scale(.4)',opacity:0}],401,i*58,'ease-in-out').onfinish=()=>pay.remove();
          }
        }
      }
    },end+18);
  }
  return {play,snapshot,stop,busy:()=>!!release};
}

export function createCasino(root,getArt){
  const c=casinoPlay;
  const key='prismet.arcade.station.play-chips.v1';
  let route='';
  const streetRoute=()=>true;
  let id='',stake=20,picks=[],hold=[],number=0,last,error='',active=false,lockUntil=0,storage=true;
  let bank=c.fresh(),raw,art;
  const fmt=n=>n.toLocaleString('en-US');
  const escape=s=>String(s).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';');
  const audio=casinoFoley();
  const show=casinoChoreography(root,audio,kind=>floor?.cue?.(kind));
  const pending=()=>bank.rounds[id];
  const table=()=>c.game(id);
  // Page-local outcomes never modify saved chips or cross into business data.
  const session={played:0,won:0,net:0};
  function recap(){
    if(!session.played)return '';
    const net=session.net;
    return '<div class="cs-recap"><span>Session</span> '+session.won+' won / '+session.played+' played '+
      '<b class="'+(net>0?'cs-profit':net<0?'cs-deficit':'')+'">'+(net>0?'+':'')+fmt(net)+' chips</b></div>';
  }

  function read(){
    if(!storage)return false;
    let data;
    try{ data=localStorage.getItem(key); }catch{storage=false;return false;}
    if(raw===data)return false;
    raw=data;
    try{
      const value=data===null?c.fresh():JSON.parse(data);
      if(!Number.isSafeInteger(value.chips)||value.chips<0 || !value.rounds ||
        typeof value.rounds!=='object'||Array.isArray(value.rounds))throw Error();
      for(const [name,r] of Object.entries(value.rounds)){
        if(!Object.hasOwn(c.nextActions,name)||r.id!==name||!c.stakes.includes(r.stake)||r.paid!==undefined)throw Error();
        const cards=[r.player,r.house,r.board,r.deck];
        if(cards.some(h=>!Array.isArray(h))||!Array.isArray(r.faces))throw Error();
        if(name==='craps'){
          if(![4,5,6,8,9,10].includes(r.point)||r.faces.length!==2||
            !r.faces.every(v=>Number.isInteger(v)&&v>0&&v<=6))throw Error();
        }else{
          const deck=cards.flat();
          if(deck.length!==52||new Set(deck).size!==52||!deck.every(v=>Number.isInteger(v)&&v>=0&&v<52))throw Error();
          const [min,max,house]=({blackjack:[2,11,2],draw:[5,5,0],stud:[5,5,5],pai:[7,7,7],
            holdem:[2,2,2],omaha:[4,4,4],higher:[1,1,0]})[name];
          if(r.player.length<min || r.player.length>max || r.house.length!==house ||
            !([0,...(['omaha','holdem'].includes(name)?[3,4]:[])].includes(r.board.length)))throw Error();
        }
      }
      bank=value;
    }catch{bank=c.fresh();error='Saved play chips were unreadable. Starting with 1,000.';}
    hold=[];last=undefined;
    return true;
  }
  function save(value){
    bank=value;
    if(!storage)return;
    raw=JSON.stringify(bank);
    try{ localStorage.setItem(key,raw); }catch{storage=false;}
  }
  function enter(next){
    id=next;error='';lockUntil=0;picks=table()?.choices.length && id!=='numbers'?[0]:[];
    hold=[];last=undefined;number=0;
  }
  let floor,flat=false,travel=0;
  const paused=()=>document.body.classList.contains('station-paused');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Once a deal is settled it must not replay when motion is resumed.
  const still=()=>document.hidden||paused()||reduced.matches;
  function syncMotion(){
    if(still()){
      show.stop();
      root.querySelector('.cs-motion')?.classList.remove('cs-motion');
      root.querySelector('.cs-arriving')?.classList.remove('cs-arriving');
    }
    const toggle=root.querySelector('[data-act="motion"]');
    if(!toggle)return;
    toggle.hidden=reduced.matches;
    toggle.title=paused()?'Resume motion':'Pause motion';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.textContent=paused()?'▶':'Ⅱ';
  }
  document.addEventListener('stationmotion',syncMotion);
  document.addEventListener('visibilitychange',syncMotion);
  reduced.addEventListener('change',syncMotion);
  function lobby(){
    const cameras='';
    const navigator='<div class="cs-glass" aria-hidden="true"></div>'+
      '<div class="cs-drive"><div class="cs-stick" aria-hidden="true"><i></i></div>'+
      '<div class="cs-exit"><button type="button" data-trip-choice="next" aria-label="Next shop"></button>'+
      '<button type="button" data-trip-choice="exit">Exit</button></div></div>';
    const streetUI='<div class="sv-hud">'+
      '<div class="sv-nav"><strong class="sv-place" aria-live="polite"></strong><button class="sv-open" type="button" hidden></button><button class="sv-ride" type="button" hidden></button></div>'+
      '<button type="button" class="sv-plan" aria-label="Enlarge map" aria-expanded="false"><canvas width="512" height="512"></canvas></button>'+
      '<div class="sv-keys"><span>WASD walk · Shift sprint · Space jump · Mouse look</span><span>Move with the stick · Drag to look</span><button type="button" class="sv-mouse" hidden>Lock cursor</button></div>'+
      '<div class="sv-actions"><button type="button" class="sv-sprint" aria-pressed="false">Sprint</button><button type="button" class="sv-jump">Jump</button></div>'+
      '<a class="sv-fly" href="#explore">Explore</a></div>';
    return cameras+navigator+streetUI+'<div class="cs-floor">'+c.groups.map(([name,start,end],salon)=>
      '<section aria-labelledby="cs-salon-'+salon+'"><h3 id="cs-salon-'+salon+'">'+name+'</h3>'+
      c.games.slice(start,end).map(g=>{
        return '<button data-game="'+g.id+'">'+
          '<span class="cs-mark" aria-hidden="true">'+casinoEmblem(g.id)+'</span>'+
          '<span class="cs-name">'+g.title+'</span>'+
          (bank.rounds[g.id]?'<span class="cs-resume">Resume · '+bank.rounds[g.id].stake+' chips</span>':'')+'</button>';
      }).join('')+'</section>'
    ).join('')+'</div>';
  }
  // The renderer projects these same controls onto the physical floor.
  function syncFloor(){
    syncMotion();
    if(!id){
      const plan=casinoPlan.flat();
      for(const [i,button] of root.querySelectorAll('.cs-floor [data-game]').entries()){
        ['--x','--y','--mx','--my'].forEach((key,k)=>button.style.setProperty(key,plan[i][k]+'%'));
      }
    }
    if(!flat&&typeof StationOrbit!=='undefined'&&StationOrbit.casino){
      try{
        floor??=StationOrbit.casino(root,()=>getArt('orbit'),bays);
        floor?.sync(id,streetRoute()?routeKey():'');
      }catch{
        flat=true;
        floor?.stop();floor=null;
        root.querySelector('.cs-world')?.remove();
        root.querySelector('.cs-room').classList.remove('cs-modeled','cs-flying','cs-grand','cs-touring');
        root.querySelector('.cs-floor')?.removeAttribute('inert');
        root.querySelectorAll('.cs-floor [data-game]').forEach(b=>{b.hidden=false;});
      }
    }
  }
  function visit(gameId){
    show.stop();
    const current=++travel,previous=id;
    const finish=()=>{
      if(!active||current!==travel)return;
      enter(gameId);render();
      if(gameId){
        if(!still())root.querySelector('.cs-at-table').classList.add('cs-arriving');
        focus('h2',true);
      }
      else{
        const selector='[data-game="'+previous+'"]';
        if(root.querySelector('.cs-grand'))focus('[data-vista-choice][aria-pressed=true]');
        else{focus(selector);root.querySelector(selector)?.scrollIntoView({block:'nearest',behavior:'instant'});}
      }
    };
    if(floor)floor.fly(gameId,finish);
    else finish();
  }
  function card(cardId,i,interactive=false){
    const slot=' data-slot="'+i+'"';
    if(cardId===null)return '<span class="cs-card cs-back"'+slot+' aria-label="Face down" role="img">'+casinoBack()+'</span>';
    const suit=c.suit(cardId),face=c.rankLabel(c.rank(cardId));
    const tag=interactive?'button':'span';
    const attrs=interactive?' data-card="'+i+'" aria-pressed="'+hold.includes(i)+'"':' role="img"';
    return '<'+tag+slot+' data-face="'+cardId+'" class="cs-card'+(suit<2?' cs-red':'')+'"'+attrs+' aria-label="'+
      face+' of '+['hearts','diamonds','clubs','spades'][suit]+'"><span class="cs-front">'+casinoFace(cardId)+'</span>'+
      '<span aria-hidden="true" class="cs-back cs-reverse">'+casinoBack()+'</span>'+
      (interactive&&hold.includes(i)?'<span class="cs-held">'+(id==='pai'?'Low':'Hold')+'</span>':'')+'</'+tag+'>';
  }
  function renderCards(r){
    const playing=!!pending(),blackjack=id==='blackjack',baccarat=id==='baccarat';
    const canHold=playing && (id==='draw'||id==='pai');
    function row(label,hand,owner){
      const open=hand.filter(v=>v!==null);
      const count=blackjack && open.length?c.bj(open):baccarat?c.baccarat(hand):'';
      const detail=(owner==='player'?r.playerName:owner==='house'?r.houseName:null)??count;
      return '<div class="cs-hand" data-row="'+owner+'"><div>'+label+(detail!==''?'<span class="cs-count"> · '+escape(detail)+'</span>':'')+'</div>'+
        '<div class="cs-cards">'+hand.map((v,i)=>(id==='pai' && !playing && i===2?'<span aria-hidden="true"></span>':'')+
          (v===null&&owner==='board'?'<span class="cs-empty" aria-hidden="true"></span>':card(v,i,canHold&&owner==='player'))).join('')+'</div></div>';
    }
    const hidden=n=>Array(n).fill(null);
    let result='';
    if(!r){
      const count=({draw:5,pai:7,stud:5,color:1,omaha:4,three:3,war:1,high:1})[id]||2;
      return '<div class="cs-cards cs-fan">'+hidden(count).map(v=>card(v,0)).join('')+'</div>';
    }
    if(r.house.length && !(id==='pai'&&playing)){
      const dealer=playing?r.house.map((v,i)=>i===0 && (blackjack||id==='stud')?v:null):r.house;
      result+=row(baccarat?'Banker':'Dealer',dealer,'house');
    }
    if(['holdem','omaha'].includes(id))result+=row('Board',[...r.board,...hidden(5-r.board.length)],'board');
    result+=row(id==='higher'?'Reference / next':baccarat?'Player':id==='color'?'Card':'You',
      id==='higher'&&playing?[...r.player,null]:r.player,'player');
    return result;
  }
  function dial(r){
    const values=id==='wheel'?c.range(12):c.wheel;
    const activeIndex=r?values.indexOf(r.faces[0]):0;
    const step=360/values.length;
    const angle=(step/2)*Math.PI/180;
    const edge=Math.sin(angle)*111,y=120-Math.cos(angle)*111;
    const d='M120 120L'+(120-edge)+' '+y+'A111 111 0 0 1 '+(120+edge)+' '+y+'Z';
    const wedges=values.map((v,i)=>{
      const color=id==='wheel'?(v%2?'Emerald':'Ivory'):c.rouletteColor(v);
      return '<g transform="rotate('+((i-activeIndex)*step)+' 120 120)"><path class="cs-'+color+'" d="'+d+'"/>'+
        '<text x="120" y="26" class="cs-dial-num">'+(id==='wheel'?v+1:v)+'</text></g>';
    }).join('');
    const value=r?(id==='wheel'?r.faces[0]+1:r.faces[0]):'✦';
    return '<div class="cs-dial" aria-hidden="true"><svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="116"/>'+
      '<g class="cs-spokes" data-stop="'+activeIndex+'">'+wedges+
      '<circle cx="120" cy="120" r="82"/><circle cx="120" cy="120" r="67" class="cs-grooves"/>'+
      c.range(12).map(i=>'<path class="cs-crown" transform="rotate('+i*30+' 120 120)" d="M114 73 120 56 126 73 120 69Z"/>').join('')+
      '</g><circle class="cs-hub" cx="120" cy="120" r="44"/><circle class="cs-inlay" cx="120" cy="120" r="39"/>'+
      '<g class="cs-ball-path"><ellipse cx="120" cy="46" rx="6" ry="6" fill="#fff6cd"/></g>'+
      '<text x="120" y="135" class="cs-dial-value">'+value+'</text><path fill="#ffe7a0" d="M111 0H129L120 16Z"/></svg></div>';
  }
  // The result always occupies the face pointing toward the camera. Each row
  // below is a rigid rotation of the same cube (opposite faces sum to seven).
  function dieModel(value){
    const arrangements=[[0,2,3],[1,2,3],[2,6,3],[3,2,6],[4,2,1],[5,1,3],[6,5,3]];
    const [front,top,right]=arrangements[value];
    const pips=[[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
    const faces=[front,top,right,7-right,7-top,front?7-front:6];
    return '<span class="cs-cube-bed" role="img" aria-label="'+(value||'Unrolled')+'">'+
      '<span class="cs-die" aria-hidden="true">'+faces.map(die=>
        '<span class="cs-die-face">'+(die?c.range(9).map(j=>
          '<i'+(pips[die].includes(j+1)?' class="cs-pip"':'')+'></i>').join(''):'<b>✦</b>')+'</span>'
      ).join('')+'</span></span>';
  }
  // Six panels on a hexagonal drum. The clip and lighting stay fixed while
  // the physical reel turns inside its aperture.
  function reel(value,position){
    return '<span class="cs-reel" role="img" aria-label="'+(value===null?'Ready':c.slots[value])+'">'+
      '<span class="cs-drum" data-stop="'+(value??[1,5,2][position])+'" aria-hidden="true">'+
        c.range(c.slots.length).map(index=>{
          const glyph=(index+(value??[1,5,2][position]))%c.slots.length;
          return '<b class="cs-tile cs-symbol-'+glyph+'">'+c.slots[glyph]+'</b>';
        }).join('')+'</span></span>';
  }
  function renderPieces(g,r){
    if(g.type==='cards')return renderCards(r);
    if(g.type==='wheel')return dial(r);
    if(g.type==='coin'){
      const front=r?escape(r.detail):'✦';
      return '<div class="cs-coin"><b>'+front+'</b><b aria-hidden="true">'+(front==='Heads'?'Tails':'Heads')+'</b></div>';
    }
    if(g.type==='dice'){
      const dice=r?r.faces:id==='sicbo'?[0,0,0]:[0,0];
      const labels=id==='duel'?'<div class="cs-owners"><span>You</span><span>House</span></div>':
        r?'<div class="cs-count">Total '+c.sum(r.faces)+'</div>':'';
      return '<div class="cs-pieces cs-dice">'+dice.map(dieModel).join('')+'</div>'+labels;
    }
    const values=r?r.faces:[null,null,null];
    if(id==='slots')return '<div class="cs-pieces cs-machine">'+values.map(reel).join('')+'</div>';
    return '<div class="cs-pieces cs-balls">'+values.map(value=>
      '<span'+(r&&r.picks.includes(value)?' class="cs-match"':'')+'>'+
      (value??'✦')+'</span>').join('')+'</div>';
  }
  function controls(g,r){
    const action=(name,label,disabled=false)=>
      '<button class="cs-play" data-act="'+name+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
    if(pending()){
      const labels={street:!r.board.length?'Reveal flop':r.board.length===3?'Reveal turn':'Reveal river',
        hit:'Hit',stand:'Stand',roll:'Roll again',higher:'Higher',lower:'Lower',draw:'Draw '+(5-hold.length),
        split:'Set hands',show:'Showdown',fold:'Fold'};
      if(id==='draw'&&hold.length===5)labels.draw='Stand pat';
      const invalid=id==='pai'&&hold.length===2&&!c.split(r.player,hold).legal;
      const help=invalid?'Choose a weaker two-card hand.':id==='draw'?'Select cards to keep.':
        id==='pai'?'Select two low cards · '+hold.length+'/2':
        id==='craps'?'Point '+r.point+' · Roll it before 7':id==='higher'?'Will the next card be higher or lower?':'';
      return '<div class="cs-called"><p class="cs-caption">In play · '+r.stake+' chips</p>'+
        (help?'<p class="cs-hint" role="status">'+help+'</p>':'')+'</div>'+
        '<div class="cs-moves">'+c.nextActions[id].map(a=>action(a,labels[a],a==='split'&&(hold.length!==2||invalid))).join('')+'</div>';
    }
    if(bank.chips<10)return '<p class="cs-hint">Minimum bet is 10 chips.</p>'+
      action('refill','Refill to 1,000 chips');
    const numbers=id==='numbers',selectNumber=id==='roulette'&&picks[0]===4;
    const choices=g.choices.length?'<div class="cs-selector"><div class="cs-choices'+(numbers?' cs-twelve':'')+'" role="group" aria-label="Choose a bet">'+
      g.choices.map((choice,i)=>'<button data-pick="'+i+'" aria-pressed="'+picks.includes(i)+'">'+choice+'</button>').join('')+
      '</div>'+(selectNumber?'<select aria-label="Roulette number" class="cs-number">'+
        c.range(37).map(n=>'<option value="'+n+'"'+(n===number?' selected':'')+'>'+n+' · '+c.rouletteColor(n)+'</option>').join('')+
        '</select>':'')+'</div>':'';
    const chips='<div class="cs-stakes" role="group" aria-label="Bet in play chips">'+c.stakes.map(n=>
      '<button data-chip="'+n+'" aria-pressed="'+(n===stake)+'"'+(n>bank.chips?' disabled':'')+'>'+n+'</button>'
    ).join('')+'</div>';
    const play=action('play',numbers&&picks.length!==3?'Pick '+(3-picks.length)+' more':g.verb+' · '+stake+' chips',numbers&&picks.length!==3);
    return choices?choices+'<div class="cs-bet">'+chips+play+'</div>':chips+play;
  }

  // Keep the WebGL canvas mounted while a player changes their bet or holds
  // cards. Only the choices and action labels need to change at that point.
  function updateBet(g){
    const old=root.querySelector('.cs-options');
    old.innerHTML=controls(g,pending()||last);
    const notice=root.querySelector('[role=alert]');
    notice.hidden=true;
    for(const face of root.querySelectorAll('[data-card]')){
      const held=hold.includes(Number(face.dataset.card));
      face.setAttribute('aria-pressed',held);
      face.querySelector('.cs-held')?.remove();
      if(held)face.insertAdjacentHTML('beforeend','<span class="cs-held">'+(id==='pai'?'Low':'Hold')+'</span>');
    }
  }
  function tableView(g){
    const r=pending()||last;
    let result='';
    if(last){
      const net=r.paid-r.stake;
      const label=net===0?'Push':net>0?'Won +'+fmt(net):'Lost −'+fmt(-net);
      const context=id==='numbers'?' · Picked '+r.picks.join(', '):r.call?' · Bet '+(r.call==='Number'?r.number:r.call):'';
      result='<div class="cs-result" data-result="'+(net>0?'win':net<0?'loss':'push')+'">'+
        '<strong>'+label+'</strong><span>'+escape(r.detail+context)+'</span></div>';
    }
    return '<div class="cs-table" data-table="'+id+'"><div class="cs-felt">'+
      (g.type==='cards'?'<div class="cs-shoe cs-back" aria-hidden="true">'+casinoBack()+'</div>':'')+
      (r?'<div aria-hidden="true" class="cs-marker cs-pot'+(pending()?' cs-active':'')+'" data-value="'+r.stake+'">'+r.stake+'</div>':'')+
      '<div class="cs-deal cs-piece-'+g.type+'">'+renderPieces(g,r)+'</div>'+
      '<div role="status">'+result+'</div></div><div class="cs-rail">'+
      '<div class="cs-info"><p class="cs-rules">'+g.rules+'</p>'+
      (g.id==='draw'?'<details><summary>Profit per chip</summary><ul>'+c.drawPay.map(x=>'<li>'+x+'</li>').join('')+'</ul></details>':'')+
      '</div><div class="cs-options">'+controls(g,r)+'</div></div></div>';
  }
  function paint(){
    const canvas=root.querySelector('.cs-scene');
    if(!canvas||!art)return;
    canvas.width=art.width;canvas.height=art.height;
    canvas.getContext('2d').drawImage(art,0,0);
  }
  function render(){
    show.stop();
    if(!active)return;
    const g=table();
    if(stake>bank.chips)stake=c.stakes.filter(n=>n<=bank.chips).at(-1)||10;
    const old=root.querySelector('.cs-scene');
    const wasOpen=root.querySelector('.cs-at-table details')?.open;
    root.innerHTML='<div class="cs-room'+(id?' cs-at-table':'')+'"><canvas class="cs-scene" aria-hidden="true"></canvas>'+
      '<div class="cs-head"><div><a href="#station">‹ Station</a>'+
      (id?'<button data-act="lobby">‹ Casino</button>':'')+
      '<button data-act="motion" aria-label="Pause motion">Ⅱ</button>'+
      '</div>'+
      '<div class="cs-bank"><div class="cs-wallet" title="Play chips have no cash value"><b>'+fmt(bank.chips)+'</b> Play chips</div>'+
      (id?recap():'')+'</div></div>'+
      '<div class="cs-title"><h2 tabindex="-1">'+(g?'<span class="cs-mark" aria-hidden="true">'+casinoEmblem(id)+'</span>'+g.title:'Casino')+'</h2>'+
      (!id?'<p>'+c.games.length+' games · No cash value</p>':'')+'</div>'+
      (storage?'':'<p class="cs-notice">Storage unavailable. Chips last until reload.</p>')+
      '<p class="cs-notice" role="alert"'+(error?'':' hidden')+'>'+escape(error)+'</p>'+
      (g?tableView(g):lobby())+'</div>';
    if(old)root.querySelector('.cs-scene').replaceWith(old);
    else paint();
    syncFloor();
    if(streetRoute()&&!id&&!root.querySelector('.cs-modeled')){
      const warning=root.querySelector('[role=alert]');
      warning.hidden=false;warning.textContent='Street View needs WebGL 2. Use the station map or choose a game below.';
    }
    stationSound.casino(root.querySelector('.cs-room'),audio.stop);
    if(wasOpen&&root.querySelector('.cs-at-table details'))root.querySelector('.cs-at-table details').open=true;
  }
  function focus(selector,scroll=false){
    const node=root.querySelector(selector);
    if(!node)return;
    node.focus({preventScroll:true});
    if(scroll)root.querySelector('.cs-room').scrollIntoView({block:'start',behavior:'instant'});
  }
  function pick(list,index,max){
    if(max===1)return [index];
    if(list.includes(index))return list.filter(i=>i!==index);
    return [...list,index].slice(-max);
  }
  root.addEventListener('change',event=>{
    if(event.target.matches('.cs-number'))number=Number(event.target.value);
  });
  root.addEventListener('click',event=>{
    const button=event.target.closest('.cs-room button');
    if(!active||!button||button.disabled||button.closest('.cs-flying .cs-floor,.cs-touring .cs-floor'))return;
    if(button.hasAttribute('data-rise')||button.matches('.sv-mouse,.sv-sprint,.sv-jump'))return;
    if(button.matches('.sv-ride')){floor?.rideLift();return;}
    if(button.matches('.sv-plan')){
      const expand=button.getAttribute('aria-expanded')!=='true';
      button.setAttribute('aria-expanded',String(expand));
      button.setAttribute('aria-label',expand?'Shrink map':'Enlarge map');
      floor?.refresh();return;
    }
    if(button.dataset.tripChoice){
      const guide=root.querySelector('.cs-guide');
      if(guide)guide.open=false;
      floor?.excursion?.(button.dataset.tripChoice);
      const destination=button.dataset.tripChoice==='exit'?'.cs-guide summary':'[data-trip-choice=exit]';
      if(button.dataset.tripChoice!=='next')focus(destination);
      return;
    }
    if(button.dataset.vistaChoice){
      const guide=root.querySelector('.cs-guide');
      if(guide)guide.open=false;
      floor?.camera?.(button.dataset.vistaChoice);return;
    }
    const {game,act,chip,pick:choice,card:index}=button.dataset;
    if(act==='motion'){
      if(typeof stationMotion==='function')stationMotion(!paused());
      else document.body.classList.toggle('station-paused',!paused());
      syncMotion();return;
    }
    if(show.busy()&&act!=='lobby')return;
    if(read()){
      error='Chips changed in another tab. Check the current bet.';
      render();return;
    }
    error='';
    if(game||act==='lobby'){
      visit(game||'');return;
    }
    audio.unlock();
    if(chip||choice!==undefined||index!==undefined){
      audio.play(index===undefined?'chip':'flip',0,index===undefined?0:(Number(index)-2)*.13,.14);
      if(chip)stake=Number(chip);
      if(choice!==undefined)picks=pick(picks,Number(choice),id==='numbers'?3:1);
      if(index!==undefined)hold=pick(hold,Number(index),id==='draw'?5:2);
      const key=chip?'chip':choice!==undefined?'pick':'card';
      const chosen='[data-'+key+'="'+button.dataset[key]+'"]';
      updateBet(table());focus(chosen);
      if(!still()&&index===undefined){
        const selected=root.querySelector(chosen);
        selected?.animate?.(chip?[
          {transform:'translateY(5px) rotate(-13deg)'},{transform:'translateY(-4px) rotate(4deg)',offset:.55},{transform:'none'}
        ]:[{transform:'scale(.93)'},{transform:'scale(1.035)',offset:.6},{transform:'none'}],
        {duration:chip?220:145,easing:'ease-out'});
      }
      return;
    }
    if(act==='refill'){
      if(bank.chips<10)save({...bank,chips:1000});
      render();focus('[data-act="play"]');return;
    }
    if(!act || (act==='play'||event.detail>1) && performance.now()<lockUntil)return;
    try{
      const animate=!still()&&typeof Element.prototype.animate==='function';
      const before=animate?show.snapshot():null;
      const next=c.advance(bank,{id,action:act,stake,picks:pending()?hold:picks,number});
      save(next.bank);
      hold=[];
      last=pending()?undefined:next.round;
      if(last){
        session.played++;
        session.net+=last.paid-last.stake;
        if(last.paid>last.stake)session.won++;
      }
      // All outcomes are settled before animation. Ignore accidental double bets.
      lockUntil=performance.now()+(last?450:180);
      render();
      const ready=()=>focus('.cs-play:not(:disabled)');
      if(animate){
        try{show.play(table(),before,act==='play',next.round,ready);}
        catch{show.stop();render();ready();}
      }else{
        // Motion and sound are independent. Skip the full sequence when paused.
        if(!document.hidden)audio.play(table().type==='cards'?'land':'chip');
        ready();
      }
    }catch(err){
      error=err.message;render();focus('.cs-play:not(:disabled)');
    }
  });
  window.addEventListener('storage',event=>{
    if((event.key===key||event.key===null)&&read())render();
  });
  return {
    position:()=>floor?.position(),
    tour:kind=>floor?.excursion(kind),
    table:game=>{if(c.game(game))visit(game);},
    open(){
      if(active&&route===routeKey())return;
      if(id&&(streetRoute()||route&&routeKey()!==route))enter('');
      route=routeKey();
      active=true;
      read();render();
      if(getArt&&!art)Promise.resolve().then(()=>getArt('casino')).then(image=>{art=image;paint();}).catch(()=>{});
    },
    close(){active=false;travel++;show.stop();floor?.stop();}
  };
}
