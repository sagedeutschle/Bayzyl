// Ornament baker and relief atlas (Lane 3a, 3a-7). Pieces are merged into at most three meshes
// per baker (matte, metal, glow) and per optional region chunk.
import * as T from 'three';
import * as S from './surface.js';
const {PI,sin,cos,min,max}=Math;
export const TILE={flute:0,key:1,sun:2,chev:3,solid:4,rosette:5,dentil:6,niche:7,rope:8,stud:9,panel:10,laurel:11,port:12,stone:13,balust:14,stripe:15};
const N=1024,CELL=256,GUT=4,IN=CELL-GUT*2,ink='#d8d8d8',dark='rgba(40,40,52,.9)';
const PAINT=[
  g=>{for(let i=0;i<7;i++){const w=IN/7,x=i*w,gd=g.createLinearGradient(x,0,x+w,0);gd.addColorStop(0,'rgba(216,216,216,.15)');gd.addColorStop(.5,'rgba(216,216,216,1)');gd.addColorStop(1,'rgba(216,216,216,.15)');g.fillStyle=gd;g.fillRect(x,0,w,IN);g.fillStyle=dark;g.fillRect(x+w-2,0,2,IN);}},
  g=>{g.strokeStyle=ink;g.lineWidth=3;g.beginPath();const w=IN/8;for(let i=0;i<8;i++){const x=i*w;g.moveTo(x,IN*.7);g.lineTo(x,IN*.3);g.lineTo(x+w*.75,IN*.3);g.lineTo(x+w*.75,IN*.55);g.lineTo(x+w*.4,IN*.55);g.lineTo(x+w*.4,IN*.45);g.moveTo(x+w*.75,IN*.7);g.lineTo(x+w,IN*.7);}g.stroke();},
  g=>{g.fillStyle=ink;for(let i=0;i<15;i++){const a=PI+PI*(i+.5)/15,l=IN*(i%2?.62:.92);g.beginPath();g.moveTo(IN/2,IN);g.lineTo(IN/2+cos(a-.07)*l,IN+sin(a-.07)*l);g.lineTo(IN/2+cos(a+.07)*l,IN+sin(a+.07)*l);g.fill();}g.strokeStyle=ink;g.lineWidth=6;g.beginPath();g.arc(IN/2,IN,IN*.18,PI,0);g.stroke();},
  g=>{g.strokeStyle=ink;g.lineWidth=12;g.lineJoin='miter';for(let i=0;i<3;i++){g.beginPath();g.moveTo(IN*.1,IN*(.25+i*.2));g.lineTo(IN/2,IN*(.5+i*.2));g.lineTo(IN*.9,IN*(.25+i*.2));g.stroke();}},
  g=>{g.fillStyle='#fff';g.fillRect(0,0,IN,IN);},
  g=>{g.fillStyle=ink;for(let i=0;i<12;i++){g.save();g.translate(IN/2,IN/2);g.rotate(PI*i/6);g.beginPath();g.ellipse(0,-IN*.28,IN*.07,IN*.17,0,0,PI*2);g.fill();g.restore();}g.strokeStyle=ink;g.lineWidth=6;g.beginPath();g.arc(IN/2,IN/2,IN*.46,0,PI*2);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(IN/2,IN/2,IN*.1,0,PI*2);g.fill();},
  g=>{for(let i=0;i<12;i++){const w=IN/12;g.fillStyle='rgba(40,40,52,.5)';g.fillRect(i*w+w*.2+1,IN*.3+1,w*.6,IN*.4);g.fillStyle=ink;g.fillRect(i*w+w*.2,IN*.3,w*.6,IN*.4);}},
  g=>{const d=()=>{g.beginPath();g.moveTo(IN*.1,IN);g.lineTo(IN*.1,IN*.4);g.arc(IN/2,IN*.4,IN*.4,PI,0);g.lineTo(IN*.9,IN);g.closePath();};d();const gd=g.createLinearGradient(0,0,IN,0);gd.addColorStop(0,'rgba(20,20,30,.25)');gd.addColorStop(1,'rgba(20,20,30,.95)');g.fillStyle=gd;g.fill();g.strokeStyle=ink;g.lineWidth=6;g.stroke();g.fillStyle=ink;g.fillRect(IN*.1,IN*.4,5,IN*.6);},
  g=>{g.strokeStyle=ink;g.lineWidth=8;g.beginPath();for(let x=-IN;x<IN*2;x+=IN/8){g.moveTo(x,IN);g.lineTo(x+IN/4,0);}g.stroke();g.strokeStyle=dark;g.lineWidth=2;g.beginPath();for(let x=-IN;x<IN*2;x+=IN/8){g.moveTo(x+IN/8,IN);g.lineTo(x+IN/8+IN/4,0);}g.stroke();},
  g=>{for(let r=0;r<3;r++)for(let i=0;i<10;i++){const x=IN*(i+.5)/10,y=IN*(r+1)/4;g.fillStyle=ink;g.beginPath();g.arc(x,y,IN*.02,0,PI*2);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(x-1.5,y-1.5,IN*.008,0,PI*2);g.fill();}},
  g=>{g.fillStyle=ink;g.fillRect(0,0,IN,IN);g.fillStyle='rgba(255,255,255,.9)';g.fillRect(0,0,IN,5);g.fillRect(0,0,5,IN);g.fillStyle='rgba(30,30,40,.8)';g.fillRect(0,IN-5,IN,5);g.fillRect(IN-5,0,5,IN);g.fillStyle='rgba(230,230,230,1)';g.fillRect(5,5,IN-10,IN-10);},
  g=>{g.fillStyle=ink;for(const s of [1,-1])for(let i=0;i<7;i++){g.save();g.translate(IN/2,IN*(.9-i*.12));g.scale(s,1);g.rotate(-.6);g.beginPath();g.ellipse(IN*.14,0,IN*.14,IN*.05,0,0,PI*2);g.fill();g.restore();}g.fillRect(IN/2-2,IN*.1,4,IN*.85);},
  g=>{g.strokeStyle=ink;g.lineWidth=10;g.beginPath();g.arc(IN/2,IN/2,IN*.42,0,PI*2);g.stroke();g.fillStyle=ink;for(let i=0;i<8;i++){g.beginPath();g.arc(IN/2+cos(PI*i/4)*IN*.42,IN/2+sin(PI*i/4)*IN*.42,IN*.045,0,PI*2);g.fill();}},
  g=>{g.fillStyle=ink;g.fillRect(0,0,IN,IN);g.fillStyle='rgba(40,40,52,.7)';for(let r=0;r<6;r++){g.fillRect(0,r*IN/6,IN,3);for(let i=0;i<4;i++)g.fillRect(((i+(r&1)*.5)*IN/4)%IN,r*IN/6,3,IN/6);}},
  g=>{g.fillStyle='#fff';g.fillRect(0,IN*.08,IN,IN*.1);g.fillRect(0,IN*.86,IN,IN*.14);for(let i=0;i<12;i++){const x=IN*(i+.5)/12;g.beginPath();g.ellipse(x,IN*.5,IN*.025,IN*.3,0,0,PI*2);g.fill();g.fillRect(x-IN*.012,IN*.18,IN*.024,IN*.68);}},
  g=>{g.fillStyle=ink;for(let i=0;i<8;i++)g.fillRect(i*IN/8,0,IN/16,IN);}
];
export function atlas(){
  return S.once('trim:atlas',()=>{
    if(typeof document==='undefined')return null;
    const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
    PAINT.forEach((p,i)=>{
      const t=document.createElement('canvas');t.width=t.height=IN;p(t.getContext('2d'));
      const x=(i%4)*CELL,y=(i>>2)*CELL;
      g.drawImage(t,x+GUT,y+GUT);
      // The gutter repeats the tile's edge pixels so mip levels never bleed a neighbouring tile.
      g.drawImage(t,0,0,1,IN,x,y+GUT,GUT,IN);g.drawImage(t,IN-1,0,1,IN,x+CELL-GUT,y+GUT,GUT,IN);
      g.drawImage(t,0,0,IN,1,x+GUT,y,IN,GUT);g.drawImage(t,0,IN-1,IN,1,x+GUT,y+CELL-GUT,IN,GUT);
    });
    const tx=new T.CanvasTexture(c);tx.flipY=false;tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;tx.generateMipmaps=true;
    tx.minFilter=T.LinearMipmapLinearFilter;tx.wrapS=tx.wrapT=T.ClampToEdgeWrapping;tx.userData.shared=true;return tx;
  });
}
const rectOf=i=>{const x=(i%4)*CELL+GUT,y=(i>>2)*CELL+GUT;return [x/N,y/N,(x+IN)/N,(y+IN)/N];};
const SWEEPS={
  skirting:[[0,0],[.08,0],[.08,.07],[.05,.1],[.05,.2],[.02,.22],[0,.22]],
  dado:[[0,0],[.06,0],[.09,.025],[.09,.055],[.06,.08],[0,.08]],
  cornice:[[0,0],[.1,0],[.1,.05],[.19,.05],[.19,.11],[.3,.11],[.3,.17],[.4,.2],[.4,.26],[0,.26]],
  cove:[[0,0],[.22,0],[.2,.05],[.15,.11],[.09,.17],[.03,.21],[0,.22]],
  rail:[[0,0],[.07,0],[.09,.03],[.09,.07],[.07,.1],[0,.1]]
};
const FINS=['matte','metal','glow'];
export function baker(tag){
  const bk={matte:[],metal:[],glow:[]},bevels=new Map(),col=new T.Color(),m4=new T.Matrix4(),nm=new T.Matrix3(),eu=new T.Euler(),q=new T.Quaternion(),v3=new T.Vector3(),one=new T.Vector3(1,1,1),sc=new T.Vector3();
  const solid=rectOf(TILE.solid),sx=(solid[0]+solid[2])/2,sy=(solid[1]+solid[3])/2;
  // geo: BufferGeometry in piece space. uv: 'solid' pins every vertex to the opaque tile; an array maps the tile rect.
  function add(fin,geo,c,x,y,z,yaw,pitch,roll,scale,uv){
    const f=bk[FINS.includes(fin)?fin:'matte'];
    eu.set(pitch,yaw,roll,'YXZ');q.setFromEuler(eu);
    m4.compose(v3.set(x,y,z),q,scale||one);nm.getNormalMatrix(m4);
    const P=geo.attributes.position,Nn=geo.attributes.normal,U=geo.attributes.uv,n=P.count,I=geo.index;
    const rec={pos:new Float32Array(n*3),nor:new Float32Array(n*3),col:new Float32Array(n*3),uv:new Float32Array(n*2),idx:null,box:[1e9,1e9,1e9,-1e9,-1e9,-1e9],x,z};
    col.set(c);
    const p=new T.Vector3(),nn=new T.Vector3();
    for(let i=0;i<n;i++){
      p.fromBufferAttribute(P,i).applyMatrix4(m4);nn.fromBufferAttribute(Nn,i).applyMatrix3(nm).normalize();
      rec.pos.set([p.x,p.y,p.z],i*3);rec.nor.set([nn.x,nn.y,nn.z],i*3);rec.col.set([col.r,col.g,col.b],i*3);
      if(uv==='solid')rec.uv.set([sx,sy],i*2);
      else if(uv&&U)rec.uv.set([uv[0]+(uv[2]-uv[0])*U.getX(i),uv[1]+(uv[3]-uv[1])*(1-U.getY(i))],i*2);
      for(let a=0;a<3;a++){rec.box[a]=min(rec.box[a],p.getComponent(a));rec.box[a+3]=max(rec.box[a+3],p.getComponent(a));}
    }
    rec.idx=I?Uint32Array.from(I.array):Uint32Array.from({length:n},(_,i)=>i);
    f.push(rec);geo.dispose();
  }
  const flat=(fn)=>{const g=fn();if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));return g;};
  const b={
    box(c,fin,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){add(fin,new T.BoxGeometry(w,h,d),c,x,y,z,yaw,pitch,roll,null,'solid');},
    chamfer(c,fin,x,y,z,w,h,d,bev,yaw=0){
      const k=[w,h,d,bev].map(v=>Math.round(v*1000)).join('|');
      if(!bevels.has(k)&&bevels.size>=40){b.box(c,fin,x,y,z,w,h,d,yaw);return;}
      if(!bevels.has(k))bevels.set(k,S.chamferBake(w,h,d,bev));
      add(fin,bevels.get(k).clone(),c,x,y,z,yaw,0,0,null,'solid');
    },
    cyl(c,fin,x,y,z,r,h,seg=10,rTop=r,yaw=0,pitch=0,roll=0){add(fin,new T.CylinderGeometry(rTop,r,h,seg),c,x,y,z,yaw,pitch,roll,null,'solid');},
    lathe(profile,c,fin,x,y,z,sx2,sy2,sz,seg=10){
      const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),seg);
      add(fin,g,c,x,y,z,0,0,0,sc.set(sx2,sy2,sz).clone(),'solid');
    },
    sweep(key,c,fin,x,y,z,len,yaw,scale=1){
      const pr=SWEEPS[key]||SWEEPS.rail,pts=pr.map(([v,h])=>[v*scale,h*scale]);
      let area=0;pts.forEach((p,i)=>{const o=pts[(i+1)%pts.length];area+=p[0]*o[1]-o[0]*p[1];});
      const pos=[],nor=[],idx=[],sgn=area>0?1:-1;
      pts.forEach((p,i)=>{
        const o=pts[(i+1)%pts.length],dv=o[0]-p[0],dh=o[1]-p[1],l=Math.hypot(dv,dh)||1,nz=sgn*dh/l,ny=-sgn*dv/l,k=pos.length/3;
        pos.push(0,p[1],p[0],len,p[1],p[0],len,o[1],o[0],0,o[1],o[0]);for(let j=0;j<4;j++)nor.push(0,ny,nz);
        // The profile is drawn (v,y) with v along +z; a counter-clockwise outline faces outward with this winding.
        if(sgn>0)idx.push(k,k+1,k+2,k,k+2,k+3);else idx.push(k,k+2,k+1,k,k+3,k+2);
      });
      const tri=T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(p[0],p[1])),[]);
      for(const [sx3,nx] of [[0,-1],[len,1]]){
        const k=pos.length/3;pts.forEach(p=>{pos.push(sx3,p[1],p[0]);nor.push(nx,0,0);});
        for(const t of tri){
          // Face each cap outward whatever order the triangulator returned.
          const [a,c2,d]=t.map(i=>pts[i]),turn=(c2[0]-a[0])*(d[1]-a[1])-(c2[1]-a[1])*(d[0]-a[0]);
          idx.push(...((turn>0)===(nx<0)?t:[t[0],t[2],t[1]]).map(i=>i+k));
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
      g.setIndex(idx);add(fin,g,c,x,y,z,yaw,0,0,null,'solid');
    },
    arch(c,fin,x,y,z,w,rise,thick,depth,yaw,bev=.03){
      const R=(w*w/4+rise*rise)/(2*rise),cy=rise-R,ri=Math.max(.01,R-thick),xi=Math.sqrt(Math.max(0,ri*ri-cy*cy)),a0=Math.atan2(-cy,w/2),a1=Math.atan2(-cy,xi);
      const sh=new T.Shape();sh.moveTo(-w/2,0);
      for(let i=0;i<=10;i++){const a=PI-a0-(PI-2*a0)*i/10;sh.lineTo(cos(a)*R,cy+sin(a)*R);}
      sh.lineTo(xi,0);
      for(let i=0;i<=10;i++){const a=a1+(PI-2*a1)*i/10;sh.lineTo(cos(a)*ri,cy+sin(a)*ri);}
      sh.lineTo(-w/2,0);
      const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:1,curveSegments:10});
      add(fin,g,c,x,y,z,yaw,0,0,null,'solid');
    },
    archPlane(tile,tint,x,y,z,w,h,rise,yaw){
      const R=(w*w/4+rise*rise)/(2*rise),cy=h-R,a0=Math.atan2(h-rise-cy,w/2),pts=[[-w/2,0],[w/2,0],[w/2,h-rise]];
      for(let i=1;i<10;i++){const a=a0+(PI-2*a0)*i/10;pts.push([cos(a)*R,cy+sin(a)*R]);}
      pts.push([-w/2,h-rise]);
      const pos=[0,0,0],uv=[.5,0],idx=[];
      for(const [px,py] of pts){pos.push(px,py,0);uv.push(px/w+.5,py/h);}
      for(let i=1;i<pts.length;i++)idx.push(0,i+1,((i+1)%pts.length)+1);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===2?1:0),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
      add('matte',g,tint,x,y,z,yaw,0,0,null,rectOf(typeof tile==='number'?tile:TILE[tile]));
    },
    quad(tile,tint,x,y,z,w,h,yaw,pitch=0,two=true){
      const g=flat(()=>new T.PlaneGeometry(w,h));
      if(two){
        const bk2=g.clone(),i=bk2.index.array;
        const merged=new T.BufferGeometry(),P=g.attributes.position,Nr=g.attributes.normal,U=g.attributes.uv;
        merged.setAttribute('position',new T.Float32BufferAttribute([...P.array,...P.array],3));
        merged.setAttribute('normal',new T.Float32BufferAttribute([...Nr.array,...Nr.array.map(v=>-v)],3));
        merged.setAttribute('uv',new T.Float32BufferAttribute([...U.array,...U.array],2));
        const back=[];for(let t=0;t<i.length;t+=3)back.push(i[t]+4,i[t+2]+4,i[t+1]+4);
        merged.setIndex([...i,...back]);
        bk2.dispose();g.dispose();
        add('matte',merged,tint,x,y,z,yaw,pitch,0,null,rectOf(typeof tile==='number'?tile:TILE[tile]));
      }else add('matte',g,tint,x,y,z,yaw,pitch,0,null,rectOf(typeof tile==='number'?tile:TILE[tile]));
    },
    build(parent,{region}={}){
      const group=new T.Group();group.name='trim:'+tag;
      for(const fin of FINS){
        const chunks=new Map();
        for(const r of bk[fin]){const k=region?String(region(r.x,r.z)):'';if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(r);}
        for(const [k,list] of chunks){
          let nv=0,ni=0;for(const r of list){nv+=r.pos.length/3;ni+=r.idx.length;}
          const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),col2=new Float32Array(nv*3),uv=new Float32Array(nv*2),idx=new Uint32Array(ni),pieces=new Float32Array(list.length*6);
          let vo=0,io=0;
          list.forEach((r,j)=>{
            pos.set(r.pos,vo*3);nor.set(r.nor,vo*3);col2.set(r.col,vo*3);uv.set(r.uv,vo*2);
            for(let i=0;i<r.idx.length;i++)idx[io+i]=r.idx[i]+vo;
            pieces.set(r.box,j*6);vo+=r.pos.length/3;io+=r.idx.length;
          });
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
          g.setAttribute('color',new T.BufferAttribute(col2,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));
          g.computeBoundingSphere();g.computeBoundingBox();
          let mat;
          if(fin==='glow')mat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
          else if(fin==='metal'){mat=S.family(new T.MeshStandardMaterial({vertexColors:true}),'brass');if(!S.hasEnv()){mat.metalness=.5;mat.roughness=.4;}}
          else mat=S.detail(new T.MeshStandardMaterial({vertexColors:true,map:atlas(),alphaTest:.4,roughness:.62,metalness:.05}),'baked');
          const mesh=new T.Mesh(g,mat);mesh.name='trim:'+tag+':'+fin;mesh.userData.pieces=pieces;if(k)mesh.userData.region=k;
          group.add(mesh);
        }
      }
      parent?.add(group);return group;
    }
  };
  return b;
}
