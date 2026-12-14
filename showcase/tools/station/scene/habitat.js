const turn = Math.PI * 2;
const brass = 0xae582e, gold = 0xffb44e, ivory = 0xffefac, ink = 0x172d48;
const houses = [
  // The shell profiles run from the outside sill to the open lift collar.
  // Each level gives the radius, height and optional scallop between ribs.
  { ribs: 8, rim: 0x59fff2, glass: 0x36d3e3, pool: 0x057c9b, leaf: 0x10cd9e, tip: 0xffb741,
    shell: [[1.54,.38],[1.54,1.10],[1.46,1.53],[1.24,1.89],[.89,2.14],[.49,2.25]] },
  { ribs: 6, rim: 0xff7997, glass: 0xff709c, pool: 0x7d244f, leaf: 0xff3571, tip: 0xffafbb,
    shell: [[1.54,.38],[1.54,1.03,.22],[1.49,1.51,.28],[1.23,1.91,.27],[.81,2.13,.13],[.49,2.13]] },
  { ribs: 8, rim: 0xdf98ff, glass: 0x8962ff, pool: 0x442d94, leaf: 0x6735da, tip: 0xd28cff,
    shell: [[1.54,.38],[1.54,.94],[1.29,1.27],[1.29,1.68],[.91,1.98],[.91,2.17],[.49,2.52]] }
];

// Coordinates inside each house are relative to its platform and elevator.
const polar = (r, y, a) => [r*Math.cos(a), y, r*Math.sin(a)];
const move = ([x,y,z], dx,dy,dz) => [x+dx,y+dy,z+dz];

