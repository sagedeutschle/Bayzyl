// Per-host species table (Lane 1, H4/H7/H10). Keyed by host id.
//   ears   outline of the ear shell: 'point', 'round' or 'long' (optional ear2)
//   hands  'finger' (default), 'mitten', 'flipper', 'claw'
//   feet   'plain' (default), 'digi', 'webbed', 'bird'
//   brow   draw brow sweeps; mood -.2r..+.2r lifts or lowers their inner ends
//   glow   iris glow crescent, sclera   eye white, belly countershade colour
//   hooks  coat profile multipliers, each clamped to |v|<=.06
//   claws  open claw sweeps on the toes, teeth  tooth loft on the muzzle
//   feetOwn  the design supplies its own legs
//   idle   (c,o) adds to the rest motion; c={t,beat,phase,yaw,hello,sp(P,w,seed),wag,swish}
//          writes o.eLx o.eLz o.eRx o.eRz o.aLx o.aLz o.tx o.ty o.tz o.hx o.hy o.pz o.bz
// Idle terms are sinusoids or sparse spikes. Every spike is zero at t=0, so the rest pose
// is what pause and reduced motion show.
const {sin,cos}=Math;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const flick=(o,l,r)=>{o.eLz+=l;o.eRz-=r;};// positive opens the ear sideways
const sway=(c,o)=>{o.aLz+=.025*sin(c.beat*1.1+1);};

