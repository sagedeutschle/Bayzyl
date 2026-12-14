import * as T from 'three';
const tau=2*Math.PI,pearl=0xffefc3,gold=0xf5ad47,ice=0x76f8ff,ruby=0xff3469;
// Suspended faceted chandeliers, bead curtains and sparkling prisms.
export function lanterns(world,{beam,pill,polo,orb}){
  const parts=[],bloom=[];
  function drop(x,y,z,s,depth,side){
    const n=side?17:27,length=depth*s;
    beam(x,22,z,x,y,z,.055,.055,gold);
    for(let j=0;j<3;j++){
      const r=s*(1-.24*j),h=y-j*length*.25;
      pill(x,h,z,r,r,.106,0x8b503a);
      for(const dy of [-.08,.1])polo(x,h+dy,z,r,r,gold,true);
      for(let i=0;i<n;i++){
        const a=tau*i/n+j*.13,xp=x+Math.cos(a)*r,zp=z+Math.sin(a)*r;
        const dist=(.3+.07*Math.cos(5*a))*length;
        beam(xp,h,zp,xp,h-dist,zp,.012,.012,pearl,true);
        for(let b=0;b<4;b++)parts.push([xp,h-dist*(b+1)/4,zp,s*(b===3?.065:.035),i+j*5+b,b===3&&j===2?side?ice:ruby:pearl]);
        if(!j)beam(x,y+s*.96,z,xp,h,zp,.028,.026,gold);
      }
    }
    orb(x,y-length*.91,z,.18*s,gold,true);
    bloom.push([x,y-.4*length,z,s*4.6,0xffb451],[x,y-.86*length,z,s*1.2,pearl]);
  }
  for(const side of [-1,1]){
    drop(8.9*side,16.7,-1.0,1.58,4.48,false);
    drop(10.9*side,11.58,-8,1.07,4.4,true);
    drop(10*side,16.3,18.7,1.2,3.8,true);
    for(let i=0;i<10;i++)for(const y of [4.32,8.95,13.5,18])
      bloom.push([15.8*side,y,-19+i*4.35,1.72,y===8.95?ice:gold]);
  }
  for(let i=-3;i<=3;i++)bloom.push([i*2,6.95,-16.5,4.8,0xff513c]);
  const gems=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),parts.length);
  const o=new T.Object3D(),col=new T.Color();
  parts.forEach((p,i)=>gems.setColorAt(i,col.set(p[5])));
  gems.frustumCulled=false;
  world.add(gems);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const g=canvas.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  for(const [p,c] of [[0,.6],[.1,.39],[.4,.125],[1,0]])r.addColorStop(p,'rgba(255,255,255,'+c+')');
  g.fillStyle=r;g.fillRect(0,0,128,128);
  const lamps=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,depthWrite:false,
    transparent:true,opacity:.6,side:T.DoubleSide
  }),bloom.length);
  bloom.forEach(([x,y,z,r,tint],i)=>{
    o.position.set(x,y,z);o.rotation.set(0,Math.abs(x)>14?-Math.sign(x)*1.13:0,0);
    o.scale.set(r,r,1);o.updateMatrix();lamps.setMatrixAt(i,o.matrix);lamps.setColorAt(i,col.set(tint));
  });
  world.add(lamps);
  return t=>{
    parts.forEach(([x,y,z,r,phase],i)=>{
      const k=.78+.22*Math.sin(phase+t*2)+.92*Math.max(0,Math.sin(t*4+phase*3.44))**12;
      o.position.set(x,y,z);o.scale.set(r*k,r*2.2,r*k);o.rotation.set(0,phase+t*.37,0);o.updateMatrix();
      gems.setMatrixAt(i,o.matrix);
    });
    gems.instanceMatrix.needsUpdate=true;
  };
}
