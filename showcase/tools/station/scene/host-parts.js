import * as T from 'three';

// Host primitive ladder, tapered sweeps, ring lofts and idle spikes (Lane 1).
// QUALITY is the one dial for host triangle spend; PLUS is a preset that is
// not applied unless a caller assigns it into QUALITY.
export const QUALITY={dot:[6,4],nub:[10,6],ball:[14,10],big:[18,13],bigSkin:[34,24],coat:32,radialMax:24,
  furKeepRear:.5,faceKeep:.5,lodKeep:.45,lodFar:8.6,lodNear:7.6,byId:{sum:{lodKeep:.75},street:{lodKeep:.62}}};
export const PLUS={ball:[16,12],big:[22,16],bigSkin:[44,32],coat:40,radialMax:28,furKeepRear:.67};
export const q=(id,key)=>QUALITY.byId[id]?.[key]??QUALITY[key];

const {sin,cos,PI,max,ceil}=Math;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const sm=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};

// A sparse pulse of width w (fraction of the period P). It is zero at t=0 by
// construction, so pause and reduced motion show the rest pose.
export const spike=(t,P,w,seed=0)=>{
  const phi=w+.02+((seed*.618)%1)*(.96-w),u=(t/P+phi)%1;
  return u<w?sin(PI*u/w)**2:0;
};

const P=new T.Vector3(),N=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
const joint=new T.Object3D();

// Add a triangle wound to face along (dx,dy,dz); the sink reads its own positions.
const E0=new T.Vector3(),E1=new T.Vector3(),E2=new T.Vector3();
function face(L,a,b,c,dx,dy,dz,bucket){
  L.pos(a,E0);L.pos(b,E1);L.pos(c,E2);E1.sub(E0);E2.sub(E0);E1.cross(E2);
  if(E1.x*dx+E1.y*dy+E1.z*dz>=0)L.tri(a,b,c,bucket);else L.tri(a,c,b,bucket);
}

// Tapered sweep along a path with point (r<.03) or round (r>=.03) ends.
// Vertices go straight into the layer sink (rig space) as indexed triangles.
export function sweep(L,path,r,ink,opts={}){
  const pts=path.map(([x,y,z])=>new T.Vector3(x,y,z));
  const curve=pts.length===2?new T.LineCurve3(pts[0],pts[1]):new T.CatmullRomCurve3(pts);
  const n=clamp(ceil(curve.getLength()/.05),4,28),frames=curve.computeFrenetFrames(n,false);
  const radial=opts.radial??(r<.012?4:r<.03?6:r<.07?9:12);
  const thin=r<.03,bucket=r<=.0075?'fine':'base',mottle=r>=.03;
  const taper=opts.taper??(u=>thin?.45+.55*sin(PI*u)**.6:1);
  const rings=[],circle=(i,rad,off,k,dir)=>{
    const c=curve.getPointAt(i/n),row=[];
    for(let j=0;j<radial;j++){
      const a=j*2*PI/radial;
      N.copy(frames.normals[i]).multiplyScalar(cos(a)).addScaledVector(frames.binormals[i],sin(a));
      const px=c.x+dir.x*off+N.x*rad*k,py=c.y+dir.y*off+N.y*rad*k,pz=c.z+dir.z*off+N.z*rad*k;
      if(off){A.set(px-c.x,py-c.y,pz-c.z).normalize();row.push(L.vert(px,py,pz,A.x,A.y,A.z,ink,mottle));}
      else row.push(L.vert(px,py,pz,N.x,N.y,N.z,ink,mottle));
    }
    return row;
  };
  const zero=new T.Vector3();
  for(let i=0;i<=n;i++)rings.push(circle(i,max(.0008,r*taper(i/n)),0,1,zero));
  const band=(a,b,dirOf)=>{
    for(let j=0;j<radial;j++){
      const j2=(j+1)%radial;
      L.nor(a[j],N);
      const dx=dirOf?dirOf.x:N.x,dy=dirOf?dirOf.y:N.y,dz=dirOf?dirOf.z:N.z;
      face(L,a[j],a[j2],b[j],dx,dy,dz,bucket);
      face(L,a[j2],b[j2],b[j],dx,dy,dz,bucket);
    }
  };
  for(let i=0;i<n;i++)band(rings[i],rings[i+1]);
  const cap=(i,sign)=>{
    const c=curve.getPointAt(i/n),t=frames.tangents[i],rad=max(.0008,r*taper(i/n));
    const dir=new T.Vector3(t.x*sign,t.y*sign,t.z*sign);
    const fan=(row,at)=>{
      const apex=L.vert(at.x,at.y,at.z,dir.x,dir.y,dir.z,ink,false);
      for(let j=0;j<radial;j++)face(L,row[j],row[(j+1)%radial],apex,dir.x,dir.y,dir.z,bucket);
    };
    if(thin)fan(rings[i],A.copy(c).addScaledVector(dir,rad*.9).clone());
    else{
      const r1=circle(i,rad,.36*r,.86,dir),r2=circle(i,rad,.74*r,.5,dir);
      band(rings[i],r1,dir);band(r1,r2,dir);
      fan(r2,A.copy(c).addScaledVector(dir,.96*r).clone());
    }
  };
  if(opts.cap0!==false)cap(0,-1);
  if(opts.cap1!==false)cap(n,1);
}

