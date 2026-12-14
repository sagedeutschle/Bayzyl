// Arcade quartet. All pitches are MIDI, durations are in sixteenths.
// The lead trades four-bar phrases with the keys. Bass approaches each
// chord from below, including the return from the bridge to the first bar.
const changes = [
  // bass, Rhodes voicing, [start, pitch, length] for the solo
  [33, [55,59,60,64], [[2,72,1],[3,71,2],[6,67,2],[9,69,4],[14,64,2]]], // Am9
  [38, [54,60,64,71], [[0,66,2],[3,69,3],[7,71,1],[8,72,2],[11,69,2]]], // D13
  [43, [54,57,59,62], [[1,71,1],[2,74,3],[6,81,1],[7,79,2],[10,78,2],[13,74,2]]],
  [40, [56,60,62,66], [[0,72,3],[4,68,5],[13,64,1],[15,68,1]]],
  [33, [55,59,60,64], [[0,69,3],[5,72,1],[6,71,2],[9,67,1],[10,69,4]]],
  [35, [54,57,62,66], [[2,71,2],[5,74,3],[10,76,2],[13,78,2]]],
  [36, [52,59,62,67], [[0,79,4],[6,76,2],[8,74,3],[12,71,1],[14,67,2]]],
  [40, [56,59,62,65], [[1,68,2],[4,71,1],[6,65,2],[9,64,3]]],
  [41, [52,57,60,67], [[0,64,6],[7,67,2],[10,69,2],[14,72,2]]], // Fmaj9
  [41, [50,56,60,67], [[0,74,5],[7,72,1],[9,68,5]]],
  [40, [55,59,62,66], [[1,67,3],[6,71,2],[8,74,2],[11,78,4]]],
  [33, [55,61,66,71], [[0,76,2],[3,73,2],[6,71,2],[9,69,5]]],
  [38, [53,60,64,69], [[0,65,5],[6,69,2],[9,72,4],[14,76,2]]],
  [43, [53,59,64,69], [[2,77,2],[5,76,2],[8,74,5]]],
  [35, [53,57,62,65], [[1,74,1],[2,77,4],[8,74,2],[11,71,3]]],
  [40, [56,59,62,65], [[0,68,3],[6,65,1],[7,64,4],[14,71,2]]]
];

// For each cabinet, choose the rhythm section, tempo and first phrase.
const arrangements = {
  '2048':['bounce',99,0], snake:['bounce',112,4], 'lights-out':['bounce',94,8],
  'sliding-15':['bounce',96,12], 'connect-four':['bounce',102,2],
  wordle:['glass',78,8], sudoku:['glass',72,0], nonogram:['glass',75,4],
  'rubiks-cube':['glass',89,12], minesweeper:['glass',82,2],
  chess:['felt',68,8], gomoku:['felt',74,4], checkers:['felt',82,0],
  reversi:['felt',76,12], 'sea-battle':['felt',88,2],
  go:['shuffle',72,4], solitaire:['shuffle',80,0], spider:['shuffle',76,8], 'crazy-8':['shuffle',97,4],
  catan:['shuffle',89,12], 'brick-bench':['bounce',91,6]
};

function noiseGenerator() {
  let seed = 34161;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

// Synthesise a small sample bank once per device. Playback-rate changes
// shorten the decay of upper keys and brighten higher bass notes naturally.
const banks = new WeakMap();
function instruments(ctx) {
  if (banks.has(ctx)) return banks.get(ctx);
  const hz = 16000, tau = 2 * Math.PI, sin = Math.sin, exp = Math.exp;
  const random = noiseGenerator();
  function voice(root, seconds, attack, paint) {
    const n = Math.ceil(seconds * hz), buffer = ctx.createBuffer(1, n, hz);
    const pcm = buffer.getChannelData(0), f = tau * 440 * 2 ** ((root - 69) / 12);
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      pcm[i] = Math.min(1, t / attack, (n-i) / (hz*.02)) * paint(t, f*t);
    }
    return {root, buffer};
  }
  let last = 0;
  const bank = {
    // A tine ringing against a slightly detuned tone bar.
    keys: voice(57, 2.72, .006, (t,p) => {
      const tine = .55 * exp(-7*t) * sin(2.014*p);
      return exp(-1.48*t) * (.67*sin(p+tine) + .16*sin(p*.996) +
        .13*exp(-3*t)*sin(2*p) + .075*exp(-15*t)*sin(5.07*p));
    }),
    bass: voice(38, 1.78, .004, (t,p) => {
      const x = p - .74*exp(-62*t);
      return exp(-1.52*t) * (.79*sin(x) + .32*sin(2*x) + .16*exp(-4*t)*sin(3*x)
        + .12*exp(-17*t)*sin(5*x)) + .055*exp(-71*t)*random();
    }),
    // A narrow pulse with the top harmonics rolled off, then a little vibrato.
    pixel: voice(72, 1.55, .014, (t,p) => {
      const x = p + .24*sin(34*t)*Math.min(1, 4*t) + .84*exp(-45*t);
      return exp(-1.75*t) * (.72*sin(x) + .21*sin(2*x) + .13*sin(3*x)
        + exp(-7*t)*(.14*sin(5*x) + .09*sin(7*x)));
    }),
    mallet: voice(71, 2.13, .005, (t,p) =>
      .73*exp(-2.6*t)*sin(p) + .14*exp(-5.3*t)*sin(3.98*p) + .08*exp(-16*t)*sin(7.1*p)),
    kick: voice(0, .39, .001, t =>
      .86*exp(-12*t)*sin(tau*52*t + 13*(1-exp(-54*t))) + .12*exp(-140*t)*random()),
    snare: voice(0, .26, .001, (t,p) => {
      const r = random(), hiss = r - last*.65;
      last = r;
      return .48*exp(-26*t)*sin(1270*t) + .39*exp(-21*t)*hiss + .16*exp(-34*t)*sin(2110*t);
    }),
    hat: voice(0, .22, .001, t => {
      const r = random(), hiss = r - last;
      last = r;
      return exp(-28*t) * (.44*hiss + .08*sin(34607*t) + .08*sin(29923*t));
    })
  };
  banks.set(ctx, bank);
  return bank;
}

