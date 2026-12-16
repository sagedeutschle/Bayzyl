// Look foundation (Lane 3a): procedural textures, one PMREM environment, the detail() shader patch,
// chamfer, finish and jitter helpers. Imports only 'three' and has no side effects at import time.
//
// Shared resources: textures, neon() materials and chamferBox() geometry are cached singletons marked userData.shared.
// Rebuilds must not dispose them (floor.js and gallery.js skip them; release() disposes them). chamferBox() returns the
// singleton itself: adopters clone it (chamferBox('full').clone()) before changing or attaching attributes to it.
//
// Rule: finish:true families and presets (arch, cloth) read the aFinish vertex attribute, so every geometry
// drawn with one needs aFinish: use finishByTint(mesh,classes) for instanced batches or finishAttr(geometry,code) otherwise.
//
// family(material, name, over) contract for Lanes 2, 3b, 4 and 5. Accepted `over` keys:
//   w, h          world size in metres of the surface; gives the texture a matching repeat (floor.* and wall.* rows)
//   maps | map    false skips the family textures (map is an alias of maps)
//   detail        preset name, a detail() options object, or false; replaces the family's detail preset
//   env           envMapIntensity override
//   ibl           indirect-diffuse scale override (the shader scalar uDi)
//   frosted       glass only: frosted map, rougher surface, stronger fresnel
//   roughness, metalness   numeric overrides of the family row (Standard materials)
//   every other key (period, chamfer, scale, bump, tone, mottle, jitter, ...) is passed to detail()
import * as T from 'three';
const {PI,sin,cos,floor,min,max,abs,sqrt,hypot}=Math;
const st={low:false,aniso:8,env:null,rt:null,gpu:null};
const attached=new WeakMap(),cache=new Map(),extra=new Set(),geos=new Map(),neons=new Map();
// One edit reverts the Neutral-tone-mapping look compensation: set light to 1 and ground to 0x8245b8.
export const LIFT={light:1.5,ground:0x9455c8};
export const lowTier=()=>st.low;
export const hasEnv=()=>!!st.env;
export const isShared=t=>t?.userData?.shared===true;
const flat=(r,g,b,a=255)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);t.needsUpdate=true;return t;};
const one=()=>flat(255,255,255);
// Shared singletons (trim atlas, PMREM helpers) register here so release() disposes them on context loss.
export function once(key,make){if(!cache.has(key)){const v=make();cache.set(key,v);if(v?.isTexture)extra.add(v);}return cache.get(key);}
export function track(t){extra.add(t);return t;}
const fnv=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const rng=a=>()=>{a=(a+1831565813)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
const ss=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const gr=v=>{const s=Math.round(255*max(0,min(1,v)));return 'rgb('+s+','+s+','+s+')';};
function lattice(n,cells,seed){
  const r=rng(seed),g=new Float32Array(cells*cells),o=new Float32Array(n*n),s=cells/n;
  for(let i=0;i<g.length;i++)g[i]=r();
  for(let y=0;y<n;y++){
    const fy=y*s,y0=floor(fy),ty=fy-y0,wy=ty*ty*(3-2*ty),ya=(y0%cells)*cells,yb=((y0+1)%cells)*cells;
    for(let x=0;x<n;x++){
      const fx=x*s,x0=floor(fx),tx=fx-x0,wx=tx*tx*(3-2*tx),xa=x0%cells,xb=(x0+1)%cells;
      const a=g[ya+xa]+(g[ya+xb]-g[ya+xa])*wx,b=g[yb+xa]+(g[yb+xb]-g[yb+xa])*wx;
      o[y*n+x]=a+(b-a)*wy;
    }
  }
  return o;
}
function fbm(n,cells,oct,gain,seed){
  const o=new Float32Array(n*n);let amp=1,sum=0;
  for(let k=0;k<oct;k++){
    const l=lattice(n,cells<<k,seed+k*101);
    for(let i=0;i<o.length;i++)o[i]+=l[i]*amp;
    sum+=amp;amp*=gain;
  }
  for(let i=0;i<o.length;i++)o[i]/=sum;
  return o;
}
export function sobel(h,n,strength,wrap=true){
  const o=new Uint8Array(n*n*4),k=strength*n/256,m=n-1;
  const at=(x,y)=>wrap?h[((y+n)%n)*n+(x+n)%n]:h[max(0,min(m,y))*n+max(0,min(m,x))];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const gx=at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1)-at(x-1,y-1)-2*at(x-1,y)-at(x-1,y+1);
    const gy=at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1)-at(x-1,y-1)-2*at(x,y-1)-at(x+1,y-1);
    const nx=-gx*k,ny=-gy*k,l=hypot(nx,ny,1),i=(y*n+x)*4;
    o[i]=(nx/l*.5+.5)*255;o[i+1]=(ny/l*.5+.5)*255;o[i+2]=(.5/l+.5)*255;o[i+3]=255;
  }
  const t=new T.DataTexture(o,n,n);t.colorSpace=T.NoColorSpace;t.needsUpdate=true;return t;
}
const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
export function paint(w,h,draw,{srgb=true,repeat,aniso=4}={}){
  if(typeof document==='undefined')return one();
  const c=cv(w,h);draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=aniso;
  if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...[].concat(repeat,repeat).slice(0,2));}
  return t;
}
const tile=(g,n,f)=>{for(const dx of [-n,0,n])for(const dy of [-n,0,n]){g.save();g.translate(dx,dy);f();g.restore();}};
const rgb=h=>{const v=parseInt(h.slice(1),16);return [v>>16,(v>>8)&255,v&255];};
const lerpc=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const css=(c,l=1,a=1)=>'rgba('+c.map(v=>Math.round(max(0,min(255,v*l)))).join()+','+a+')';
// Basket weave and parquet blocks: each cell holds `per` bricks, orientation alternating by (cx+cy)&1.
// The bricks are listed first, then drawn through tile(), so the wrapped copies match exactly.
// The pattern is shifted half a brick so the tile seam falls inside a flat brick, not on a joint.
function bricks(g,n,m,cell,per,col,gap,pad,r,grain,shift){
  const list=[];
  for(let cy=0;cy<n/cell;cy++)for(let cx=0;cx<n/cell;cx++){
    const h=(cx+cy)&1,bw=h?cell:cell/per,bh=h?cell/per:cell;
    for(let k=0;k<per;k++){
      const x=cx*cell+(h?0:k*bw)+shift,y=cy*cell+(h?k*bh:0)+shift,v=col(r),lines=[];
      if(grain&&m==='a')for(let i=0;i<5;i++)lines.push([.1+.06*r(),r()-.5]);
      list.push({x,y,bw,bh,h,v,lines});
    }
  }
  tile(g,n,()=>{for(const {x,y,bw,bh,h,v,lines} of list){
    if(m==='h'){g.fillStyle=gr(v[0]);g.fillRect(x+pad,y+pad,bw-pad*2,bh-pad*2);continue;}
    g.fillStyle=css(v[0],v[1]);g.fillRect(x,y,bw,bh);
    lines.forEach(([a,j],i)=>{
      g.strokeStyle='rgba(20,8,2,'+a+')';g.lineWidth=1;g.beginPath();
      if(h){const yy=y+3+i*(bh-6)/4;g.moveTo(x+2,yy);g.lineTo(x+bw-2,yy+j*2);}
      else{const xx=x+3+i*(bw-6)/4;g.moveTo(xx,y+2);g.lineTo(xx+j*2,y+bh-2);}
      g.stroke();
    });
    g.strokeStyle=gap;g.lineWidth=pad*2;g.strokeRect(x,y,bw,bh);
  }});
}
function vein(g,n,r,x,y,steps,w0,w1,a0,a1,col){
  let a=r()*PI*2;const pts=[[x,y]];
  for(let i=0;i<steps;i++){a+=(r()-.5)*.35;x+=cos(a)*2.4;y+=sin(a)*2.4;pts.push([x,y]);}
  tile(g,n,()=>{for(let i=1;i<pts.length;i++){const t=i/steps;g.strokeStyle=col;g.globalAlpha=a0+(a1-a0)*t;g.lineWidth=w0+(w1-w0)*t;g.beginPath();g.moveTo(...pts[i-1]);g.lineTo(...pts[i]);g.stroke();}});
  g.globalAlpha=1;
}
const RECIPES={
  ashlar:{size:512,rep:8,aniso:8,k:2.6,
    art(g,n,m,c,r){
      const rows=8,rh=n/rows,sw=rh*2,j=rng(3017),d=rng(11),slabs=[];
      for(let q=0;q<rows;q++)for(let i=0;i<4;i++)slabs.push([i*sw+(q&1)*rh+32,q*rh+32,(j()*2-1)*.05,d()]);
      if(m==='a'){
        const gd=g.createLinearGradient(0,0,n,n);gd.addColorStop(0,'#354962');gd.addColorStop(.6,'#29344c');gd.addColorStop(1,'#273045');
        g.fillStyle=gd;g.fillRect(0,0,n,n);
        tile(g,n,()=>{for(const [x,y,v] of slabs){
          g.fillStyle=v>0?'rgba(255,255,255,'+v+')':'rgba(0,0,0,'+-v+')';g.fillRect(x,y,sw,rh);
          g.strokeStyle='#0b1226cc';g.lineWidth=3;g.strokeRect(x,y,sw,rh);
          g.fillStyle='#a7cee338';g.fillRect(x+1.5,y+1.5,sw-3,1);g.fillRect(x+1.5,y+1.5,1,rh-3);
        }});
        for(let i=0;i<12;i++){
          let x=r()*n,y=r()*n,a=r()*PI*2;const len=20+r()*40,pts=[[x,y]];
          for(let s=0;s<5;s++){a+=(r()-.5)*.8;x+=cos(a)*len/5;y+=sin(a)*len/5;pts.push([x,y]);}
          tile(g,n,()=>{g.strokeStyle='#0b122655';g.lineWidth=1;g.beginPath();g.moveTo(...pts[0]);for(const p of pts)g.lineTo(...p);g.stroke();});
        }
        for(let i=0;i<6000;i++){g.fillStyle=i%2?'rgba(255,255,255,.1)':'rgba(0,0,0,.1)';g.fillRect(r()*n,r()*n,1,1);}
      }else{
        g.fillStyle=gr(0);g.fillRect(0,0,n,n);
        tile(g,n,()=>{for(const [x,y,,dm] of slabs){
          for(let k=0;k<5;k++){g.fillStyle=gr(.56+.22*ss(1.5,4,k));g.fillRect(x+1.5+k,y+1.5+k,sw-3-2*k,rh-3-2*k);}
          const cx=x+sw/2,cy=y+rh/2,gd=g.createRadialGradient(cx,cy,0,cx,cy,sw/2);
          gd.addColorStop(0,gr(.78+.04*dm));gd.addColorStop(1,gr(.78));g.fillStyle=gd;g.fillRect(x+6.5,y+6.5,sw-13,rh-13);
        }});
      }
    },
    orm:(h,f)=>[h<.05?.88:.36+.1*f,.08]},
  basket:{size:256,rep:.8,k:1.8,
    art(g,n,m,c,r){
      g.fillStyle=m==='h'?gr(0):'#0b1226';g.fillRect(0,0,n,n);
      bricks(g,n,m,64,4,m==='h'?()=>[.7]:q=>[[58,63,92],1+(q()*2-1)*.06],'#0b1226',1,r,false,8);
    },
    orm:(h,f)=>[h<.05?.9:.55,0]},
  marble:{size:512,rep:2.4,aniso:8,k:.5,c:['#e8dfd0','#8a7f74'],
    art(g,n,m,c,r){
      const v=m==='a'?c[1]:gr(.35);
      g.fillStyle=m==='a'?c[0]:gr(.6);g.fillRect(0,0,n,n);
      if(m==='a')for(let i=0;i<28;i++){
        const x=r()*n,y=r()*n,q=40+r()*90;tile(g,n,()=>{const gd=g.createRadialGradient(x,y,0,x,y,q);gd.addColorStop(0,css(rgb(c[1]),1,.06));gd.addColorStop(1,css(rgb(c[1]),1,0));g.fillStyle=gd;g.fillRect(x-q,y-q,q*2,q*2);});
      }
      for(let i=0;i<10;i++)vein(g,n,r,r()*n,r()*n,220,2.4,1.3,.5,.8,v);
      for(let i=0;i<18;i++)vein(g,n,r,r()*n,r()*n,120,.7,.7,.3,.3,v);
    },
    post:(h,n,s)=>{const f=fbm(n,8,3,.5,s);for(let i=0;i<h.length;i++)h[i]+=f[i]*.05;},
    orm:(h,f)=>[.2+.12*(h<.5?1:0)+.05*f,0]},
  parquet:{size:512,rep:1.2,aniso:8,k:1.6,c:['#6b4226','#2a160c','#8a5a33'],
    art(g,n,m,c,r){
      const mid=rgb(c[0]),lt=rgb(c[2]);
      g.fillStyle=m==='a'?c[1]:gr(0);g.fillRect(0,0,n,n);
      bricks(g,n,m,64,4,m==='h'?q=>[.62+q()*.04]:q=>[lerpc(mid,lt,q()),1+(q()*2-1)*.08],c[1],.5,r,m==='a',8);
    },
    orm:(h,f)=>[h<.05?.85:.36+.08*f,0]},
  carpet:{size:256,rep:.24,k:2.4,
    hmap(n,c,s){
      const h=new Float32Array(n*n),r=rng(s),q=n/32;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const cx=floor(x/8),cy=floor(y/8),over=(cx+cy)&1;
        h[y*n+x]=sin(PI*(over?(x%8)/8:(y%8)/8))*.5+r()*.1;
      }
      return h;
    }},
  damask:{size:256,rep:.8,k:1,c:['#3a0c26','#5e1a3d','#d9a24e'],
    art(g,n,m,c,r){
      const a=m==='a',gilt=c[2];
      g.fillStyle=a?c[0]:gr(.4);g.fillRect(0,0,n,n);
      const motif=(cx,cy)=>{
        g.save();g.translate(cx,cy);
        const drop=()=>{g.beginPath();g.moveTo(0,-52);g.bezierCurveTo(26,-26,30,8,0,30);g.bezierCurveTo(-30,8,-26,-26,0,-52);};
        g.fillStyle=a?c[1]:gr(.72);drop();g.fill();
        g.strokeStyle=a?gilt:gr(.72);g.lineCap='round';g.lineWidth=5;
        for(const s of [1,-1]){g.save();g.scale(s,1);g.beginPath();g.moveTo(0,30);g.bezierCurveTo(20,40,44,30,40,10);g.bezierCurveTo(36,-6,22,-4,24,6);g.stroke();g.restore();}
        g.fillStyle=a?gilt:gr(.72);g.beginPath();g.arc(0,-8,7,0,PI*2);g.fill();
        for(const [x,y] of [[0,-60],[-10,-54],[10,-54]]){g.beginPath();g.arc(x,y,3.5,0,PI*2);g.fill();}
        g.restore();
      };
      motif(64,64);motif(192,192);
      if(a){g.strokeStyle=gilt;g.globalAlpha=.35;g.lineWidth=1.2;tile(g,n,()=>{g.beginPath();for(let k=-8;k<=16;k++){g.moveTo(k*32,0);g.lineTo(k*32+n,n);g.moveTo(k*32,0);g.lineTo(k*32-n,n);}g.stroke();});g.globalAlpha=1;}
    },
    orm:(h,f)=>[h>.55?.32:.78,0]},
  velvet:{size:128,rep:.3,k:.7,
    art(g,n,m,c,r){
      g.fillStyle=gr(.88);g.fillRect(0,0,n,n);
      for(let i=0;i<3000;i++){g.fillStyle=r()<.5?'rgba(0,0,0,.07)':'rgba(255,255,255,.07)';g.fillRect(r()*n,r()*n,1,1);}
      for(let i=0;i<18;i++){const x=r()*n,y=r()*n,a=r()*PI*2,l=24+r()*36;tile(g,n,()=>{g.strokeStyle='rgba(0,0,0,.1)';g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.lineTo(x+cos(a)*l,y+sin(a)*l);g.stroke();});}
      if(m==='h'){g.fillStyle=gr(.5);g.fillRect(0,0,n,n);}
    },
    post:(h,n,s)=>{const f=fbm(n,8,3,.5,s);for(let i=0;i<h.length;i++)h[i]=.5+(f[i]-.5)*.24;},
    orm:()=>[.95,0]},
  enamel:{size:128,rep:.25,k:.45,
    hmap:(n,c,s)=>fbm(n,16,3,.5,s),
    orm:(h,f)=>[.2+.05*f,0]},
  frosted:{size:128,rep:.4,
    art(g,n){
      const d=g.createImageData(n,n),r=rng(5),f=lattice(n,8,9);
      for(let i=0;i<n*n;i++){d.data[i*4]=228;d.data[i*4+1]=244;d.data[i*4+2]=255;d.data[i*4+3]=(.4+.08*f[i])*255;}
      g.putImageData(d,0,0);
      g.strokeStyle='#e4f4ff';g.globalAlpha=.85;g.lineWidth=3;g.strokeRect(8,8,n-16,n-16);
      g.globalAlpha=.35;g.lineWidth=1;tile(g,n,()=>{g.beginPath();for(let k=-8;k<=8;k++){g.moveTo(k*16,0);g.lineTo(k*16+n,n);}g.stroke();});
      g.globalAlpha=1;
    }},
  halo:{size:128,rep:1,mips:false,
    art(g,n){
      const gd=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
      for(const [p,a] of [[0,.68],[.23,.4],[.54,.12],[1,0]])gd.addColorStop(p,'rgba(255,255,255,'+a+')');
      g.fillStyle=gd;g.fillRect(0,0,n,n);
    }},
  atlas:{size:256,rep:1,atlas:true}
};
function atlasData(seed){
  const n=256,d=new Uint8Array(n*n*4),u8=v=>v<0?0:v>255?255:v,r=rng(fnv('atlas|'+seed)),rows=new Float32Array(n),lat=lattice(n,6,41),fb=fbm(n,8,4,.5,43);
  for(let i=0;i<n;i++)rows[i]=r();
  const plate=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const px=x%128,py=y%128,e=min(px,127-px,py,127-py)+.5;
    plate[y*n+x]=150+(r()-.5)*12-110*(1-ss(0,3,e))+14*ss(3,4,e)*(1-ss(4,5,e));
  }
  const riv=[16,48,80,112];
  for(let py=0;py<2;py++)for(let px=0;px<2;px++)for(const a of riv)for(const [u,v] of [[a,9],[a,118],[9,a],[118,a]])
    for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
      const q=hypot(x,y);if(q>=3.2)continue;
      plate[(py*128+v+y)*n+px*128+u+x]+=70*(1-q/3.2)**.7;
    }
  for(let i=0;i<40;i++){
    let x=r()*n,y=r()*n;const a=r()*PI*2,l=10+r()*30,s=(r()<.5?-1:1)*6;
    for(let k=0;k<l;k++){plate[(floor(y)%n+n)%n*n+(floor(x)%n+n)%n]+=s;x+=cos(a);y+=sin(a);}
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,o=i*4,cell=((floor(x/16)+floor(y/16))&1)?(x%16)/16:(y%16)/16;
    d[o]=u8(128+56*(rows[y]*2-1)*(.55+.45*lat[i])+(r()-.5)*20);
    d[o+1]=u8(plate[i]);
    d[o+2]=u8(128+70*(fb[i]*2-1)-(r()<.03?40:0));
    d[o+3]=u8(128+60*sin(PI*cell)+(r()-.5)*20);
  }
  return d;
}
function bake(id,R,n,seed,c){
  const s=fnv(id+'|'+seed),r=rng(s);let albedo=null,h=null;
  if(R.art){
    const a=cv(n),g=a.getContext('2d');R.art(g,n,'a',c,r);albedo=a;
    if(R.k){
      const b=cv(n),q=b.getContext('2d');R.art(q,n,'h',c,rng(s));
      const px=q.getImageData(0,0,n,n).data;h=new Float32Array(n*n);
      for(let i=0;i<h.length;i++)h[i]=px[i*4]/255;
    }
  }else if(R.hmap)h=R.hmap(n,c,s);
  if(h&&R.post)R.post(h,n,s);
  let orm=null;
  if(h&&R.orm){
    const f=fbm(n,8,3,.5,s+7);orm=new Uint8Array(n*n*4);
    for(let i=0;i<h.length;i++){const [g2,b2]=R.orm(h[i],f[i]);orm[i*4]=255;orm[i*4+1]=max(0,min(255,g2*255));orm[i*4+2]=max(0,min(255,b2*255));orm[i*4+3]=255;}
  }
  return {albedo,h,orm};
}
function fin(t,srgb,aniso,mips=true){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.generateMipmaps=mips;
  t.minFilter=mips?T.LinearMipmapLinearFilter:T.LinearFilter;t.magFilter=T.LinearFilter;
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=min(aniso,st.aniso);
  t.userData.shared=true;t.needsUpdate=true;extra.add(t);return t;
}
export function tex(id,o={}){
  const R=RECIPES[id]||{size:4,rep:1},c=o.c||R.c||[],seed=o.seed??7;
  let n=o.size||R.size;if(st.low&&n>=512)n=max(64,n>>1);
  const key=id+'|'+n+'|'+seed+'|'+c.join();
  if(cache.has(key))return cache.get(key);
  const out={rep:R.rep};cache.set(key,out);
  if(typeof document==='undefined'||!RECIPES[id]){for(const k of ['map','normal','orm'])out[k]=one();return out;}
  let data;const b=()=>data||=bake(id,R,n,seed,c),aniso=R.aniso||4,memo={};
  const lazy=(k,f)=>Object.defineProperty(out,k,{enumerable:true,get(){return memo[k]||=f();}});
  lazy('map',()=>{
    if(R.atlas){const t=new T.DataTexture(atlasData(seed),n,n);t.colorSpace=T.NoColorSpace;return fin(t,false,aniso);}
    const a=b().albedo;if(!a)return fin(one(),true,aniso);
    const t=new T.CanvasTexture(a);t.premultiplyAlpha=false;return fin(t,true,aniso,R.mips!==false);
  });
  lazy('normal',()=>{const h=b().h;return fin(h?sobel(h,n,R.k):flat(128,128,255),false,aniso);});
  lazy('orm',()=>{const q=b().orm;if(!q)return fin(one(),false,aniso);return fin(new T.DataTexture(q,n,n),false,aniso);});
  return out;
}
// ---- environment (3a-3): one PMREM, applied only through explicit material.envMap
function buildEnv(gpu,size=256){
  const s=new T.Scene(),own=[];
  const dome=new T.Mesh(new T.SphereGeometry(60,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;void main(){vec3 p=normalize(d),up=vec3(.13,.09,.2),hor=vec3(.62,.24,.36),low=vec3(.07,.04,.1);vec3 c=mix(hor,up,smoothstep(0.,.75,p.y));c=mix(c,low,smoothstep(0.,.35,-p.y));c+=vec3(.3,.2,.08)*exp(-pow((p.y-.12)*5.,2.));gl_FragColor=vec4(c,1.);}'}));
  s.add(dome);own.push(dome);
  const panel=(w,h,col,k,x,y,z)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(col[0],col[1],col[2]).multiplyScalar(k),side:T.DoubleSide,toneMapped:false}));
    m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);own.push(m);
  };
  for(const x of [-16,16])for(const z of [-12,12])panel(14,5,[1,.78,.42],6,x,44,z);
  for(const x of [-40,40])panel(26,1.6,[.35,.9,1],4,x,10,0);
  for(const z of [-40,40])panel(26,1.6,[1,.32,.6],3.5,0,9,z);
  panel(34,16,[1,.62,.45],1.6,0,18,-44);
  const pm=new T.PMREMGenerator(gpu);
  let rt;try{rt=pm.fromScene(s,.03,.1,120,{size});}finally{pm.dispose();for(const m of own){m.geometry.dispose();m.material.dispose();}}
  rt.texture.userData.shared=true;
  return rt;
}
function setEnv(rt){st.rt=rt;st.env=rt?rt.texture:null;}
export function attach(gpu){
  let coarse=false;
  try{coarse=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;}catch{}
  const caps=gpu?.capabilities;
  st.low=coarse||(caps?.maxTextureSize||4096)<4096;
  st.aniso=max(1,min(8,caps?.getMaxAnisotropy?.()||1));
  if(!gpu)return;
  st.gpu=gpu;
  if(attached.has(gpu))return setEnv(attached.get(gpu));
  let rt=null;
  try{rt=buildEnv(gpu,st.low?128:256);}catch{rt=null;}
  attached.set(gpu,rt);setEnv(rt);
}
export function release(gpu){
  for(const t of extra)t.dispose();
  extra.clear();
  for(const g of geos.values())g.dispose();
  for(const m of neons.values())m.dispose();
  geos.clear();neons.clear();cache.clear();
  try{(gpu&&attached.get(gpu)||st.rt)?.dispose();}catch{}
  if(gpu)attached.delete(gpu);
  setEnv(null);st.gpu=null;
}
// ---- detail() (3a-4): world-space onBeforeCompile patch
const MASK={brushed:[1,0,0,0],plate:[0,1,0,0],grain:[0,0,1,0],weave:[0,0,0,1]};
const FIN={metal:[.85,.27,0,1],gloss:[.1,.2,0,0],cloth:[0,.92,.5,0],stone:[0,.34,0,0]};
const arch={kind:'grain',scale:1.1,bump:.5,tone:.1,mottle:.07,rough:.13,ao:.3,aoH:1.8,jitter:.05,finish:true};
export const presets={
  arch,
  hull:{kind:'plate',scale:1,bump:.85,tone:.32,rough:.22,ao:.25,aoH:1.2,chamfer:.02},
  cloth:{kind:'weave',scale:4,bump:.6,tone:.12,sheen:[.9,.4,.5,.45],finish:true},
  glass:{fresnel:[.14,.7,3],bump:0,tone:0,ibl:0},
  floorFill:{bump:0,tone:0,ibl:.15},
  lambert:{kind:'grain',bump:.4,tone:.08,ao:.25,jitter:.05},
  baked:{kind:'grain',scale:1.1,bump:.4,tone:.08,ao:.25}
};
// Two sets: an ibl-only patch (family rows without detail) must not block a later detail(), which supersedes it.
const patchedD=new WeakSet(),patchedI=new WeakSet();
function chain(m,key,fn){
  // An own key function (a lane's patch) is called on every read; the default key is the previous patch source.
  const prev=m.onBeforeCompile,own=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey');
  const prevKey=own?m.customProgramCacheKey:null,src=own?'':prev.toString();
  m.onBeforeCompile=(sh,r)=>{prev.call(m,sh,r);fn(sh);};
  m.customProgramCacheKey=()=>(own?prevKey.call(m):src)+(typeof key==='function'?key():key);
  m.needsUpdate=true;
}
const inj=(s,tok,add)=>s.replace(tok,tok+'\n'+add);
const cfg=(m,o)=>{
  const c={kind:'grain',scale:1,bump:.5,tone:.1,mottle:0,rough:.12,ao:0,aoH:1.8,period:0,chamfer:0,jitter:0,tri:false,finish:false,sheen:null,fresnel:null,ibl:1,fade:[26,72],...(typeof o==='string'?presets[o]:o)};
  if(st.low){c.bump=0;c.mottle=0;}
  return c;
};
const flags=c=>'sd1'+c.kind[0]+(c.tri?'t':'')+(c.chamfer>0?'c':'')+(c.finish?'f':'')+(c.sheen?'s':'')+(c.fresnel?'g':'')+(c.ao>0?'a':'')+(c.mottle>0?'m':'')+(c.jitter>0?'j':'')+(c.bump>0?'b':'');
function dtlPatch(sh,c,std){
  const A=once('dtl-atlas',()=>tex('atlas').map);
  Object.assign(sh.uniforms,{uDtl:{value:A},uDm:{value:new T.Vector4(...MASK[c.kind])},uDs:{value:c.scale},uDb:{value:c.bump},uDt:{value:c.tone},uDo:{value:c.mottle},uDr:{value:c.rough},
    uDa:{value:new T.Vector3(c.ao,c.aoH,c.period)},uDc:{value:c.chamfer},uDj:{value:c.jitter},uDf:{value:new T.Vector2(...c.fade)},uDi:{value:c.ibl},
    uDsh:{value:new T.Vector4(...(c.sheen||[0,0,0,0]))},uDg:{value:new T.Vector3(...(c.fresnel||[1,1,1]))}});
  const F=c.finish,H=c.chamfer>0;
  let v='varying vec3 vDwp;varying vec3 vDwn;varying float vDj;'+(H?'uniform float uDc;attribute vec3 inset;':'')+(F?'attribute vec4 aFinish;varying vec4 vFin;':'');
  let vs=sh.vertexShader;
  vs=inj(vs,'#include <beginnormal_vertex>','vec3 dN0=objectNormal;vec3 dS=vec3(1.);float dIn=0.;'+(H?'\n#ifdef USE_INSTANCING\ndS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#endif\ndIn=dot(inset,inset);if(dIn>0.)objectNormal=normalize(objectNormal*dS);':''));
  if(H)vs=inj(vs,'#include <begin_vertex>','if(dIn>0.){vec3 dk=min(vec3(uDc)/dS,vec3(.42));transformed-=sign(position)*inset*dk;}');
  vs=inj(vs,'#include <project_vertex>','{vec4 dw=vec4(transformed,1.);vec3 dn=dN0;\n#ifdef USE_INSTANCING\ndw=instanceMatrix*dw;dn=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz))*dn;vDj=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453);\n#else\nvDj=.5;\n#endif\ndw=modelMatrix*dw;vDwp=dw.xyz;vDwn=normalize(mat3(modelMatrix)*dn);'+(F?'vFin=aFinish;':'')+'}');
  sh.vertexShader=v+'\n'+vs;
  const samp=c.tri?'vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return dot(texture2D(uDtl,p.zy*sc),mk)*w.x+dot(texture2D(uDtl,p.xz*sc),mk)*w.y+dot(texture2D(uDtl,p.xy*sc),mk)*w.z;':'vec3 q=abs(n);vec2 u=q.y>=q.x&&q.y>=q.z?p.xz:q.x>=q.z?p.zy:p.xy;return dot(texture2D(uDtl,u*sc),mk);';
  const fd='varying vec3 vDwp;varying vec3 vDwn;varying float vDj;'+(F?'varying vec4 vFin;':'')+'uniform sampler2D uDtl;uniform vec4 uDm;uniform vec4 uDsh;uniform vec3 uDa;uniform vec3 uDg;uniform vec2 uDf;uniform float uDs,uDb,uDt,uDo,uDr,uDj,uDi;'
   +'float dtS(vec3 p,vec3 n,float sc,vec4 mk){'+samp+'}'
   +'vec3 dtBump(vec3 sp,vec3 sn,vec2 dh,float fd){vec3 sx=normalize(dFdx(sp)),sy=normalize(dFdy(sp)),r1=cross(sy,sn),r2=cross(sn,sx);float det=dot(sx,r1)*fd;vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*sn-g);}';
  let fs=sh.fragmentShader;
  fs=inj(fs,'#include <color_fragment>','float dtF=1.-smoothstep(uDf.x,uDf.y,length(vViewPosition));float dtSc=uDs;vec4 dtM=uDm;'+(F?'if(vFin.w>.5){dtM=vec4(1.,0.,0.,0.);dtSc=uDs*2.;}':'')
    +'float dtH=dtS(vDwp,vDwn,dtSc,dtM);float dtMo=uDo>0.?dtS(vDwp,vDwn,uDs*.11,vec4(0.,0.,1.,0.)):.5;'
    +'diffuseColor.rgb*=(1.+(uDt*(dtH-.5)*2.+uDo*(dtMo-.5)*2.)*dtF)*(1.+(vDj-.5)*uDj);');
  if(std)fs=inj(fs,'#include <metalnessmap_fragment>','roughnessFactor=clamp(roughnessFactor+(dtH-.5)*uDr*dtF,.04,1.);'+(F?'if(vFin.y>.001){metalnessFactor=vFin.x;roughnessFactor=clamp(vFin.y+(dtH-.5)*uDr*dtF,.04,1.);}':''));
  if(c.bump>0)fs=inj(fs,'#include <normal_fragment_maps>','normal=dtBump(-vViewPosition,normal,vec2(dFdx(dtH),dFdy(dtH))*uDb*dtF,faceDirection);');
  fs=inj(fs,'#include <lights_fragment_maps>','\n#if defined(RE_IndirectDiffuse)\niblIrradiance*=uDi;\n#endif');
  if(c.ao>0)fs=inj(fs,'#include <aomap_fragment>','float dtV=1.-abs(vDwn.y);float dtY=uDa.z>0.?mod(vDwp.y,uDa.z):vDwp.y;float dtA=1.-uDa.x*dtV*(1.-smoothstep(0.,uDa.y,dtY));reflectedLight.indirectDiffuse*=dtA;reflectedLight.indirectSpecular*=dtA;');
  let tail='';
  if(c.sheen)tail+='outgoingLight+=uDsh.rgb*uDsh.a*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)'+(F?'*vFin.z':'')+';';
  if(c.fresnel)tail+='diffuseColor.a=mix(uDg.x,uDg.y,pow(1.-saturate(dot(normal,normalize(vViewPosition))),uDg.z));';
  if(tail)fs=fs.replace('#include <opaque_fragment>',tail+'\n#include <opaque_fragment>');
  sh.fragmentShader=fd+'\n'+fs;
}
function apply(m){
  if(patchedD.has(m)){m.needsUpdate=true;return;}
  patchedD.add(m);
  const std=!!m.isMeshStandardMaterial;
  chain(m,()=>flags(m.userData.dtl),sh=>dtlPatch(sh,m.userData.dtl,std));
}
export function detail(m,o={}){m.userData.dtl=cfg(m,o);apply(m);return m;}
export function redetail(clone){if(clone.userData?.dtl)apply(clone);return clone;}
function iblOnly(m,v){
  if(patchedD.has(m)||patchedI.has(m))return m;
  patchedI.add(m);
  chain(m,'sd1i',sh=>{if(m.userData.dtl)return;sh.uniforms.uDi={value:v};sh.fragmentShader='uniform float uDi;\n'+inj(sh.fragmentShader,'#include <lights_fragment_maps>','\n#if defined(RE_IndirectDiffuse)\niblIrradiance*=uDi;\n#endif');});
  return m;
}
// ---- chamfer geometry (3a-5): one source for the shader (inset attribute) and the CPU bake
const E=[[1,0,0],[0,1,0],[0,0,1]];
function chamferGeo(top){
  const pos=[],nor=[],ins=[],idx=[];
  const quad=(vs,n)=>{
    const b=pos.length/3;
    for(const [p,i] of vs){pos.push(...p);ins.push(...i);nor.push(...n);}
    const seq=vs.length===4?[0,1,2,0,2,3]:[0,1,2];
    for(let t=0;t<seq.length;t+=3){
      const q=[0,1,2].map(k=>{const [p,i]=vs[seq[t+k]];return p.map((v,a)=>v-Math.sign(v)*i[a]*.1);});
      const u=q[1].map((v,a)=>v-q[0][a]),w=q[2].map((v,a)=>v-q[0][a]);
      const cx=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
      const f=cx[0]*n[0]+cx[1]*n[1]+cx[2]*n[2]<0;
      idx.push(b+seq[t],b+seq[t+(f?2:1)],b+seq[t+(f?1:2)]);
    }
  };
  const nrm=v=>{const l=hypot(...v);return v.map(x=>x/l);};
  const P=(a,s,b,sb,c,sc)=>{const p=[0,0,0];p[a[0]]=a[1]*.5;p[b]=sb*.5;p[c]=sc*.5;return p;};
  if(top){
    const Y=[0,1,0];
    for(const [A,s] of [[0,1],[0,-1],[2,1],[2,-1]]){
      const B=A===0?2:0,n=[0,0,0];n[A]=s;
      const v=(b,y)=>{const p=[0,y*.5,0];p[A]=s*.5;p[B]=b*.5;return [p,y>0?Y:[0,0,0]];};
      quad([v(-1,-1),v(1,-1),v(1,1),v(-1,1)],n);
      const t=(b,k)=>{const p=[0,.5,0];p[A]=s*.5;p[B]=b*.5;return [p,k];};
      const m=b=>{const p=[0,.5,0];p[A]=s*.5;p[B]=b*.5;return [p,[1,0,1]];};
      quad([t(-1,Y),t(1,Y),m(1),m(-1)],nrm([A===0?s:0,1,A===2?s:0]));
    }
    quad([[[-.5,.5,-.5],[1,0,1]],[[-.5,.5,.5],[1,0,1]],[[.5,.5,.5],[1,0,1]],[[.5,.5,-.5],[1,0,1]]],[0,1,0]);
    quad([[[-.5,-.5,-.5],[0,0,0]],[[.5,-.5,-.5],[0,0,0]],[[.5,-.5,.5],[0,0,0]],[[-.5,-.5,.5],[0,0,0]]],[0,-1,0]);
  }else{
    for(let a=0;a<3;a++)for(const s of [1,-1]){
      const b=(a+1)%3,c=(a+2)%3,n=[0,0,0],iv=[1,1,1];n[a]=s;iv[a]=0;
      const v=(x,y)=>{const p=[0,0,0];p[a]=s*.5;p[b]=x*.5;p[c]=y*.5;return [p,iv];};
      quad([v(-1,-1),v(1,-1),v(1,1),v(-1,1)],n);
    }
    for(const [a,b] of [[0,1],[0,2],[1,2]]){
      const c=3-a-b;
      for(const sa of [1,-1])for(const sb of [1,-1]){
        const n=[0,0,0];n[a]=sa;n[b]=sb;
        const ja=[1,1,1],jb=[1,1,1];ja[a]=0;jb[b]=0;
        const v=(k,j)=>{const p=[0,0,0];p[a]=sa*.5;p[b]=sb*.5;p[c]=k*.5;return [p,j];};
        quad([v(-1,ja),v(1,ja),v(1,jb),v(-1,jb)],nrm(n));
      }
    }
    for(const sa of [1,-1])for(const sb of [1,-1])for(const sc of [1,-1]){
      const p=[sa*.5,sb*.5,sc*.5];
      quad([[p,[0,1,1]],[p,[1,0,1]],[p,[1,1,0]]],nrm([sa,sb,sc]));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('inset',new T.Float32BufferAttribute(ins,3));g.setIndex(idx);g.userData.shared=true;
  return g;
}
export function chamferBox(kind='full'){
  const k=kind==='top'?'top':'full';
  if(!geos.has(k))geos.set(k,chamferGeo(k==='top'));
  return geos.get(k);
}
export function chamferBake(w,h,d,bev){
  const g=chamferBox('full').clone(),p=g.attributes.position,i=g.attributes.inset,s=[w,h,d];
  g.deleteAttribute('inset');g.userData={};
  for(let v=0;v<p.count;v++)for(let a=0;a<3;a++){
    const q=p.getComponent(v,a),dk=min(bev/s[a],.42);
    p.setComponent(v,a,(q-Math.sign(q)*i.getComponent(v,a)*dk)*s[a]);
  }
  g.computeBoundingSphere();
  return g;
}
// Writes a constant aFinish for a geometry that lacks one, so finish:true presets never read an undefined attribute.
// code: a class name (metal, gloss, cloth, stone), a 4-number array, or omitted for no finish. Mutates the geometry; clone shared ones first.
export function finishAttr(geometry,code){
  if(geometry.attributes.aFinish)return geometry;
  const v=Array.isArray(code)?code:FIN[code]||[0,0,0,0],n=geometry.attributes.position.count,a=new Float32Array(n*4);
  for(let i=0;i<n;i++)a.set(v,i*4);
  geometry.setAttribute('aFinish',new T.BufferAttribute(a,4));
  return geometry;
}
export function finishByTint(mesh,classes){
  mesh.geometry=mesh.geometry.clone();
  if(!mesh.isInstancedMesh){
    const c=mesh.material?.color,hit=c&&Object.keys(classes).find(k=>classes[k].some(h=>{const q=new T.Color(h);return (q.r-c.r)**2+(q.g-c.g)**2+(q.b-c.b)**2<.004;}));
    finishAttr(mesh.geometry,hit);return;
  }
  const col=mesh.instanceColor,n=mesh.count,a=new Float32Array(n*4),c=new T.Color(),near={};
  for(const k in classes)near[k]=classes[k].map(h=>new T.Color(h));
  if(col)for(let i=0;i<n;i++){
    c.fromBufferAttribute(col,i);
    for(const k in near){
      if(near[k].some(q=>(q.r-c.r)**2+(q.g-c.g)**2+(q.b-c.b)**2<.004)){a.set(FIN[k],i*4);break;}
    }
  }
  mesh.geometry.setAttribute('aFinish',new T.InstancedBufferAttribute(a,4));
}
export function jitter(mesh,{v=.06,h=.01}={}){
  const m=new T.Matrix4(),c=new T.Color(),hs={},fr=x=>x-floor(x);
  if(!mesh.instanceColor)return;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);const e=m.elements,x=e[12],y=e[13],z=e[14];
    const a=fr(sin(x*12.9898+y*78.233+z*37.719)*43758.5453),b=fr(sin(x*39.346+y*11.135+z*83.155)*24634.6345);
    mesh.getColorAt(i,c);c.getHSL(hs);
    c.setHSL(hs.h+(b*2-1)*h,hs.s,max(0,min(1,hs.l*(1+(a*2-1)*v))));
    mesh.setColorAt(i,c);
  }
  mesh.instanceColor.needsUpdate=true;
}
export function neon(hex){
  if(!neons.has(hex)){const m=new T.MeshBasicMaterial({color:new T.Color(hex).lerp(new T.Color(1,1,1),.35),toneMapped:false});m.userData.shared=true;neons.set(hex,m);}
  return neons.get(hex);
}
export function settle(root){
  root.traverse(o=>{
    if(!o.material)return;
    for(const m of [o.material].flat())
      if(m.toneMapped&&(m.isMeshBasicMaterial||m.isSpriteMaterial||m.isPointsMaterial||m.isLineBasicMaterial)){m.toneMapped=false;m.needsUpdate=true;}
  });
}
// ---- family table (3a-6)
const FAM={
  'floor.ashlar':{t:'ashlar',s:['map','normal','orm'],r:1,mt:1,ns:.9,env:.55,ibl:.15},
  'floor.carpet':{t:'carpet',s:['normal'],r:.93,mt:0,ns:1,env:.05,ibl:.1},
  'floor.marble':{t:'marble',s:['map','normal','orm'],r:1,mt:1,ns:.35,env:.7,ibl:.18},
  'floor.parquet':{t:'parquet',s:['map','normal','orm'],r:1,mt:1,ns:1,env:.55,ibl:.18},
  'floor.basket':{t:'basket',s:['map','normal','orm'],r:1,mt:1,ns:1,env:.45,ibl:.15},
  arch:{r:.58,mt:.08,env:1,ibl:.12,d:'arch'},
  'wall.damask':{t:'damask',s:['map','normal','orm'],r:1,mt:1,ns:1,env:.2,ibl:.1},
  'wall.velvet':{t:'velvet',s:['map'],r:.95,mt:0,env:.1,ibl:.1,d:'cloth'},
  hull:{r:.42,mt:.55,env:1,ibl:.08,d:'hull'},
  brass:{r:.3,mt:.85,env:1.15,ibl:1,d:{...presets.baked,kind:'brushed',scale:2}},
  glass:{env:2,ibl:0,d:'glass'},
  gloss:{r:.12,mt:0,env:1.2,ibl:0},
  host:{env:.5,ibl:.5}
};
const SLOT={map:'map',normal:'normalMap',orm:'roughnessMap'};
function variant(t,rx,ry){
  const k=t.uuid+'|'+rx.toFixed(3)+'|'+ry.toFixed(3);
  return once(k,()=>{const v=t.clone();v.repeat.set(rx,ry);v.userData.shared=true;return v;});
}
export function family(m,name,over={}){
  const f=FAM[name];
  if(!f)return m;
  const {w,h,maps,map,env,ibl,frosted,roughness,metalness,detail:dOver,...rest}=over,std=!!m.isMeshStandardMaterial;
  const useMaps=(maps??map)!==false,pick=dOver!==undefined?dOver:f.d;
  if(name==='glass'&&std){
    Object.assign(m,{color:new T.Color(0xbfe6ff),transparent:true,opacity:.16,roughness:.06,metalness:0,depthWrite:false,side:T.FrontSide});
    if(frosted){m.map=tex('frosted').map;m.roughness=.45;}
  }
  if(std){
    if(f.r!==undefined)m.roughness=roughness??f.r;
    if(f.mt!==undefined)m.metalness=metalness??f.mt;
  }
  if(f.t&&useMaps&&std){
    const set=tex(f.t),rx=w?w/set.rep:0,ry=h?h/set.rep:0;
    for(const s of f.s){
      const t=set[s];m[SLOT[s]]=rx?variant(t,rx,ry):t;
      if(s==='orm')m.metalnessMap=m.roughnessMap;
    }
    if(f.ns!==undefined)m.normalScale.set(f.ns,f.ns);
  }
  const dol=!!pick;
  if(std&&st.env){m.envMap=st.env;m.envMapIntensity=env??f.env;}
  if(dol){
    const base=typeof pick==='string'?(pick==='arch'&&!std?presets.lambert:presets[pick]):pick;
    const d={...base,ibl:ibl??f.ibl,...rest};
    if(name==='glass'&&frosted)d.fresnel=[.4,.7,3];
    detail(m,d);
  }else if(std&&st.env)iblOnly(m,ibl??f.ibl);
  m.needsUpdate=true;
  return m;
}
