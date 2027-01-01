import {localService} from './journey.js';

// The gateposts in rail.js carry the roof. Model the glazing and ridge in
// arc length along the local track so that each bay follows the curve.
export function buildTerminals(T,world){
  const tau=2*Math.PI,track=10.64;
  const colors=[0x41f7ae,0x4ae8ff,0x52fad4,0xff729e,0x71baff,0xe298ff];
  const gilt=0xf5af52,honey=0xffdf98,bronze=0x9c472c,night=0x152541,ivory=0xfff3c6;
  const paint=new T.Color();
  const solid=[],light=[],glass=[];
  function face(batch,color,a,b,c,d){
    paint.set(color);
    const point=p=>batch.push(...p,paint.r,paint.g,paint.b);
    point(a);point(b);point(c);
    if(d){point(c);point(d);point(a);}
  }
  const dialY=.801;
  for(let stop=0;stop<6;stop++){
    const a=stop*tau/6,tint=colors[stop];
    function at(r,y,s){
      const az=a+s/track;
      return [r*Math.cos(az),y,r*Math.sin(az)];
    }
    function block(r,y,s,w,h,d,color,batch=solid){
      const end=x=>[
        at(x,y-h/2,s-d/2),at(x,y+h/2,s-d/2),
        at(x,y+h/2,s+d/2),at(x,y-h/2,s+d/2)];
      const p=end(r+w/2),q=end(r-w/2);
      face(batch,color,...p);face(batch,color,...q.reverse());
      q.reverse();
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(batch,color,q[i],q[j],p[j],p[i]);
      }
    }

    // Fluted capitals, wing braces, and pendants on the existing gantries.
    for(const side of [-1,1]){
      for(const r of [10.335,10.94]){
        block(r,.538,.75*side,.069,.153,.084,gilt);
        block(r,.551,.75*side,.076,.073,.056,tint,light);
        block(r,.594,.75*side,.113,.044,.137,bronze);
        for(const dir of [-1,1]){
          const x=r+.022;
          face(solid,gilt,at(x,.475,.75*side),at(x,.60,.75*side+dir*.162),at(x,.60,.75*side));
        }
      }
      block(track,.906,.75*side,.106,.102,.107,night);
      block(track,.962,.75*side,.081,.04,.081,ivory,light);
      for(let j=0;j<4;j++){
        const b=tau*j/4,c=tau*(j+1)/4;
        face(solid,gilt,at(track+.078*Math.cos(b),.984,.75*side+.078*Math.sin(b)),
          at(track+.078*Math.cos(c),.984,.75*side+.078*Math.sin(c)),at(track,1.124,.75*side));
      }
    }

    // Dark blue glazing with alternating district glass and a gilded ridge.
    const bays=[-.974,-.75,-.375,0,.375,.75,.974];
    const arch=(i,s,p=0)=>{
      const b=i*Math.PI/10;
      return at(track+(.33+p)*Math.cos(b),.629+(.24+p)*Math.sin(b),s);
    };
    for(const [j,s] of bays.entries()){
      const width=j===1||j===5?.024:.013;
      for(let i=0;i<10;i++){
        const u=(x,p)=>arch(i,s+x,p),v=(x,p)=>arch(i+1,s+x,p);
        face(solid,gilt,u(-width,.015),v(-width,.015),v(width,.015),u(width,.015));
        for(const x of [-width,width]){
          face(solid,j%2?gilt:bronze,u(x,-.024),v(x,-.024),v(x,.015),u(x,.015));
        }
        if(!j)continue;
        const prev=bays[j-1],lit=j===1||j===6||i===1||i===8;
        face(glass,lit?tint:(i+j)%2?0x16568c:0x0b315b,
          arch(i,prev),arch(i+1,prev),arch(i+1,s),arch(i,s));
      }
      if(!j)continue;
      const prev=bays[j-1],mid=(s+prev)/2,span=s-prev;
      block(track,.882,mid,.055,.033,span,gilt);
      for(const r of [10.311,10.969]){
        block(r,.619,mid,.062,.055,span,night);
        block(r,.65,mid,.074,.019,span,gilt);
        block(r,.604,mid,.065,.015,span-.041,tint,light);
      }
    }

    // Both faces of the stepped clock housing are finished. The hands face
    // out to the train camera. Wing tips are visible through the end arches.
    const circle=(i,r,x)=>at(x,dialY+Math.cos(i*tau/24)*r,Math.sin(i*tau/24)*r);
    for(let i=0;i<24;i++){
      const arc=(batch,col,x0,r0,x1,r1)=>face(batch,col,circle(i,r0,x0),circle(i+1,r0,x0),
        circle(i+1,r1,x1),circle(i,r1,x1));
      arc(solid,bronze,10.878,.184,11.008,.184);
      arc(solid,gilt,11.008,.184,11.041,.161);
      arc(light,tint,11.041,.161,11.044,.148);
      face(solid,night,circle(i,.148,11.044),circle(i+1,.148,11.044),at(11.044,dialY,0));
      face(solid,night,circle(i,.184,10.878),circle(i+1,.184,10.878),at(10.878,dialY,0));
      if(!(i%2)){
        const width=i%6?.19:.34,r=i%6?.119:.103;
        face(light,ivory,circle(i-width,.141,11.047),circle(i+width,.141,11.047),
          circle(i+width,r,11.047),circle(i-width,r,11.047));
      }
    }
    for(const k of [-1,1]){
      for(let i=0;i<3;i++){
        const b=.18-i*.014,e=.49+i*.116;
        const panel=(s,h)=>at(10.987,.685+i*.056+h+(s-b)*.124,k*s);
        face(i===1?light:solid,i===1?tint:gilt,panel(b,0),panel(e-.063,0),panel(e,.038),panel(b,.038));
      }
    }
    block(11.068,dialY,0,.026,.036,.036,honey,light);
    block(10.965,.997,0,.072,.048,.087,gilt);
    block(10.965,1.045,0,.044,.065,.047,tint,light);
  }
  function install(name,data,material){
    const geometry=new T.BufferGeometry();
    const buf=new T.InterleavedBuffer(new Float32Array(data),6);
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
    geometry.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3));
    if(data===solid)geometry.computeVertexNormals();
    material.vertexColors=true;material.side=T.DoubleSide;
    const mesh=new T.Mesh(geometry,material);mesh.name=name;world.add(mesh);
  }
  install('Terminal ironwork',solid,new T.MeshStandardMaterial({metalness:.48,roughness:.36}));
  install('Terminal lamps',light,new T.MeshBasicMaterial({toneMapped:false}));
  const canopy=new T.MeshBasicMaterial({transparent:true,opacity:.68,depthWrite:false,toneMapped:false});
  canopy.forceSinglePass=true;
  install('Vaulted platform glass',glass,canopy);

  // One full sweep per station for the long hand, one circuit for the short
  // hand. Both come to rest while the local is alongside the platform.
  const hands=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),12);
  hands.name='Local service clocks';
  const pose=new T.Object3D();
  for(let i=0;i<12;i++)hands.setColorAt(i,paint.set(i%2?ivory:colors[i/2]));
  world.add(hands);
  function update(seconds){
    const bearing=localService(seconds).angle;
    for(let i=0;i<12;i++){
      const a=(i>>1)*tau/6,rot=-bearing*(i%2?6:1),len=i%2?.118:.083;
      const r=11.055+i%2*.008,s=Math.sin(rot)*len/2;
      pose.position.set(r*Math.cos(a)-s*Math.sin(a),dialY+Math.cos(rot)*len/2,r*Math.sin(a)+s*Math.cos(a));
      pose.rotation.set(rot,-a,0,'YXZ');pose.scale.set(.007,len,i%2?.012:.019);
      pose.updateMatrix();hands.setMatrixAt(i,pose.matrix);
    }
    hands.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return update;
}