export function arcadeScore(ctx, output, scene, startAt = ctx.currentTime) {
  const gallery = scene === 'arcade';
  const [style, bpm, offset] = gallery ? ['floor',108,0]
    : arrangements[scene.slice(7)] || ['glass',80,0];
  const bank = instruments(ctx), active = new Map();
  const bounce = style === 'bounce', shuffle = style === 'shuffle';
  const glass = style === 'glass', felt = style === 'felt';
  const beat = 60/bpm, swing = shuffle ? .15 : .055;
  const main = ctx.createGain();
  main.gain.value = gallery ? 1.17 : .8;
  main.connect(output);
  function pan(amount) {
    if (!ctx.createStereoPanner) return main;
    const bus = ctx.createStereoPanner();
    bus.pan.value = amount;
    bus.connect(main);
    return bus;
  }
  const left = pan(-.48), right = pan(.41), solo = pan(.17);
  // A single, dark slapback. No feedback path survives a scene change.
  const delay = ctx.createDelay(1), echo = ctx.createGain(), low = ctx.createBiquadFilter();
  delay.delayTime.value = beat*.75;
  low.type = 'lowpass'; low.frequency.value = 1600;
  echo.gain.value = glass ? .24 : .14;
  solo.connect(delay); delay.connect(low); low.connect(echo); echo.connect(left);

  function note(instrument, bus, pitch, time, level, duration) {
    const {root, buffer} = bank[instrument];
    const rate = 2 ** ((pitch-root)/12);
    const src = ctx.createBufferSource(), env = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(env); env.connect(bus);
    const length = Math.min(duration, buffer.duration/rate), end = time + length;
    env.gain.setValueAtTime(level, time);
    env.gain.setValueAtTime(level, end - Math.min(.069, length*.45));
    env.gain.linearRampToValueAtTime(0, end);
    active.set(src, end);
    src.onended = () => { active.delete(src); src.disconnect(); env.disconnect(); };
    src.start(time); src.stop(end);
  }
  function play(index, t) {
    const bar = Math.floor(index/4) + offset, k = bar % 16;
    const [root, chord, melody] = changes[k];
    const beatIndex = index % 4, pos = beatIndex*4, backbeat = beatIndex % 2;
    const pass = Math.floor(bar/16) % 3;
    const breakDown = pass === 1 && k >= 8 && k < 12;
    const stamp = s => t + (s - pos + (s%2 ? swing : 0) + (shuffle && s%4===2 ? .41 : 0)) * beat/4;
    const inside = s => s >= pos && s < pos+4;
    const comp = felt || glass ? [0] : shuffle ? [0, 10] :
      k%2 ? [0, 7, 10] : [0, 6, 13];
    for (const s of comp) {
      if (!inside(s) || (s && (breakDown || (!gallery && s > 10)))) continue;
      const hold = glass || felt ? 3.92 : s ? .65 : k%2 ? 1.4 : 1.05;
      chord.forEach((key,j) => {
        const at = stamp(s) + j*(glass || felt ? .051 : .008);
        note('keys', j%2 ? right : left, key, at, s ? .056 : .079, hold*beat);
      });
    }
    // Sixteenth-note pickups and octave pops give way to longer half notes
    // under strategy games. A turnaround anticipates the following root.
    if (beatIndex === 0) note('bass', main, root, t, .172, beat*(felt||glass ? 3.8 : 1.28));
    if (beatIndex === 2 && !felt && !glass && !breakDown)
      note('bass', main, root+(k===14 ? 6 : 7), t+.008, .134, beat*.89);
    if (gallery || bounce || shuffle) {
      if (beatIndex === 1 && !breakDown && (gallery || k%2))
        note('bass', main, root+12, stamp(6), .113, beat*.36);
      if (beatIndex === 3 && (gallery || k%2))
        note('bass', main, changes[(k+1)%16][0]-1, stamp(14), .108, beat*.47);
    }
    if (!breakDown && !felt && !glass) {
      if (backbeat) note('snare', left, shuffle ? -3 : 0, t+.015, gallery ? .115 : .069, .24);
      else note('kick', main, 0, t, gallery ? .154 : .12, .38);
      if (gallery && beatIndex === 2 && k%2 === 0) note('kick',main,0,stamp(11),.081,.31);
      if (gallery) note('hat',right,2,t,.036,.11);
      note('hat',right,k%2?-2:0,stamp(pos+2),gallery ? .071 : .046, .19);
      if (gallery && beatIndex===3 && k%4===3) {
        note('snare',left,1,stamp(14),.072,.16);
        note('snare',left,3,stamp(15),.049,.12);
      }
    }
    const rest = pass === 2 ? k%4 < 2 : pass === 1 && k%4 === 2;
    if (!rest && (gallery || bounce && k%2 === 0 || shuffle && k%4 === 0)) {
      for (const [s,key,length] of melody) {
        if (!inside(s) || (!gallery && length < 2)) continue;
        note(shuffle || (pass===1 && k<8) ? 'mallet' : 'pixel', solo, key,
          stamp(s)+.013, gallery ? .103 : .072, beat*(length*.25+.09));
      }
    } else if (k%4 !== 3 || beatIndex === 0) {
      const answer = (k + beatIndex + pass) % 4;
      if ((backbeat && !felt) || (!backbeat && felt && k%2))
        note(glass || gallery ? 'mallet' : 'keys', solo, chord[answer]+(felt ? 0 : 12),
          stamp(pos+(k%2 ? 0 : 2)), .072, beat*(glass ? 2.3 : 1.35));
    }
  }
  let cursor = 0, stopped = false;
  function schedule() {
    if (stopped) return;
    const now = ctx.currentTime;
    // A suspended player must never hear a burst of missed bars on resume.
    if (startAt + cursor*beat < now-.06) cursor = Math.ceil((now-startAt)/beat);
    while (startAt + cursor*beat < now+.42) {
      play(cursor, Math.max(now, startAt + cursor*beat));
      cursor++;
    }
  }
  // On a cold device, bank generation can outlast the caller’s lead-in.
  startAt = Math.max(startAt, ctx.currentTime);
  schedule();
  const timer = setInterval(schedule, 100);
  return {stop(at=ctx.currentTime) {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    const end = Math.max(ctx.currentTime, at);
    main.gain.setValueAtTime(main.gain.value, Math.max(ctx.currentTime, end-.03));
    main.gain.linearRampToValueAtTime(0, end);
    for (const [source, until] of active) if (until > end) source.stop(end);
    active.clear();
  }};
}