// Ring loft. rings are [y,rx,rz] scaled by (sx,sy,sz) and placed with the
// same T*R*S convention stamp() uses. Normals are accumulated per vertex.
export function loft(L,rings,seg,x,y,z,sx,sy,sz,ink,rx=0,ry=0,rz=0,opts={}){
  joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.set(1,1,1);joint.updateMatrix();
  const bucket=opts.bucket??'base',idx=[],pos=[];
  const mottle=opts.mottle??max(sx,sy,sz)>=.03;
  for(const [ry0,a,b] of rings){
    const row=[];
    for(let j=0;j<seg;j++){
      const th=j*2*PI/seg;
      P.set(a*sx*cos(th),ry0*sy,b*sz*sin(th)).applyMatrix4(joint.matrix);
      row.push(pos.length);pos.push(P.x,P.y,P.z);
    }
    idx.push(row);
  }
  const tris=[];
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){
    const j2=(j+1)%seg,a=idx[i][j],b=idx[i][j2],c=idx[i+1][j],d=idx[i+1][j2];
    tris.push([a,b,c],[b,d,c]);
  }
  if(opts.cap){
    const last=idx.at(-1),end=pos.length,m=new T.Vector3();
    for(const v of last)m.add(A.set(pos[v],pos[v+1],pos[v+2]));
    m.multiplyScalar(1/seg);pos.push(m.x,m.y,m.z);
    for(let j=0;j<seg;j++)tris.push([last[j],last[(j+1)%seg],end]);
  }
  // Outward test: a face whose normal points toward the loft centroid is flipped.
  const cen=new T.Vector3();for(let i=0;i<pos.length;i+=3)cen.add(A.set(pos[i],pos[i+1],pos[i+2]));
  cen.multiplyScalar(3/pos.length);
  let score=0;
  for(const [a,b,c] of tris){
    P.set(pos[a],pos[a+1],pos[a+2]);A.set(pos[b],pos[b+1],pos[b+2]).sub(P);
    B.set(pos[c],pos[c+1],pos[c+2]).sub(P);C.crossVectors(A,B);
    score+=C.dot(N.copy(P).sub(cen));
  }
  const flip=score<0;
  const nor=new Float32Array(pos.length);
  for(const t of tris){
    const [a,b,c]=flip?[t[0],t[2],t[1]]:t;
    P.set(pos[a],pos[a+1],pos[a+2]);A.set(pos[b],pos[b+1],pos[b+2]).sub(P);
    B.set(pos[c],pos[c+1],pos[c+2]).sub(P);C.crossVectors(A,B);
    for(const v of [a,b,c]){nor[v]+=C.x;nor[v+1]+=C.y;nor[v+2]+=C.z;}
    t[0]=a;t[1]=b;t[2]=c;
  }
  const ids=new Map();
  for(let v=0;v<pos.length;v+=3){
    N.set(nor[v],nor[v+1],nor[v+2]);
    if(N.lengthSq()<1e-12)N.set(0,1,0);else N.normalize();
    ids.set(v,L.vert(pos[v],pos[v+1],pos[v+2],N.x,N.y,N.z,ink,mottle));
  }
  for(const [a,b,c] of tris)L.tri(ids.get(a),ids.get(b),ids.get(c),bucket);
}