export const species={
  atrium:{ears:'point',feet:'digi',brow:true,mood:-.02,glow:0x93603c,belly:0xffe9cf,hooks:{chest:.03,hem:.02},
    idle(c,o){
      const l=c.sp(6.9,.045,1),r=c.sp(9.4,.045,2);
      o.eLz+=.20*l;o.eLx-=.10*l;o.eRz-=.20*r;o.eRx-=.10*r;
      o.aLz+=.025*sin(c.beat*1.3);o.ty+=.06*sin(c.beat*2.05-.9);
    }},
  street:{ears:'point',hands:'mitten',feet:'digi',feetOwn:true,glow:0x7d5a78,hooks:{chest:.02},
    idle(c,o){
      const sw=-.25*clamp(2*c.yaw,-1,1),f=c.sp(7.3,.05,3);
      o.eLx+=sw;o.eRx+=sw;o.eLz+=.12*f;o.eRz-=.12*f;
      o.aLx+=.03*sin(40*c.t)*c.sp(11,.14,4);o.tz+=.12*sin(c.beat*1.1);
    }},
  projects:{ears:'round',feet:'plain',claws:true,teeth:true,brow:true,mood:.05,glow:0x8a4a2f,hooks:{belly:.04,hem:.02},
    idle(c,o){
      const f=c.sp(8,.06,1);flick(o,.08*f,.08*f);
      o.tx-=.45*c.sp(14.5,.04,2);o.aLz+=.025*sin(c.beat*1.1);
    }},
  products:{ears:'point',feet:'bird',glow:0xc77a30,sclera:0xfff2d8,hooks:{belly:.05,shoulder:-.02},
    idle(c,o){
      const f=c.sp(9.3,.12,1);flick(o,.14*f,.14*f);
      o.hy+=.45*c.sp(17,.10,2)*(sin(c.phase)<0?-1:1);o.aLz+=.06*c.sp(10.7,.08,3);
    }},
  marketing:{ears:'long',hands:'mitten',feet:'plain',teeth:false,glow:0x8d4f68,hooks:{chest:.02},
    idle(c,o){
      o.eLz+=.18*c.sp(5.7,.05,1);o.eRz+=-.35*c.yaw+.06*sin(5*c.t);
      o.aLz+=.025*sin(c.beat*1.1+1);
    }},
  money:{ears:'round',feet:'plain',brow:true,mood:.03,glow:0x68607e,belly:0xe7e3ee,hooks:{belly:.03},
    idle(c,o){
      const f=c.sp(7.7,.05,1);flick(o,.10*f,.10*f);
      const w=c.sp(15,.16,2);o.aLx+=.09*sin(20.1*c.t)*w;o.aLz+=.09*(1-cos(20.1*c.t))*w;
    }},
  agents:{ears:'round',feet:'plain',brow:true,mood:-.03,glow:0x8a5018,hooks:{shoulder:.04,chest:.03},
    idle(c,o){
      const f=c.sp(8.2,.05,1);flick(o,.12*f,.12*f);
      o.tz+=.15*sin(c.beat*2.6);sway(c,o);
    }},
  machines:{ears:'round',hands:'flipper',feet:'webbed',glow:0x4a6270,hooks:{belly:.04,hem:.03},
    idle(c,o){o.aLz+=.12*sin(c.beat*1.2);}},
  orrery:{ears:'point',hands:'mitten',feet:'digi',glow:0x9d5ed1,sclera:0xf3ecf8,hooks:{waist:-.03},
    idle(c,o){
      o.eLx+=.22*sin(1.7*c.t+c.phase);o.eLz+=.10*sin(2.3*c.t);
      o.eRx+=.22*sin(1.7*c.t+c.phase+1.3);o.eRz-=.10*sin(2.3*c.t+1.3);
      o.aLz+=.12*c.sp(8,.20,1);
    }},
  gardens:{ears:'point',feet:'hoof',brow:true,mood:.04,glow:0x8d4d2c,hooks:{chest:.02},
    idle(c,o){
      const l=c.sp(5.2,.05,1),r=c.sp(6.6,.05,2);
      o.eLz+=.28*l;o.eLx-=.15*l;o.eRz-=.28*r;o.eRx-=.15*r;
      o.tx-=.5*c.sp(15,.06,3);sway(c,o);
    }},
  club:{ears:'round',feet:'plain',brow:true,mood:.04,glow:0x7e4a30,hooks:{belly:.05,shoulder:.03},
    idle(c,o){
      const f=c.sp(10,.05,1);flick(o,.06*f,.06*f);
      o.hx+=.04*sin(11.94*c.t);
    }},
  reef:{ears:'round',feet:'webbed',teeth:false,glow:0x8d4a30,belly:0xffd9b0,hooks:{belly:.03},
    idle(c,o){
      const f=c.sp(9,.05,1);flick(o,.06*f,.06*f);
      o.ty+=.35*sin(c.beat*1.4)-.17*c.wag;o.aLx-=.1*c.sp(12,.20,2);
    }},
  skybridge:{ears:'point',feet:'plain',brow:true,mood:.02,glow:0xa44a24,belly:0xfff1e2,hooks:{belly:.03},
    idle(c,o){
      const f=c.sp(6.1,.05,1);flick(o,.14*f,.14*f);
      o.ty+=.2*sin(c.beat*1.7);sway(c,o);
    }},
  disc:{ears:'round',feet:'plain',glow:0x4a3a52,hooks:{belly:.04,hem:.02},
    idle(c,o){
      o.eLz+=.05*sin(c.beat*2.05);o.eRz-=.05*sin(c.beat*2.05);
      o.aLx-=.55*c.sp(16,.38,1);
    }},
  isles:{hands:'claw',feet:'plain',claws:true,glow:0x4a7a52,hooks:{shoulder:.03},
    idle(c,o){o.aLz+=.12*c.sp(12,.15,1);}},
  glyph:{hands:'flipper',feet:'webbed',glow:0x4a5a9a,hooks:{belly:.05,hem:.03},
    idle(c,o){
      const w=.35*sin(14*c.t)*c.sp(10,.10,1);
      o.aLz+=w;o.pz+=w;o.bz+=.035*sin(1.9*c.t);
    }},
  weave:{ears:'round',feet:'plain',teeth:true,glow:0x7a4a8a,hooks:{chest:.02},
    idle(c,o){
      const l=c.sp(4.6,.05,1),r=c.sp(6.3,.05,2);
      o.eLz+=.16*l;o.eRz-=.16*r;o.tz+=.25*sin(c.beat*1.6);o.aLz+=.12*c.sp(14,.06,3);
    }},
  shift:{ears:'round',feet:'plain',teeth:true,brow:true,mood:.03,glow:0x8a4a2a,hooks:{belly:.05},
    idle(c,o){
      const f=c.sp(7,.05,1);flick(o,.06*f,.06*f);
      o.aLx+=.10*c.sp(11,.15,2)*(sin(c.phase)<0?-1:1);
    }},
  cube:{hands:'claw',feet:'plain',claws:true,sclera:0xdfe8a8,glow:0x4a7a2a,hooks:{},
    idle(c,o){o.tz+=.25*sin(c.beat*.9);sway(c,o);}},
  deck:{ears:'point',feet:'digi',brow:true,mood:-.02,glow:0x8d4a28,belly:0xfff0da,hooks:{belly:.04,hem:.02},
    idle(c,o){
      const k=.10*sin(5*c.t)*c.hello,f=.14*c.sp(6.8,.05,1);
      o.eLz+=k+f;o.eRz-=k+f;
      o.ty+=.55*sin(26*c.t)*(.15+.85*Math.max(c.hello,c.sp(12,.12,2)));sway(c,o);
    }},
  suit:{feet:'plain',sclera:0x160f22,glow:0xb48cff,hooks:{},idle(){}},
  coil:{feet:'plain',glow:0x4a8a52,hooks:{},
    idle(c,o){o.tz+=.08*sin(38*c.t)*c.sp(17,.06,1);}},
  spark:{ears:'round',feet:'webbed',glow:0xc4506a,hooks:{belly:.03},
    idle(c,o){
      o.eLz+=.20*sin(3.6*c.t+c.phase);o.eRz-=.20*sin(4.4*c.t+1);
      o.aLz+=.05*c.sp(9,.10,1);
    }},
  sum:{ears:'round',feet:'hoof',glow:0x6a3a2a,hooks:{belly:.05,chest:.03},
    idle(c,o){
      const f=c.sp(7.4,.05,1);flick(o,.2*f,.2*f);sway(c,o);
    }},
  // Mallow (Lane 5), writer's call WC-30: calm species, no tail term.
  barkeep:{ears:'round',feet:'plain',glow:0x8a5a52,hooks:{waist:-.02},
    idle(c,o){
      const f=c.sp(9.1,.05,1);flick(o,.08*f,.08*f);
      o.aLz+=.025*sin(c.beat*1.1);
    }}
};

// Unknown ids build through plush() with these values.
export const defaults={ears:'round',hands:'finger',feet:'plain',brow:false,mood:0,hooks:{},idle:null};