// Two stereo loops run at independent lengths, so a passing conversation
// drifts in and out of the bleeps from the neighbouring cabinets.
const arcadeRooms = new WeakMap();
function roomTapes(ctx) {
  if (arcadeRooms.has(ctx)) return arcadeRooms.get(ctx);
  const rate = 11025, step = 2*Math.PI/rate, random = noiseGenerator();
  function tape(seconds, fill) {
    const size = Math.round(seconds*rate);
    const buf = ctx.createBuffer(2, size, rate);
    const l = buf.getChannelData(0), r = buf.getChannelData(1);
    // Wrap grain tails around the ring. The first and last sample of
    // each individual sound approach zero, including mechanical clicks.
    function grain(time, duration, amp, pan, start, end, air = false, to = pan) {
      const count = Math.ceil(duration*rate);
      let x = 0, slow = 0, phase = 0, j = Math.floor(time*rate) % size;
      const cutoff = 1-Math.exp(-step*start);
      for (let i=0; i<count; i++) {
        const u = i/count, p = pan + (to-pan)*u;
        let sample;
        if (air) {
          x += (random()-x)*cutoff;
          slow += (x-slow)*cutoff*.31;
          sample = x-slow;
        } else {
          phase += step*(start + (end-start)*u);
          sample = Math.sin(phase);
        }
        const envelope = duration>.6 || air ? 4*u*(1-u) : Math.min(1, 24*u)*(1-u);
        const v = amp*sample*envelope*envelope;
        l[j] += v*(1-p);
        r[j] += v*(1+p);
        if (++j===size) j=0;
      }
    }
    fill(grain);
    return buf;
  }
  const crowd = tape(8.31, grain => {
    for (let i=0; i<5; i++) {
      const t=i*1.662, pan=i%2 ? .63 : -.61;
      grain(t, 4.2, .081, pan, 375, 375, true);
      grain(t, 4.1, .008, -pan, 110+i*.2, 110-i*.23);
      // Overlapping, unintelligible vowel formants across the gallery.
      const f = 162 + 36*random();
      for (let j=0; j<5; j++) {
        const p = pan*(.72-.19*j), s = t+j*.215+.035*random(), pitch = f*(1+.09*random());
        grain(s, .35, .009, p, pitch*2, pitch*1.82);
        grain(s, .36, .006, p, pitch*3, pitch*2.73);
        grain(s, .29, .036, p, 942, 942, true);
      }
    }
  });
  const cabinets = tape(14.09, grain => {
    for (const [t,pan,notes] of [
      [.49,-.67,[660,880,1320]], [3.54,.64,[587,440]], [7.25,-.53,[880,988,1175,880]],
      [11.62,.72,[784,880,660]]
    ]) {
      notes.forEach((f,i) => {
        const s = t+.117*i;
        grain(s, .22, .017, pan, f, f*.982);
        grain(s, .12, .005, pan, f*2, f*1.964);
        grain(s+.082, .31, .006, -.45*pan, f, f*.982);
      });
    }
    for (const t of [1.78,4.72,8.73,10.19,13.25]) {
      const pan = random()*.79;
      for (const dt of [0,.079,.29]) {
        grain(t+dt, .054, .042, pan, 1510, 1510, true);
        grain(t+dt, .072, .017, pan, 481, 324);
      }
    }
    grain(5.35, .58, .013, .62, 590, 191, false, -.36);
    grain(5.32, .72, .023, .72, 990, 990, true, -.42);
  });
  // Independent room details sit on the ambience fader, never the move
  // bus. Different loop lengths keep passing sounds off the downbeat.
  const harbor=tape(17.9,grain=>{
    for(let i=0;i<9;i++){
      const side=i%2?.61:-.61;
      grain(i*2,3.42,.087,side,526+i*27,0,true,-side*.37);
      grain(i*2+.28,1.04,.025,side,2400,0,true,side*.5);
    }
    for(const f of [146.83,220,292.88])grain(7.31,2.16,.012,-.53,f*.985,f,false,.29);
    for(const t of [2.13,11.84,12.27])grain(t,.56,.014,.62,879,874);
  });
  const grove=tape(18.33,grain=>{
    for(let i=0;i<8;i++)grain(i*2.3,4.4,.051,Math.sin(i*4.7)*.55,1160,0,true,.12);
    for(const t of [1.74,8.22,14.86]){
      const pan=Math.sin(t*2)*.67;
      grain(t,.16,.009,pan,1350,1950);
      grain(t+.175,.18,.007,pan,1700,1250);
      grain(t+.634,.15,.004,-pan,1400,1520);
    }
  });
  const quarry=tape(11.48,grain=>{
    for(let j=0;j<2;j++){
      const t=5.74*j,side=j?.5:-.5;
      grain(t,3.8,.067,side,230,0,true);
      grain(t,3.6,.017,side,82,109);
      for(let i=0;i<9;i++)grain(t+1+i*.24,.108,.031,side,720,0,true);
      for(const f of [540,1085,1595])grain(t+3.35,.51,.009,side,f,f*.92);
      grain(t+4.38,.162,.018,-side,420,1150);
    }
  });
  const tapes={crowd,cabinets,grove,quarry,harbor};
  arcadeRooms.set(ctx, tapes);
  return tapes;
}

export function arcadeAmbience(ctx, output, scene, startAt = ctx.currentTime) {
  const gallery = scene === 'arcade';
  const {crowd,cabinets,grove,quarry,harbor}=roomTapes(ctx);
  const id=scene.slice(7);
  const bed=id==='sea-battle'?harbor:['minesweeper','brick-bench'].includes(id)?quarry:
    ['go','checkers','chess','gomoku','reversi','catan'].includes(id)?grove:cabinets;
  const sources = [crowd,bed].map((buf,i) => {
    const src = ctx.createBufferSource(), bus = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    bus.gain.value = gallery ? 1.24 : i ? (bed===cabinets?.27:.76) : .43;
    src.connect(bus); bus.connect(output);
    src.onended = () => { src.disconnect(); bus.disconnect(); };
    const start = Math.max(startAt,ctx.currentTime);
    src.start(start, start%buf.duration);
    return src;
  });
  return {stop(at=ctx.currentTime) {
    for (const source of sources) source.stop(at);
    sources.length = 0;
  }};
}