export function buildHabitat(T, world) {
  const gardens = new T.Group();
  gardens.position.y = -4.4;
  world.add(gardens);
  const frame = [], plants = [], lights = [], panes = [], reflections = [], motes = [];
  let cx, cz;
  function triangle(batch, tint, p, q, r) {
    for (const v of [p,q,r]) batch.push(v[0]+cx,v[1],v[2]+cz,tint);
  }
  function quad(batch, tint, p,q,r,s) {
    triangle(batch,tint,p,q,r);
    triangle(batch,tint,p,r,s);
  }
  function band(batch, tint, lower, upper, count) {
    for (let j=0; j<count; j++) {
      const a=j*turn/count, b=(j+1)*turn/count;
      quad(batch,tint,lower(a),upper(a),upper(b),lower(b));
    }
  }
  function ring(batch, tint, r, y, r2, y2, count=32) {
    band(batch,tint,a=>polar(r,y,a),a=>polar(r2,y2,a),count);
  }
  function stem(batch,tint,from,to,r,r2,n=5) {
    band(batch,tint,a=>move(from,...polar(r,0,a)),a=>move(to,...polar(r2,0,a)),n);
  }
  function bud(batch,tint,p,r,h,n=5) {
    const bottom=move(p,0,-h,0), top=move(p,0,h,0);
    for (let i=0; i<n; i++) {
      const v=move(p,...polar(r,0,i*turn/n)), w=move(p,...polar(r,0,(i+1)*turn/n));
      triangle(batch,tint,v,top,w);
      triangle(batch,tint,v,w,bottom);
    }
  }

  function conservatory({ribs,rim,glass,shell}, kind) {
    const count=ribs*4;
    function level([r,y,wave=0],a,dr=0,dy=0) {
      return polar(r+dr,y+dy+wave*(1-Math.cos(ribs*a))*.5,a);
    }
    // Glass, gilded ribs and accent strips all follow the same cut lines.
    for (let i=1; i<shell.length; i++) {
      const base=shell[i-1], crown=shell[i];
      band(panes,glass,a=>level(base,a),a=>level(crown,a),count);
      // Narrow reflections follow the pitch of each curved pane.
      for (let j=0; j<ribs; j++) {
        const pane = (s,k,u) => level(s,(j+.23+.048*k+u)*turn/ribs,.006,.005);
        quad(reflections,0xcbfaff,pane(base,i-1,0),pane(crown,i,0),
          pane(crown,i,.091),pane(base,i-1,.091));
        quad(reflections,0xffffff,pane(base,i-1,.137),pane(crown,i,.137),
          pane(crown,i,.155),pane(base,i-1,.155));
      }
      for (let j=0; j<ribs; j++) {
        const a=j*turn/ribs;
        const rib = (section,side,out) => level(section,a+side*.016/section[0],out,out*.8);
        quad(frame,gold,rib(base,-1,.017),rib(crown,-1,.017),rib(crown,1,.017),rib(base,1,.017));
        for(const side of [-1,1]) {
          quad(frame,brass,rib(base,side,-.012),rib(crown,side,-.012),
            rib(crown,side,.017),rib(base,side,.017));
        }
      }
      if (i===1 || (kind===2 && i===3)) {
        band(frame,gold,a=>level(crown,a,.022,-.035),a=>level(crown,a,.022,.023),count);
        band(lights,rim,a=>level(crown,a,.024,.023),a=>level(crown,a,.024,.044),count);
      }
      if (kind===1 && i===2) {
        band(frame,gold,a=>level(crown,a,.014,-.012),a=>level(crown,a,.014,.012),count);
      }
    }
    const cap=shell.at(-1)[1];
    ring(frame,brass,.52,cap-.1,.52,cap+.045);
    ring(lights,rim,.525,cap-.031,.525,cap+.008);
    ring(frame,gold,.54,cap+.045,.44,cap+.045);
    ring(frame,brass,.44,cap+.045,.44,cap-.08);
    for (let i=0; i<ribs; i++) {
      const a=i*turn/ribs;
      stem(frame,brass,polar(1.54,.24,a),polar(1.54,.51,a),.056,.044);
      bud(lights,ivory,polar(1.54,.52,a),.044,.083);
      bud(lights,rim,polar(.49,cap+.085,a),.038,.081);
    }
  }

  function palm(p,leaf,tip,angle) {
    // Folded fronds, each with a central vein and a drooping point.
    for (let j=0; j<10; j++) {
      const a=angle+j*2.4, h=j%2 ? .27 : .14;
      const pt=(r,y,w)=>move(p,r*Math.cos(a)-w*Math.sin(a),y,r*Math.sin(a)+w*Math.cos(a));
      const vein=pt(.205,h,0), end=pt(.411,h-.19,0);
      for (const side of [-1,1]) {
        const edge=pt(.21,h-.078,side*.108);
        triangle(plants,side>0 ? leaf : 0x01917e,p,vein,edge);
        triangle(plants,j%3 ? leaf : 0x5ff8ae,edge,vein,end);
      }
    }
    for (let k=0; k<3; k++) bud(lights,tip,move(p,...polar(.08,-.073,k*turn/3)),.058,.078);
    for (let i=0;i<5;i++) {
      const a=angle+i*turn/5;
      const branch=move(p,0,-.36,0);
      const tip=move(branch,...polar(.315,-.088,a));
      for (const side of [-1,1]) {
        const edge=move(branch,...polar(.185,.044,a+side*.52));
        triangle(plants,side>0 ? 0x129d61 : leaf,branch,tip,edge);
      }
    }
  }

  function blossom(p,leaf,tip,angle) {
    for (let k=0; k<5; k++) {
      const a=angle+k*turn/5;
      const q=move(p,...polar(.21,.14+.12*(k%2),a));
      stem(frame,brass,move(p,0,-.17,0),q,.031,.016,4);
      bud(plants,k%2 ? leaf : 0xcc1c57,q,.236,.19,7);
      bud(plants,tip,move(q,...polar(.077,.108,a)),.153,.109,6);
      if (k%2) {
        const bottom=move(q,0,-.32,0);
        stem(frame,gold,q,bottom,.009,.009,3);
        bud(lights,ivory,bottom,.046,.068);
      }
    }
    bud(plants,tip,move(p,0,.37,0),.25,.195,7);
  }

  function crystalFir(p,leaf,tip) {
    for(let tier=0; tier<3; tier++) {
      const y=tier*.216, r=.342-tier*.066;
      const base=move(p,0,y,0), flare=move(p,0,y+.084,0);
      stem(plants,0x362a98,base,flare,r*.64,r,7);
      stem(plants,tier===2 ? tip : leaf,flare,move(p,0,y+.499,0),r,.009,7);
      for(let i=0;i<7;i++) {
        const a=i*turn/7;
        bud(lights,tier===0 ? 0x68edff : tip,move(flare,...polar(r,0,a)),.024,.051,3);
      }
    }
    bud(lights,ivory,move(p,0,.952,0),.049,.092);
  }

  houses.forEach((house,kind)=>{
    const {ribs,rim,leaf,tip,pool}=house;
    const bearing=(1+2*kind)*turn/6;
    cx=8*Math.cos(bearing);
    cz=8*Math.sin(bearing);
    conservatory(house,kind);

    // The perimeter reflecting pool sits below the stepped planting beds.
    ring(frame,ink,1.584,.012,1.584,.202);
    ring(frame,gold,1.59,.172,1.59,.24);
    ring(frame,gold,1.59,.24,1.476,.24);
    ring(frame,brass,1.476,.24,1.476,.16);
    ring(lights,pool,1.48,.182,1.1,.182);
    ring(frame,brass,1.16,.16,1.16,.298);
    ring(frame,gold,1.18,.298,1.078,.298);
    ring(plants,0x064039,1.08,.294,.60,.294);
    ring(frame,gold,.61,.298,.52,.298);
    ring(frame,ink,.52,.298,.52,.012);
    ring(lights,rim,1.59,.106,1.59,.139);
    ring(frame,gold,1.558,.24,1.558,.36);
    ring(lights,rim,1.554,.36,1.554,.387);

    for (let i=0;i<ribs;i++) {
      const a=(i+.5)*turn/ribs;
      const lift=i%2 ? .32 : .44;
      const foot=polar(.91,lift,a);
      stem(frame,brass,polar(.91,.286,a),foot,.251,.302,8);
      stem(frame,gold,foot,move(foot,0,.042,0),.312,.316,8);
      stem(plants,0x13634c,move(foot,0,.042,0),move(foot,0,.053,0),.301,.001,8);
      const trunkHeight=[.75,.565,.323][kind]+(i%3)*.062;
      const crown=move(foot,0,trunkHeight,0);
      stem(frame,brass,foot,crown,.082,.042,6);
      if(kind===0)palm(crown,leaf,tip,a);
      if(kind===1)blossom(crown,leaf,tip,a);
      if(kind===2)crystalFir(crown,leaf,tip);
      // Ground cover and low flowers edge the raised planters.
      for (let j=0;j<7;j++) {
        const b=a+j*turn/7;
        const shoot=move(foot,...polar(.192,.104,b));
        bud(plants,j%2 ? 0x158359 : 0x47c893,shoot,.089,.086,4);
        if(j%2)bud(lights,tip,move(shoot,0,.086,0),.042,.039,4);
      }

      for (let j=-1;j<=1;j++) {
        const b=i*turn/ribs+j*.088;
        bud(plants,j===0 ? leaf : 0x09956c,polar(.95,.406,b),.131,j===0 ? .215 : .122);
        bud(lights,j===0 ? tip : rim,polar(.965,j===0 ? .616 : .51,b),.032,.046);
      }

      // Water arcs from the terrace lip. The glints travel on the same path.
      const spill=(u,d=0)=>polar(1.147+.247*u,.31+.076*u-.216*u*u,a+d);
      for(let j=0;j<5;j++) {
        const u=j/5,v=(j+1)/5;
        quad(lights,kind===0 ? 0x17cddd : rim,spill(u,-.049),spill(u,.049),spill(v,.049),spill(v,-.049));
      }
      for(let j=0;j<2;j++) {
        const side=j===0 ? -.028 : .028;
        motes.push({cx,cz,phase:i*.618+j*.5,spill,side});
      }
      for(let j=0;j<3;j++) {
        motes.push({cx,cz,phase:i*1.73+j*2.14,a,r:.697+j*.31,y:.66+j*.125});
      }
    }
  });

  // Batch static faces across all three houses by finish, with per-face tints.
  function finish(data,material) {
    const pos=[],colors=[],tint=new T.Color();
    for(let i=0;i<data.length;i+=4) {
      pos.push(data[i],data[i+1],data[i+2]);
      tint.setHex(data[i+3]);
      colors.push(tint.r,tint.g,tint.b);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    gardens.add(new T.Mesh(geo,material));
  }
  const surface={vertexColors:true,side:T.DoubleSide};
  finish(frame,new T.MeshStandardMaterial({...surface,metalness:.62,roughness:.35}));
  finish(plants,new T.MeshLambertMaterial(surface));
  finish(lights,new T.MeshBasicMaterial({...surface,toneMapped:false}));
  finish(panes,new T.MeshPhongMaterial({vertexColors:true,transparent:true,depthWrite:false,
    opacity:.2,specular:0x96c9ff,shininess:46}));
  finish(reflections,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,toneMapped:false,opacity:.13}));

  const sparkle=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:ivory,toneMapped:false}),motes.length);
  sparkle.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sparkle.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),10);
  gardens.add(sparkle);
  const pose=new T.Object3D();
  function tick(t) {
    motes.forEach((m,i)=>{
      if(m.spill) {
        const [x,y,z]=m.spill((t*1.52+m.phase)%1,m.side);
        pose.position.set(m.cx+x,y+.014,m.cz+z);
        pose.scale.set(.014,.024,.014);
      } else {
        const u=t*1.67+m.phase;
        const a=m.a+.253*Math.cos(u*.62),r=m.r+.06*Math.sin(u*.82);
        pose.position.set(m.cx+r*Math.cos(a),m.y+.174*Math.sin(u),m.cz+r*Math.sin(a));
        pose.scale.setScalar(.018+.012*Math.cos(u*1.84));
      }
      pose.updateMatrix();
      sparkle.setMatrixAt(i,pose.matrix);
    });
    sparkle.instanceMatrix.needsUpdate=true;
  }
  tick(0);
  return tick;
}
