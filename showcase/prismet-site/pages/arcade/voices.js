// Each gesture is a single short sample, built on first use. The bank belongs
// to the audio device and never reads the game seed or touches the mixer.
const banks = new WeakMap();
const rate = 32000;
const clamp = (v, min, max, fallback) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const silence = () => {};

function render(ctx, kind) {
  // Milliseconds throughout the score. Allocate just the longest tail in it.
  const layers = [];
  let duration = 0, seed = 35835;
  function layer(at, ms, fn) {
    duration = Math.max(duration, at + ms);
    layers.push([at, ms, fn]);
  }

  // A struck body rings at several frequencies. Decay and initial pitch
  // movement distinguish the solid edge, the hollow centre and the tabletop.
  function ring(at, ms, hz, amplitude, endHz = hz, attack = .65) {
    layer(at, ms, (out, first, n) => {
      const step = 2 * Math.PI / rate, decay = Math.exp(-5.8 / n);
      const rise = rate * attack / 1000;
      let phase = 0;
      for (let i = 0; i < n; i++) {
        out[first+i] += Math.sin(phase) * amplitude * Math.min(1, i/rise, (n-1-i)/40);
        amplitude *= decay;
        phase += step * (hz + (endHz-hz) * i/n);
      }
    });
  }

  // Two moving one-poles form a broad band of friction. A separate envelope
  // controls the point of greatest contact along a swipe or scrape.
  function brush(at, ms, from, to, amplitude, peak = .1) {
    layer(at, ms, (out, first, n) => {
      const alpha = hz => 1 - Math.exp(-2 * Math.PI * hz / rate);
      const a = alpha(from), b = alpha(from * .23);
      const da = (alpha(to)-a)/n, db = (alpha(to*.23)-b)/n;
      let fast = 0, slow = 0;
      for (let i = 0; i < n; i++) {
        seed = Math.imul(1664525, seed) + 1013904223 | 0;
        const x = seed / 2147483648, u = i / n;
        fast += (a + da*i) * (x-fast);
        slow += (b + db*i) * (x-slow);
        const w = u < peak ? u/peak : (1-u)/(1-peak);
        out[first+i] += (fast-slow) * w*w*(3-2*w) * amplitude;
      }
    });
  }
  function base(t, v) {
    ring(t, 104, 212, v*.52, 138);
    ring(t+2, 62, 393, v*.16, 294);
    brush(t, 44, 1280, 290, v*.54);
  }
  function tick(t, v, k = 1) {
    ring(t, 37, 954*k, v*.41, 824*k);
    ring(t, 23, 2514*k, v*.24);
    brush(t, 15, 6630, 1760, v*.87);
  }
  function block(t, v, k = 1) {
    base(t+1, v);
    ring(t, 76, k*545, v*.54, k*508);
    ring(t, 47, k*1348, v*.32);
    ring(t, 25, k*2565, v*.16);
    brush(t, 19, 4920, 1260, v*.66);
  }
  function paper(t, v) {
    brush(t, 16, 6840, 2710, v*.57);
    ring(t+1, 38, 834, v*.38, 365);
    brush(t+5, 98, 3410, 1170, v*.44, .38);
    brush(t+27, 75, 1740, 610, v*.82, .57);
    base(t+87, v*.91);
    brush(t+89, 34, 5220, 1200, v*.43);
  }
  // Soft mallet notes use the D, E, G, A and C of the station band.
  function mallet(t, note, v, ms = 260) {
    const hz = 440 * 2 ** ((note-69)/12);
    ring(t, ms, hz, v*.58, hz, 3);
    ring(t, ms*.77, hz*.5, v*.33, hz*.5, 6);
    ring(t, ms*.53, hz*2.006, v*.17, hz*2.006, 2);
    ring(t, ms*.23, hz*3.982, v*.06);
    brush(t, 21, 3100, 960, v*.17);
  }

  let peak = .32;
  switch (kind) {
    case 'slide':
      brush(0, 98, 840, 1930, 1, .44);
      brush(18, 72, 3640, 1180, .34, .38);
      block(82, .7, .86);
      break;
    case 'merge':
      tick(0, .79, .91);
      block(26, .92, 1.07);
      mallet(29, 69, .74, 185);
      mallet(74, 76, .52, 206);
      break;
    case 'switch':
      tick(0, .86, 1.32);
      ring(3, 58, 540, .34, 890);
      tick(25, 1, .88);
      base(26, .68);
      break;
    case 'flag':
      brush(0, 82, 1350, 5690, .46, .6);
      tick(47, .81);
      ring(48, 141, 1672, .19);
      ring(48, 79, 2359, .16);
      base(49, .69);
      break;
    case 'reveal':
      [0, 22, 40, 54].forEach((t,i) => tick(t, 1-i*.18, .69+i*.16));
      brush(3, 112, 1840, 680, .46, .27);
      break;
    case 'burst':
      peak = .29;
      brush(0, 53, 6450, 1110, .76);
      brush(3, 296, 2350, 230, 1.47, .14);
      ring(2, 242, 162, .85, 34, 3);
      [34, 68, 93, 142].forEach((t,i) => tick(t, .45-i*.1, 1.48-i*.25));
      break;
    case 'bite':
      peak = .285;
      ring(0, 81, 520, .55, 156);
      ring(35, 112, 670, .69, 1420);
      [0, 11, 29, 44].forEach(t => brush(t, 17, 5370, 1700, .47));
      break;
    case 'turn':
      ring(0, 69, 352, .74, 511, 2);
      ring(1, 40, 722, .25, 935);
      brush(1, 23, 2430, 792, .5);
      break;
    case 'pencil':
      tick(0, .61, 1.26);
      brush(0, 43, 2990, 6680, .51, .41);
      brush(34, 71, 6010, 2180, .56, .35);
      ring(35, 68, 1582, .08, 1482, 7);
      for (let i = 2; i < 88; i += 8) brush(i, 5, 2210, 4400, .21);
      break;
    case 'erase':
      base(0, .86);
      brush(0, 85, 2750, 980, .65, .43);
      brush(69, 99, 1180, 3470, .56, .51);
      brush(84, 94, 5200, 2010, .21, .27);
      break;
    case 'key':
      tick(0, 1, .92);
      base(2, .7);
      ring(6, 71, 614, .26);
      tick(36, .36, 1.32);
      break;
    case 'submit':
      block(0, 1, .88);
      brush(8, 112, 3160, 1370, .45, .53);
      [20, 39, 56, 70].forEach(t => tick(t, .32, 1.2));
      mallet(93, 76, .63, 230);
      break;
    case 'cube':
      tick(0, .66, .78);
      brush(2, 129, 2140, 980, .73, .49);
      [17, 42, 61, 81, 99].forEach((t,i) => tick(t, .33, 1.22-i*.11));
      block(119, .87, 1.56);
      tick(132, .44, 1.44);
      break;
    case 'wood':
      block(0, 1, .81);
      brush(6, 64, 2300, 670, .34);
      tick(17, .25, .77);
      break;
    case 'capture':
      block(0, .73, 1.29);
      tick(22, .57, 1.56);
      brush(10, 81, 2720, 510, .63, .44);
      block(78, 1, .78);
      tick(115, .26, 1.18);
      break;
    case 'stone':
      base(1, .9);
      ring(0, 73, 1176, .49);
      ring(0, 94, 2453, .36);
      ring(1, 34, 4687, .12);
      brush(0, 18, 6260, 1690, .58);
      break;
    case 'drop':
      [0, 26, 48, 66, 81].forEach((t,i) => tick(t, .39, 1.31-i*.14));
      block(95, 1, 1.17);
      block(151, .48, 1.12);
      tick(181, .27);
      break;
    case 'flip':
      tick(0, .79, .85);
      brush(4, 108, 640, 3280, .56, .58);
      ring(33, 67, 780, .29, 422);
      tick(91, .95, 1.21);
      base(94, .87);
      break;
    case 'card':
      paper(0, 1);
      break;
    case 'deal':
      peak = .285;
      [0, 73, 144, 210].forEach((t,i) => paper(t, i%2 ? .85 : 1));
      break;
    case 'splash':
      peak = .285;
      brush(0, 239, 3890, 1040, .84, .12);
      brush(22, 293, 1890, 6460, .38, .27);
      [0, 37, 68, 77, 137, 206].forEach((t,i) => {
        const hz = [289, 638, 434, 1403, 765, 1190][i];
        ring(t, 118, hz, .5-i*.071, hz*2.18, 4);
      });
      break;
    case 'hit':
      peak = .30;
      base(0, 1);
      ring(1, 211, 176, .75, 66);
      ring(2, 176, 742, .33, 707);
      ring(2, 91, 1919, .24);
      brush(0, 121, 5130, 420, 1.2);
      brush(28, 236, 1290, 248, .82);
      break;
    case 'dice':
      // Each die settles on its own sequence of shortening intervals.
      brush(0, 315, 1330, 651, .3, .21);
      [[0,113,195,245,277,299],[34,132,219,279,316,342]].forEach((times, die) => {
        times.forEach((t,i) => {
          const k = 1.16 + die*.29 + (i%2)*.1, v = 1-i*.146;
          tick(t, v, k);
          ring(t, 62, k*585, v*.54, k*549);
          base(t+1, v*.6);
        });
      });
      break;
    case 'build':
      block(0, .54, 1.36);
      block(49, .86, .88);
      tick(71, .46);
      mallet(89, 69, .59, 236);
      break;
    case 'brick':
      tick(0, .56, 1.37);
      brush(0, 41, 1800, 3800, .61, .44);
      tick(29, 1, 1.16);
      ring(30, 67, 683, .45, 628);
      base(33, .73);
      break;
    case 'win':
      [[0,62,.84],[77,69,.86],[169,72,.75],[202,76,.64],[342,81,.63],[343,74,.57]]
        .forEach(([t,n,v]) => mallet(t, n, v, 453));
      peak = .28;
      break;
    case 'lose':
      mallet(0, 64, .66, 296);
      mallet(157, 62, .61, 362);
      brush(6, 219, 1220, 325, .28, .32);
      peak = .26;
      break;
    case 'draw':
      mallet(0, 62, .74, 353);
      mallet(68, 69, .54, 335);
      peak = .27;
      break;
    case 'coin':
      tick(0, .6, 1.15);
      [0, 51, 83].forEach((t,i) => {
        const v = [1,.54,.19][i];
        ring(t, 234, 1319, v*.42);
        ring(t, 187, 2110, v*.31);
        ring(t, 118, 3663, v*.12);
      });
      base(96, .72);
      break;
    case 'back':
      mallet(0, 69, .8, 157);
      mallet(64, 64, .64, 182);
      peak = .27;
      break;
    case 'select':
      tick(0, .45);
      mallet(0, 74, .79, 128);
      mallet(42, 81, .47, 148);
      peak = .27;
      break;
    default:
      return null;
  }
  const buffer = ctx.createBuffer(1, Math.ceil(duration*rate/1000)+2, rate);
  const out = buffer.getChannelData(0);
  for (const [at, ms, run] of layers) run(out, Math.round(at*rate/1000), Math.round(ms*rate/1000));
  let max = 1e-5;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs(out[i]));
  const scale = peak / max;
  for (let i = 0; i < out.length; i++) out[i] *= scale;
  return buffer;
}

