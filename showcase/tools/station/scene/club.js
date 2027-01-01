import * as T from 'three';
import * as S from './surface.js';
import {baker,TILE} from './trim.js';
import {hooks} from './hooks.js';

// Band sway gain: 1 until a sting, a half-sine swell to 2.4 over len seconds, exactly 1 again after it.
// A NEVER start (long past) therefore returns exactly 1, never 1 plus rounding noise.
export function bandGain(t,s0=null,len=1){
  if(s0===null||!(len>0))return 1;
  const u=(t-s0)/len;
  return u<=0||u>=1?1:1+1.4*Math.sin(Math.PI*u);
}

// Supper club. All positions are in metres relative to the centre of the aisle.
export function club(group){
  const {PI:pi,sin,cos}=Math,ink=0x0a0c1d,sea=0x123747,wood=0x663225,wine=0x600e26,
    ruby=0xa91a35,gold=0xc78a39,lit=0xffca6a,ivory=0xffedd0,ice=0x6be9f7;
  const shapes={
    box:new T.BoxGeometry(),drum:new T.CylinderGeometry(1,1,1,12),
    pearl:new T.SphereGeometry(1,6,4),pipe:new T.CylinderGeometry(1,1,1,6),
    circle:new T.TorusGeometry(1,.015,5,56),stage:new T.CylinderGeometry(1,1,1,62)
  };
  const surfaces=[S.family(new T.MeshStandardMaterial({roughness:.58,metalness:.15}),'arch'),
    new T.MeshBasicMaterial({toneMapped:false})];
  const batches=new Map(),object=new T.Object3D(),shade=new T.Color();
  const joints=[],moving=[],shadowLocs=[],lightLocs=[];
  let active=null;
  function add(type,c,x,y,z,w,h,d,glow=false,rz=0,rx=0,ry=0){
    const key=type+Number(glow)+(active?'moving':'');
    if(!batches.has(key))batches.set(key,{type,material:surfaces[+glow],items:[]});
    object.position.set(x,y,z);object.scale.set(w,h,d);
    object.rotation.set(rx,ry,rz,'YXZ');object.updateMatrix();
    batches.get(key).items.push([object.matrix.clone(),c,active]);
  }
  const box=(...args)=>add('box',...args),cyl=(c,x,y,z,r,h,lit=false,d=r)=>add('drum',c,x,y,z,r,h,d,lit);
  const bead=(c,x,y,z,r,lit=false)=>add('pearl',c,x,y,z,r,r,r,lit);
  // Parquet laid over the ink floor box; the aisle carpet sits on top of it.
  function parquet(){
    // w and h make family() hand back its own repeat variant, so the shared parquet texture stays untouched.
    const mat=S.family(new T.MeshStandardMaterial({color:wood}),'floor.parquet',{w:32,h:32});
    if(mat.map)mat.color.set(0xffffff);
    const floor=new T.Mesh(new T.PlaneGeometry(32,32),mat);
    floor.rotation.x=-pi/2;floor.position.y=.021;group.add(floor);
  }
  // Dark lacquered shell, portal and coffered ceiling.
  box(ink,0,-.08,0,32,.2,32);
  parquet();
  box(ink,0,20.1,0,32,.2,32);
  box(ink,0,10,-15.93,32,20,.14);
  box(sea,0,18,15.93,14,4,.14);
  for(const s of [-1,1]){
    box(ink,15.93*s,10,0,.14,20,32);
    box(sea,11.5*s,10,15.93,9,20,.14);
    for(let j=-4;j<=4;j++){
      const x=s*(11.5+j*.72),h=8-Math.abs(j)*1.43;
      box(gold,x,10,15.75,.39,h,.13);
      box(lit,x,10,15.66,.075,h-.24,.075,true);
    }
    box(lit,7.07*s,8,15.8,.12,16,.1,true);
    for(let z=-14;z<16;z+=4){
      box(sea,15.8*s,9.5,z,.15,18,3.76);
      for(const t of [-1,1]){
        box(gold,15.69*s,10,z+t*1.6,.16,20,.1);
        box(gold,0,19.91,z+t*1.6,31.5,.12,.1);
      }
      box(gold,15.5*s,9,z,.52,6,.48);
      for(let j=-2;j<=2;j++)box(j===0?ivory:lit,15.2*s,9,z+j*.29,.25,5-Math.abs(j)*1.35,.19,true);
    }
    for(const y of [.38,4.5,13,18.7]){
      box(gold,15.5*s,y,0,.65,.34,32);
      box(lit,15.15*s,y,0,.06,.08,32,true);
      box(gold,11.48*s,y,15.72,9,.28,.17);
    }
  }
  box(lit,0,16.04,15.8,14,.08,.1,true);
  // Raised walnut bandstand with a curved footlight rail.
  for(const [y,h,w,d,c,on] of [[.72,1.4,10,5.74,ink,0],[.22,.07,10.1,5.8,lit,1],
    [1.21,.17,10.1,5.8,gold,0],[1.36,.07,10.1,5.8,lit,1],[1.49,.2,10,5.74,wood,0]])
    add('stage',c,0,y,-9.6,w,h,d,!!on);
  for(let i=-21;i<=21;i++){
    const a=i*.071;
    bead(ivory,10*sin(a),.75,-9.6+5.76*cos(a),.09,true);
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++)box(i%2?wood:gold,9.3*s,.12+i*.11,-2.6-i*.66,2.6,.18+i*.22,.67);
    // Overlapping folds, scalloped pelmet, brass tiebacks.
    for(let i=0;i<24;i++){
      const x=s*(7.1+i*.37),z=-11.9+.24*cos(i*pi)+i*.19;
      cyl(i%2?wine:ruby,x,9.5,z,.39,19);
      cyl(gold,x,6.8,z,.425,.32);
      cyl(lit,x,6.94,z,.43,.052,true);
    }
    for(let i=0;i<32;i++){
      const h=2.3+1.1*(1-cos(i*pi/10));
      cyl(i%2?wine:ruby,s*(.25+i*.5),20-h/2,-6.8,.4,h);
      cyl(lit,s*(.25+i*.5),20-h,-6.8,.41,.16,true);
    }
  }
  // Brass sunrise relief behind a floating crescent.
  box(sea,0,10,-14.4,15,20,.27);
  for(let i=0;i<54;i++){
    const a=i*pi/27,r=i%3?5.53:6.54;
    box(i%3?gold:lit,r*sin(a),9+r*cos(a),-14.1,i%3?.083:.14,i%3?3.65:5.1,.1,true,-a);
  }
  for(const r of [3.83,4.15,5.98])add('circle',lit,0,9,-13.9,r,r,3,true);
  add('stage',ivory,0,9,-13.77,3.42,.08,3.42,true,0,pi/2);
  add('stage',0x14283f,.83,9.68,-13.63,2.97,.08,2.97,true,0,pi/2);
  for(let i=0;i<31;i++){
    const r=2.65*Math.sqrt(i/31),a=i*2.4,x=.83+r*sin(a),y=9.68+r*cos(a);
    for(let j=0;j<2;j++)box(ivory,x,y,-13.51,.04,i%4?.14:.55,.03,true,j*pi/2);
  }
  // The centre path stays open. Banquettes rise in three tiers on each side.
  box(wine,0,.035,5.9,5.2,.02,20.15);
  for(let i=0;i<6;i++){
    const z=-1.4+3.02*i;
    for(const s of [-1,1])for(const j of [-1,1]){
      box(0x87273b,s*.72,.049,z+j*.72,.038,.006,2.04,false,0,0,s*j*pi/4);
      box(0x9a3947,s*.33,.049,z+j*.33,.068,.006,.95,false,0,0,s*j*pi/4);
    }
    box(gold,0,.049,z,.18,.006,.18,false,0,0,pi/4);
  }
  for(const s of [-1,1]){
    for(const x of [2.31,2.51])box(gold,x*s,.05,5.96,.055,.015,20.05);
    for(let i=0;i<18;i++)box(lit,2.41*s,.059,-3+i*1.08,.15,.014,.15,true,0,0,pi/4);
    for(let tier=0;tier<3;tier++){
      const x=(4.83+tier*4.14)*s,y=.11+tier*.53;
      // The west bar stands at floor level, so its tier-2 platform opens between z 3.9 and 10.9.
      if(s<0&&tier===2){
        box(ink,x,y/2,1.15,4.12,y,5.5);box(ink,x,y/2,13.35,4.12,y,4.9);
        box(lit,x-2*s,y,1.15,.07,.045,5.5,true);box(lit,x-2*s,y,13.35,.07,.045,4.9,true);
      }else{
        box(tier===0?sea:ink,x,y/2,7.1,4.12,y,17.4);
        box(lit,x-2*s,y,7.1,.07,.045,17.4,true);
      }
      for(let row=0;row<3;row++){
        if(s<0&&tier===2&&row===1)continue;
        const z=2.2+row*5.1;
        shadowLocs.push([x,y+.004,z+.47,2,1.63]);
        lightLocs.push([x,y+1.0,z,1.01,.93]);
        box(wine,x,y+.3,z+1,3.26,.55,1);
        box(ruby,x,y+.79,z+1.46,3.28,.66,.33);
        box(gold,x,y+1.14,z+1.46,3.3,.066,.37);
        for(let i=-4;i<=4;i++)box(wine,x+i*.35,y+.83,z+1.28,.035,.59,.03);
        cyl(gold,x,y+.45,z,.089,.9);
        cyl(gold,x,y+.91,z,1,.1);
        cyl(ink,x,y+.97,z,.96,.03);
        cyl(gold,x,y+1.17,z,.05,.38);
        cyl(lit,x,y+1.41,z,.19,.24,true);
        cyl(ivory,x,y+1.28,z,.195,.045,true);
        for(const t of [-1,1]){
          cyl(ivory,x+t*.61,y+.994,z+.15,.196,.02);
          if((tier+row+t*s)%4===0)continue;
          const u=x+t*.62,jacket=[sea,ink,ruby,ivory][(tier+row+2+t)%4];
          const skin=[0xca8054,0xe7b699,0x965337][(tier+row+1+t)%3];
          cyl(jacket,u,y+.92,z+.98,.235,.66,false,.17);
          bead(skin,u,y+1.4,z+.98,.177);
          box(wine,u,y+1.342,z+.818,.05,.015,.02);
          bead(tier?ink:wood,u,y+1.49,z+1.02,.173);
          if((tier+row+t)%2)bead(ink,u,y+1.57,z+1.12,.118);
          else {
            cyl(ink,u,y+1.595,z+.98,.24,.04);
            cyl(ink,u,y+1.659,z+.98,.146,.119);
            cyl(gold,u,y+1.62,z+.98,.15,.034);
          }
          for(const a of [-1,1]){
            box(ink,u+a*.059,y+1.412,z+.819,.027,.039,.032);
            add('pipe',jacket,u+a*.19,y+1.084,z+.72,.07,.53,.07,false,0,1.417);
            bead(skin,u+a*.19,y+1.051,z+.46,.067);
          }
        }
      }
    }
  }
  // The house band are brass automata in dinner jackets. Each face has a
  // recessed glass visor and a pair of blue lenses.
  function player(x,y,z,c,yaw=0){
    for(const s of [-1,1]){
      add('pipe',ink,x+s*.156,y+.5,z,.104,.99,.104);
      add('pearl',gold,x+s*.156,y+.08,z+.07,.13,.092,.216);
    }
    shadowLocs.push([x,y+.01,z,.73,.5]);
    active={x,y:y+.88,phase:x*.44,pivot:new T.Matrix4()};
    joints.push(active);
    cyl(c,x,y+1.27,z,.321,.77,false,.22);
    box(ivory,x,y+1.41,z+.219,.18,.42,.035);
    for(const t of [-1,1])box(gold,x+t*.13,y+1.44,z+.22,.071,.45,.047,false,-t*.32);
    box(ruby,x,y+1.6,z+.259,.225,.08,.065);
    cyl(gold,x,y+1.72,z,.088,.22);
    bead(gold,x,y+1.96,z,.27);
    add('pearl',ink,x+.078*sin(yaw),y+1.97,z+.12,.255,.159,.172,false,0,0,yaw);
    for(const s of [-1,1])bead(ice,x+.23*sin(yaw)+s*.091,y+1.988,z+.276-s*.09*sin(yaw),.047,true);
    cyl(ink,x,y+2.16,z,.395,.065);
    cyl(ink,x,y+2.32,z,.245,.32);
    cyl(gold,x,y+2.24,z,.25,.054);
    for(const s of [-1,1]){
      add('pipe',c,x+s*.343,y+1.39,z+.06,.094,.47,.094,false,0,-.255);
      bead(gold,x+s*.34,y+1.17,z+.12,.103);
      add('pipe',gold,x+s*.28,y+1.24,z+.333,.071,.5,.071,false,s*.35,1.18);
      bead(ivory,x+s*.196,y+1.325,z+.564,.102);
    }
    active=null;
  }
  player(0,1.59,-5.56,ivory);
  cyl(ink,0,1.64,-4.88,.31,.08);
  cyl(gold,0,2.52,-4.88,.039,1.77);
  cyl(ivory,0,3.46,-4.88,.122,.33);
  for(let i=0;i<5;i++)cyl(ink,0,3.35+i*.055,-4.88,.124,.022);
  // Ebony grand with a raised lid, ivory keyboard and exposed harp.
  shadowLocs.push([-4.11,1.597,-6.86,3.13,1.92],[3.6,1.597,-8.4,3.14,3.14]);
  player(-4.1,1.59,-8.08,sea,.26);
  for(const x of [-5.43,-2.72]){
    cyl(ink,x,2.18,-7.25,.099,1.18);
    cyl(gold,x,1.66,-7.25,.137,.14);
  }
  cyl(ink,-4.86,2.18,-5.91,.103,1.18);
  cyl(ink,-4.86,2.93,-6.42,.984,.56,false,.95);
  box(ink,-4.11,2.93,-6.82,3.4,.56,1.41);
  box(gold,-4.11,3.21,-6.87,3.3,.055,1.21);
  for(let i=0;i<35;i++){
    const x=-5.66+i*.091;
    box(ivory,x,2.93,-7.63,.083,.083,.24);
    if(![2,6].includes(i%7))box(ink,x+.042,2.997,-7.59,.05,.067,.16);
    box(wood,x,3.244,-6.86,.019,.012,1.11);
  }
  box(ink,-4.46,4.09,-6.64,3.24,.113,1.98,false,.57);
  box(gold,-4.46,4.09,-5.64,3.24,.048,.043,true,.57);
  cyl(gold,-3.37,3.97,-5.83,.028,1.43);
  // Drum riser, brass cymbals and a pair of side horns.
  cyl(ink,3.6,1.886,-8.42,2.39,.59);
  cyl(gold,3.6,2.17,-8.42,2.39,.063);
  player(3.6,2.2,-8.94,ruby,-.22);
  for(const [x,y,z,r] of [[3.6,2.91,-7.49,.72],[2.83,3.38,-7.88,.39],[4.39,3.38,-7.88,.39]]){
    add('drum',ruby,x,y,z,r,.69,r,false,0,pi/2);
    add('drum',ivory,x,y,z+.35,r,.017,r,false,0,pi/2);
    add('drum',gold,x,y,z+.32,r*1.06,.07,r*1.06,false,0,pi/2);
  }
  for(const s of [-1,1]){
    const x=3.6+s*1.34;
    cyl(gold,x,3.09,-8.47,.033,1.79);
    add('drum',lit,x,3.96,-8.47,.63,.064,.63,false,s*.13);
    const u=s*1.27,z=-10.34;
    player(u,1.59,z,ink);
    add('pipe',gold,u,3.36,z+.78,.089,1.08,.089,false,0,pi/2);
    for(let j=0;j<6;j++)add('drum',gold,u,3.36,z+1.24+j*.063,.098+j*j*.009,.093,.098+j*j*.009,false,0,pi/2);
    add('drum',ink,u,3.36,z+1.61,.276,.026,.276,false,0,pi/2);
  }
  add('drum',ink,3.6,2.91,-7.119,.42,.02,.42,false,0,pi/2);
  for(const a of [0,pi/4])box(lit,3.6,2.91,-7.097,.36,.36,.024,true,a);
  for(let n=-2;n<=2;n++){
    const x=n*3.65;
    cyl(ink,x,17.43,-4.6,.39,1.2);
    cyl(gold,x,16.91,-4.6,.41,.15);
    cyl(ivory,x,16.78,-4.6,.32,.11,true);
    cyl(ink,x,19,-4.6,.084,2);
  }
  // Private balcony boxes with illuminated brass fins and suspended chandeliers.
  for(const s of [-1,1])for(let k=0;k<3;k++){
    const z=-2+k*6.97;
    box(wine,14.42*s,6.12,z,2.89,.55,5.2);
    cyl(ink,13*s,7.78,z,2.62,.04,false,3.18);
    for(const side of [-1,1]){
      const x=13.86*s,q=z+side*1.1;
      box(ruby,x,8.23,q,1.7,.93,1.64);
      box(wine,x+.8*s,8.85,q,.32,1.08,1.71);
      cyl(gold,x-s*1.28,8.35,q,.085,1.14);
      cyl(gold,x-s*1.28,8.92,q,.59,.087);
      cyl(lit,x-s*1.28,9.18,q,.13,.35,true);
    }
    for(const [y,h,c,on] of [[6.27,.93,wine,false],[5.79,.065,lit,true],[6.76,.085,gold,false],
      [7.24,.91,sea,false],[7.74,.092,lit,true]]){
      cyl(c,13*s,y,z,2.69,h,on,3.26);
    }
    for(let j=-8;j<=8;j++){
      const a=j*.18;
      box(gold,s*(13-2.72*cos(a)),6.78,z+3.28*sin(a),.094,1.8,.081);
    }
    const x=s*8.25;
    const lift=k===0?3.65:0;
    cyl(gold,x,17+lift/2,z,.05,6-lift);
    for(let j=0;j<3;j++){
      const r=2.13-j*.58,y=14+lift-j*1.08;
      cyl(gold,x,y,z,r,.2);
      for(let n=0;n<21;n++){
        const a=2*pi*n/21;
        add('pipe',n%2?lit:ivory,x+r*cos(a),y-.49,z+r*sin(a),.075,n%3===0?1.74:1.1,.075,true);
      }
    }
    bead(ivory,x,10.88+lift,z,.3,true);
  }
  bar();
  for(const {type,material,items} of batches.values()){
    const mesh=new T.InstancedMesh(shapes[type],material,items.length);
    items.forEach(([matrix,tint,joint],i)=>{
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,shade.set(tint));
      if(joint)moving.push({mesh,i,matrix,joint});
    });
    if(material===surfaces[0])S.finishByTint(mesh,{metal:[gold],gloss:[ink],cloth:[wine,ruby]});
    group.add(mesh);
  }
  // The floor-level bar on the west wall. The baker emits matte, metal and glow meshes; the back-bar
  // backing rays are baked into the glow output, so the bar adds no draw of its own.
  function bar(){
    const b=baker('club-bar'),M='matte',X='metal',G='glow',z0=clubBar.z;
    // Straight-sided jars and canisters under flat lids wider than the body: no narrowed neck anywhere.
    const jar=[[0,0],[.07,0],[.075,.03],[.075,.17],[.072,.18],[0,.18]];
    const can=[[0,0],[.075,0],[.08,.02],[.08,.24],[0,.24]];
    const hues=[0xe8a13a,0x57d6a0,0xff6f91,0x9b6bff,0xf4e3c1,0x6be9f7];
    b.chamfer(ink,M,-12.8,.52,z0,.95,1.04,5.8,.03);
    for(let k=0;k<6;k++)b.quad(TILE.flute,wood,-12.32,.52,z0+(k-2.5)*.95,.85,.9,pi/2);
    b.chamfer(wood,M,-12.72,1.08,z0,1.2,.06,6.1,.02);
    b.box(gold,X,-12.11,1.05,z0,.03,.05,6.1);
    b.box(lit,G,-12.13,.95,z0,.02,.03,5.9);
    b.box(gold,X,-12,.16,z0,.056,.056,5.6);
    for(const dz of [-2.4,-.8,.8,2.4])b.box(gold,X,-12.16,.16,z0+dz,.3,.03,.03);
    b.box(wood,M,-13.85,.02,z0,1.1,.04,5.8);
    // Back-bar: a low cabinet with panelled doors, three lit shelves and standards.
    b.chamfer(ink,M,-14.82,.53,z0,.55,1.06,5.8,.03);
    for(let k=0;k<5;k++)b.quad(TILE.panel,wood,-14.54,.53,z0+(k-2)*1.1,.9,.8,pi/2);
    const shelves=[1.38,1.88,2.38];
    for(const y of shelves){
      b.box(wood,M,-14.7,y,z0,.3,.035,5.6);
      b.box(lit,G,-14.56,y-.03,z0,.02,.02,5.5);
    }
    for(const dz of [-2.82,2.82])b.box(ink,M,-14.7,1.93,z0+dz,.3,1.9,.05);
    for(let r=0;r<3;r++)for(let i=0;i<14;i++){
      const z=z0+(i-6.5)*.4,y=shelves[r]+.0175,c=hues[(i+r*2)%6];
      if(i%3===2){b.lathe(can,c,G,-14.7,y,z,1,1,1,7);b.cyl(gold,X,-14.7,y+.255,z,.082,.03,8);}
      else{b.lathe(jar,c,G,-14.7,y,z,1,1,1,7);b.cyl(gold,X,-14.7,y+.195,z,.08,.03,8);}
    }
    // Tea urn with a spigot and two handles, on the counter.
    b.lathe([[0,0],[.18,0],[.24,.08],[.26,.3],[.2,.46],[.1,.5],[.07,.58],[0,.6]],gold,X,-12.9,1.11,z0+2.6,1,1,1,10);
    b.box(gold,X,-12.6,1.31,z0+2.6,.12,.04,.04);
    for(const t of [-1,1])b.box(gold,X,-12.9,1.5,z0+2.6+t*.3,.05,.2,.04);
    // Six ruby-topped stools along the aisle side.
    for(let k=0;k<6;k++){
      const z=4.85+1.1*k;
      b.lathe([[0,0],[.22,0],[.22,.03],[.04,.06],[.035,.55]],gold,X,-11.65,.03,z,1,1,1,10);
      b.lathe([[0,.55],[.18,.57],[.2,.65],[.16,.72],[0,.73]],ruby,M,-11.65,.03,z,1,1,1,10);
    }
    // Brass gantry on two posts, carrying five lit bells.
    b.box(gold,X,-12.8,3.23,z0,.06,.06,6.2);
    for(const z of [4.2,10.4]){
      b.cyl(gold,X,-13.8,1.615,z,.04,3.23,8);
      b.box(gold,X,-13.3,3.23,z,1,.06,.06);
    }
    for(const z of [4.9,6.1,7.3,8.5,9.7]){
      b.lathe([[0,0],[.14,0],[.2,.08],[.16,.22],[.06,.28],[0,.3]],lit,G,-12.8,2.43,z,1,1,1,12);
      b.box(gold,X,-12.8,2.98,z,.02,.5,.02);
    }
    // Back-bar backing: a navy-to-teal gradient in 12 bands with 24 brass rays fanning up from
    // its bottom centre. It is baked into the glow output, so it costs no separate draw.
    const top=new T.Color(0x0b1730),low=new T.Color(0x123747),mix=new T.Color();
    for(let i=0;i<12;i++){
      mix.copy(top).lerp(low,(i+.5)/12);
      b.box(mix.getHex(),G,-15.1,2.88-(i+.5)*1.9/12,z0,.006,1.9/12+.002,5.4);
    }
    for(let i=0;i<24;i++){
      const a=-pi*.4+pi*.8*i/23,len=Math.min(1.9/cos(a),2.7/Math.max(.05,Math.abs(sin(a))));
      b.box(0x8a6a3a,G,-15.09,.98+cos(a)*len/2,z0+sin(a)*len/2,.012,len,.025,0,a);
    }
    b.build(group);
  }
  // Vertex alpha makes light shafts fall off along their length. Each moving
  // circle stays attached to its own spot as the fixtures pan.
  const cone=new T.CylinderGeometry(.13,2,1,22,1,true);
  const rgba=new Float32Array(cone.attributes.position.count*4);
  for(let i=0;i<rgba.length/4;i++)rgba.set([1,1,1,cone.attributes.position.getY(i)>0?.18:.038],4*i);
  cone.setAttribute('color',new T.BufferAttribute(rgba,4));
  const pool=new T.CircleGeometry(2,32),alphas=new Float32Array(pool.attributes.position.count*4);
  for(let i=0;i<alphas.length/4;i++)alphas.set([1,1,1,i===0?.64:0],4*i);
  pool.setAttribute('color',new T.BufferAttribute(alphas,4));
  const beam=new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,side:T.DoubleSide});
  beam.forceSinglePass=true;
  function washes(list,color,blend){
    const material=beam.clone();
    material.blending=blend;material.color.set(color);
    const mesh=new T.InstancedMesh(pool,material,list.length);
    list.forEach(([x,y,z,w,d],i)=>{
      object.position.set(x,y,z);object.scale.set(w/2,d/2,1);object.rotation.set(-pi/2,0,0);
      object.updateMatrix();mesh.setMatrixAt(i,object.matrix);
    });
    group.add(mesh);
  }
  washes(shadowLocs,0x030515,T.NormalBlending);
  washes(lightLocs,0xe58732,T.AdditiveBlending);
  const shafts=new T.InstancedMesh(cone,beam,5),spots=new T.InstancedMesh(pool,beam,5);
  group.add(shafts,spots);
  const top=new T.Vector3(),floor=new T.Vector3(),normal=new T.Vector3(0,1,0),axis=new T.Vector3();
  for(let i=0;i<5;i++){
    shade.set([ice,0xff4d91,lit,ice,0xff4d91][i]);
    shafts.setColorAt(i,shade);spots.setColorAt(i,shade);
  }
  // Sway around the waist on a common beat with a short stagger per musician.
  const final=new T.Matrix4();
  let s0=null,sl=1;
  hooks.set('band',{sting:(t0,len=1.2)=>{s0=t0;sl=len;}});
  const update=t=>{
    const g=bandGain(t,s0,sl);
    for(const {x,y,phase,pivot} of joints){
      const roll=.084*g*sin(5.9*t+phase),c=cos(roll),s=sin(roll);
      pivot.makeRotationZ(roll);
      pivot.setPosition(x-c*x+s*y,y-s*x-c*y,0);
    }
    for(const {mesh,i,matrix,joint} of moving){
      mesh.setMatrixAt(i,final.multiplyMatrices(joint.pivot,matrix));
      mesh.instanceMatrix.needsUpdate=true;
    }
    for(let i=0;i<5;i++){
      top.set((i-2)*3.65,16.96,-4.6);
      floor.set((i-2)*2.45+1.77*sin(.56*t+2*i),1.608,-7.81+1.1*cos(t*.47+i));
      if(i===2)floor.set(.74*sin(.91*t),1.61,-5.65);
      axis.subVectors(top,floor);
      object.position.lerpVectors(top,floor,.5);object.scale.set(1,axis.length(),1);
      object.quaternion.setFromUnitVectors(normal,axis.normalize());object.updateMatrix();
      shafts.setMatrixAt(i,object.matrix);
      object.position.copy(floor);object.scale.setScalar(1);object.rotation.set(-pi/2,0,0);object.updateMatrix();
      spots.setMatrixAt(i,object.matrix);
    }
    shafts.instanceMatrix.needsUpdate=spots.instanceMatrix.needsUpdate=true;
  };
  shafts.boundingSphere=spots.boundingSphere=new T.Sphere(new T.Vector3(0,9,-7),14);
  update(0);
  return update;
}

// Staff anchor in the club frame used by passengers.js. yaw is the direction the
// barkeep faces: the facing vector is (sin yaw,cos yaw), so pi/2 looks toward +x.
export const clubBar={x:-12.8,z:7.3,yaw:Math.PI/2,w:5.8,stand:[-13.8,7.3]};
