// Two engraved dials share the palace's axis, with their own inclined poles.
// Each moving assembly has one metal surface and one luminous inlay batch.
export function buildAstrolabe(T,world){
  const turn=Math.PI*2,center=3.405;
  const gold=0xe3a35f,copper=0xb06341,night=0x172451,pearl=0xfff1ce;
  const ice=0x86fbff,aqua=0x17d9f6,orchid=0xe473ff;
  const brass=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.59,flatShading:true});
  const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const unitBox=new T.BoxGeometry(),gem=new T.OctahedronGeometry();
  const point=new T.Vector3(),tint=new T.Color(),stamp=new T.Object3D();

  // Stamp the pieces in the wheel's local frame. Only its bearing changes
  // after this step, including all the small graduation marks and settings.
  function assembly(parent,design){
    const body=new T.Group(),batches=[[],[]];
    parent.add(body);
    function part(shape,color,lit,x,y,z,w,h,d,yaw=0,roll=0){
      stamp.position.set(x,y,z);stamp.scale.set(w,h,d);
      stamp.rotation.set(0,yaw,roll,'YXZ');stamp.updateMatrix();tint.set(color);
      const batch=batches[lit?1:0],position=shape.attributes.position,index=shape.index;
      for(let i=0,n=index?index.count:position.count;i<n;i++){
        point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(stamp.matrix);
        batch.push(point.x,point.y,point.z,tint.r,tint.g,tint.b);
      }
    }
    function radial(a,r,y,w,h,d,color,lit=false,shape=unitBox,roll=0){
      part(shape,color,lit,r*Math.cos(a),y,r*Math.sin(a),w,h,d,-a,roll);
    }
    function band(r,y,thickness,color,lit=false,count=72){
      const shape=new T.TorusGeometry(r,thickness,4,count);
      shape.rotateX(Math.PI/2);
      part(shape,color,lit,0,y,0,1,1,1);
      shape.dispose();
    }
    design(radial,band,part);
    batches.forEach((values,i)=>{
      if(!values.length)return;
      const geometry=new T.BufferGeometry();
      const data=new T.InterleavedBuffer(new Float32Array(values),6);
      geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
      geometry.setAttribute('color',new T.InterleavedBufferAttribute(data,3,3));
      if(!i)geometry.computeVertexNormals();
      body.add(new T.Mesh(geometry,i?light:brass));
    });
    return body;
  }

  // Scalloped sill with alternating glass needles and stepped braces.
  const base=assembly(world,(place,band)=>{
    band(1.025,3.16,.043,copper,false,48);
    band(1.044,3.20,.012,aqua,true,48);
    for(let i=0;i<12;i++){
      const a=(i+.5)*turn/12;
      place(a,.985,3.311,.074,.33,.059,gold,false,unitBox,.32);
      place(a,.933,3.477,.048,.115,.050,i%2?ice:orchid,true,gem);
      place(a,1.044,3.138,.056,.074,.054,night,false,gem);
      place(a,1.075,3.138,.029,.045,.030,pearl,true,gem);
      // A dark recessed diamond below each rose and a bright seam between.
      place(a+turn/24,1.022,3.118,.032,.027,.506,copper);
      place(a+turn/24,1.044,3.158,.022,.019,.231,pearl,true);
    }
    // Four cantilevers return to the octagonal tower, between its minarets.
    for(let i=0;i<4;i++){
      const a=(i+.5)*turn/4;
      place(a,.82,3.018,.53,.056,.094,gold,false,unitBox,.575);
      place(a,.84,3.051,.469,.018,.041,ice,true,unitBox,.575);
    }
  });
  base.name='Palace • tracery';

  function wheel(r,incline,accent,marks){
    const tilt=new T.Group();
    tilt.position.y=center;tilt.rotation.z=incline;
    world.add(tilt);
    const face=assembly(tilt,(place,band,part)=>{
      band(r,0,.033,night);
      band(r+.03,0,.012,accent,true);
      band(r-.108,0,.013,gold);
      for(let i=0;i<marks;i++){
        const a=turn*i/marks,major=i%6===0;
        place(a,r-.054,0,major ? .167 : .068,major ? .046 : .024,major ? .047 : .016,major?gold:pearl,!major);
        if(major){
          place(a,r+.044,0,.034,.056,.051,accent,true,gem);
          place(a,r-.153,0,.078,.046,.053,copper,false,gem);
        }
      }
      // Five-star constellations trace a zigzag on two opposed arcs.
      for(const side of [0,Math.PI]){
        const colors=[ice,pearl,accent,pearl,ice];
        let last;
        for(let j=0;j<5;j++){
          const a=side+turn*(1+j)/marks,offset=[.049,.118,.069,.121,.046][j];
          const x=(r+offset)*Math.cos(a),z=(r+offset)*Math.sin(a);
          if(last){
            const dx=x-last.x,dz=z-last.z;
            const mx=x-dx/2,mz=z-dz/2;
            // The crest links the two stars with a fine bright chord.
            part(unitBox,accent,true,mx,0,mz,Math.hypot(dx,dz),.011,.013,-Math.atan2(dz,dx));
          }
          const spark=j%2 ? .037 : .022;
          place(a,r+offset,0,spark,spark,spark,colors[j],true,gem);
          last={x,z};
        }
      }
      for(const side of [0,Math.PI]){
        const a=side+turn*(.25+.5/marks);
        place(a,r,0,.139,.173,.127,gold,false,gem);
        place(a,r,0,.104,.212,.097,accent,true,gem);
        for(const s of [-1,1]){
          place(a,r,s*.128,.081,.019,.093,night,false,gem);
          place(a,r,s*.143,.062,.013,.071,pearl,true,gem);
        }
        place(a,r,0,.162,.064,.134,ice,true,gem);
        for(const k of [-1,1]){
          place(a+k*.102,r,0,.05,.063,.05,copper,false,gem);
          place(a+k*.102,r+.034,0,.031,.039,.029,pearl,true,gem);
        }
      }
    });
    return face;
  }
  const inner=wheel(1.546,.265,orchid,48);
  const outer=wheel(2.017,-.346,aqua,72);
  const pole=assembly(world,place=>{
    for(let i=0;i<8;i++){
      const a=turn*i/8;
      place(a,.116,4.248,i%2 ? .106 : .143,.031,.039,i%2?ice:gold,i%2===1,gem);
      if(i%2===0)place(a,.180,4.248,.079,.011,.021,pearl,true,gem);
    }
    place(0,0,4.25,.093,.18,.093,ice,true,gem);
    place(0,0,4.25,.135,.10,.135,pearl,true,gem);
  });
  unitBox.dispose();gem.dispose();
  const move=t=>{
    outer.rotation.y=.177*t+.765;
    inner.rotation.y=-.249*t-.71;
    pole.rotation.y=.57*t;
  };
  move(0);
  return move;
}