// Delay is in seconds and pitch is a playback ratio. Return a safe cancel
// operation for both pending and already playing sounds.
export function playVoice(ctx, output, kind, {pan=0, pitch=1, strength=1, delay=0}={}) {
  if (!ctx || !output || ctx.state === 'closed' || strength <= 0) return silence;
  let bank = banks.get(ctx);
  if (!bank) {
    bank = {samples:new Map(), serial:0};
    banks.set(ctx, bank);
  }
  let sample = bank.samples.get(kind);
  if (!sample) {
    sample = render(ctx, kind);
    if (!sample) return silence;
    bank.samples.set(kind, sample);
  }
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  const spatial = ctx.createStereoPanner?.();
  const time = ctx.currentTime + clamp(delay, 0, 60, 0);
  const tuned = ['select','back','coin','win','draw','lose','submit','merge','build'].includes(kind);
  const ratio = clamp(pitch, .5, 2, 1) * (tuned ? 1 : 1+.018*Math.sin(bank.serial++*2.38));
  source.buffer = sample;
  source.playbackRate.value = ratio;
  gain.gain.value = clamp(strength, 0, 2, 1) * (spatial ? 1 : Math.SQRT1_2);
  source.connect(gain);
  if (spatial) {
    const x = clamp(pan, -1, 1, 0);
    const moving = ['card','slide','deal','dice'].includes(kind);
    spatial.pan.setValueAtTime(moving ? -.26*x : x, time);
    if (moving) spatial.pan.linearRampToValueAtTime(x, time + sample.duration*.61/ratio);
    gain.connect(spatial);
    spatial.connect(output);
  } else gain.connect(output);
  let done = false;
  source.onended = () => {
    done = true;
    source.disconnect();
    gain.disconnect();
    spatial?.disconnect();
  };
  source.start(time);
  return () => {
    if (done) return;
    done = true;
    const now = ctx.currentTime;
    if (now < time) source.stop(now);
    else {
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now+.006);
      source.stop(now+.007);
    }
  };
}
