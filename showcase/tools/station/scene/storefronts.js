// Local +Z is the entrance. Keep the metal and the illuminated faces in separate
// indexed batches per pivot so even the smallest marquee bulbs share one draw.
export function buildStorefront(T,group,id,accent){
  const brass=0xd18843,gold=0xffce77,warm=0xfff0bd,hull=0x171934,
    rim=0x394975,glass=0x114469,milk=0xfff1d8,ice=0xbefaff;
  const pi=Math.PI,half=pi/2,turn=2*pi;
  const batches=new Map(),motions=[],color=new T.Color(),pose=new T.Object3D();
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8);
  let parent=group;
  function part(shape,x,y,z,w,h,d,tint,lit=false,rx=0,ry=0,rz=0){
    if(!batches.has(parent))batches.set(parent,[{},{}]);
    const batch=batches.get(parent)[+lit];
    if(!batch.positions)Object.assign(batch,{positions:[],normals:[],indices:[],colors:[]});
    const {positions,normals,indices,colors}=batch,offset=positions.length/3;
    pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
    const p=shape.attributes.position.clone().applyMatrix4(pose.matrix);
    const n=shape.attributes.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(pose.matrix));
    color.set(tint);
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(color.r,color.g,color.b);
    }
    if(shape.index){for(const i of shape.index.array)indices.push(i+offset);}
    else for(let i=0;i<p.count;i++)indices.push(i+offset);
    if(shape!==cube&&shape!==sphere)shape.dispose();
  }
  const box=(...args)=>part(cube,...args);
  const ball=(x,y,z,r,c,lit=true)=>part(sphere,x,y,z,r,r,r,c,lit);
  const drum=(x,y,z,r,h,c,lit=false,top=1,sides=32,pitch=0)=>
    part(new T.CylinderGeometry(top,1,1,sides),x,y,z,r,h,r,c,lit,pitch);
  const ring=(x,y,z,r,t,c,lit=false,pitch=half,arc=turn,roll=0)=>
    part(new T.TorusGeometry(r,t,8,40,arc),x,y,z,1,1,1,c,lit,pitch,0,roll);
  function moving(x,y,z,assemble,animate){
    const pivot=new T.Group();pivot.position.set(x,y,z);
    group.add(pivot);parent=pivot;assemble();parent=group;
    motions.push(t=>animate(pivot,t));
  }
  // Paired illuminated glass doors, brass mullions and a recessed threshold.
  function entrance(z,y,w,h,tint){
    box(0,y+h/2,z,w+.14,h+.1,.11,hull);
    for(const s of [-1,1]){
      box(s*w/4,y+h/2,z+.063,w*.44,h-.08,.035,tint,true);
      box(s*(w+.046)/2,y+h/2,z+.071,.05,h+.16,.06,brass);
      box(s*.058,y+h*.45,z+.09,.027,h*.24,.023,gold,true);
    }
    box(0,y+h+.06,z+.049,w+.15,.051,.1,gold,true);
    box(0,y,z+.087,w+.17,.042,.18,brass);
  }
  if(id==='disc'){
    // The whole attic is an 8-bit cabinet above the striped awning.
    const red=0x118365,peach=0xffc8a7;
    box(0,.68,-.14,2.46,1.36,1.94,hull);
    for(const y of [.08,.23,1.21,1.35])box(0,y,-.14,2.62,.10,2.06,y===.23?accent:rim,y===.23);
    for(const s of [-1,1]){
      for(const z of [-1.02,-.53,-.04,.45,.82]){
        box(s*1.235,.78,z,.06,.85,.27,red);
        box(s*1.27,.79,z,.03,.58,.12,gold,true);
      }
      for(let j=0;j<4;j++)box(s*.87,.45+j*.195,.85,.48,.126,.08,j===2?accent:peach,true);
      box(s*1.19,.76,.91,.15,1.32,.14,red);
      box(s*1.19,.75,1,.064,1.05,.06,warm,true);
    }
    entrance(.86,.16,.87,.88,0x167591);
    for(let i=0;i<9;i++){
      const x=(i-4)*.311,c=i%2?milk:red;
      box(x,1.46,.766,.31,.104,.97,c,false,.46);
      box(x,1.18,1.19,.30,.14,.085,c);
      part(sphere,x,1.13,1.19,.15,.11,.046,c);
      ball(x,1.23,1.249,.034,gold);
    }
    // Crown and Reversi opening, tilted back to face the arriving shuttle.
    box(0,1.56,-.37,2.5,.37,1.35,red);
    for(const s of [-1,1]){
      box(s*.9,1.88,-.58,.48,.41,.78,brass);
      box(s*.9,2.1,-.58,.5,.065,.8,warm,true);
      drum(s*1.15,2.23,-.54,.061,.56,rim,false,1,8);
      ball(s*1.15,2.51,-.54,.157,accent);
      ring(s*1.15,2.17,-.54,.113,.023,gold,true);
    }
    for(const [width,height,depth,z,c,lit] of [[1.91,1.42,.42,-.12,red,false],[1.8,1.29,.11,.09,gold,true],[1.705,1.2,.099,.15,hull,false]]){
      box(0,2.24+.28*(z-.15),z,width,height,depth,c,lit,-.28);
    }
    moving(0,2.28,.223,()=>{
      for(const x of [-1,1])for(const y of [-1,1]){
        box(.283*x,.244*y,0,.537,.459,.041,accent,true);
        drum(.283*x,.244*y,.052,.198,.069,x===y?milk:0x0b1120,x===y,1,20,half);
      }
    },(g,t)=>{g.rotation.x=-.28;g.position.y=2.28+Math.sin(2.5*t)*.039;});
  }else if(id==='isles'){
    // Turquoise port with a hexagonal island suspended between two curved tidal fins.
    const deep=0x065064,teal=0x07969b;
    for(const [y,h,r,c,lit,top] of [[.14,.28,1.22,deep,false,.96],[.30,.055,1.21,accent,true,1],[.59,.55,1.11,glass,false,1],[.9,.09,1.18,brass,false,1],[1,.15,1.17,teal,false,.88],[1.09,.05,1.04,ice,true,1],[1.16,.09,.92,deep,false,.89]]){
      drum(0,y,-.04,r,h,c,lit,top);
    }
    for(let i=2;i<=26;i++){
      const a=i*turn/28;
      box(Math.sin(a)*1.11,.59,Math.cos(a)*1.11-.04,.17,.32,.04,i%3?accent:ice,true,0,a);
    }
    entrance(1.137,.11,.74,.64,0x1675a9);
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const h=1.66+.39*i,x=s*(1.29-i*.13),z=.25-i*.30;
        drum(x,h*.5,z,.205,h,deep,false,.74,8);
        drum(x,h-.011,z,.169,.1,brass,false,1,8);
        drum(x,h+.06,z,.141,.085,accent,true,1,8);
        for(let j=0;j<3;j++)drum(x,h-.17-.18*j,z,.185,.038,accent,true,1,8);
      }
      for(let i=0;i<3;i++)box(s*(1.35-.09*i),1+i*.13,.32,.083,1.53,.115,teal,false,.12,0,-s*.13);
    }
    drum(0,1.27,-.04,.55,.17,brass,false,.8);
    ring(0,1.36,-.04,.38,.04,accent,true);
    ring(0,2.29,-.23,.923,.065,teal,false,0);
    ring(0,2.29,-.193,.912,.033,accent,true,0);
    moving(0,2.28,0,()=>{
      drum(0,0,0,.674,.152,brass,false,1,6,half);
      for(const s of [-1,1]){
        drum(0,0,.084*s,.531,.024,0x408d67,true,1,6,half);
        ring(0,0,s*.076,.607,.044,gold,true,0);
        box(0,-.086,s*.134,.365,.261,.077,warm,true);
        box(0,.052,s*.14,.29,.29,.075,0xf65c34,true,0,0,pi/4);
        box(0,-.093,s*.188,.104,.23,.025,hull);
      }
    },(g,t)=>{g.rotation.set(-.25,.55*Math.sin(t*.87),0);g.position.y=2.28+.047*Math.sin(t*1.8);});
  }else if(id==='weave'){
    // Enamel letter tiles suspended over a fluted rotunda.
    const walnut=0x19414b;
    for(const [y,h,r,c,lit,top] of [[.115,.23,1.18,walnut,false,.95],[.24,.07,1.16,brass,false,1],[.64,.77,1.04,walnut,false,1],[1,.11,1.22,brass,false,1],[1.17,.32,1.22,accent,false,.79],[1.35,.085,1.025,brass,false,1],[1.42,.065,.99,warm,true,1]]){
      drum(0,y,-.03,r,h,c,lit,top);
    }
    for(let i=0;i<24;i++){
      const a=i*turn/24,dx=Math.sin(a),dz=Math.cos(a);
      if(i>1&&i<23){
        box(dx*1.04,.602,dz*1.04-.03,.211,.55,.049,i%3===0?warm:gold,true,0,a);
        box(dx*1.06,.725,dz*1.06-.03,.23,.045,.045,walnut,false,0,a);
      }
      part(new T.CylinderGeometry(.985,1.234,.323,3,1,true,a-pi/24,turn/24),0,1.185,-.03,1,1,1,i%2?walnut:milk);
      ball(dx*1.177,.978,dz*1.177-.03,.045,accent);
    }
    entrance(1.136,.11,.65,.66,glass);
    drum(0,1.515,0,.93,.125,brass);
    // A three-row guess board. Mirror the tile positions on the far
    // face so players on both sides of the wheel can read the letters.
    const letters={
      C:[7,4,4,4,7],O:[7,5,5,5,7],D:[6,5,5,5,6],E:[7,4,6,4,7],
      S:[7,4,7,1,7],P:[7,5,7,4,4],L:[4,4,4,4,7],A:[7,5,7,5,5],Y:[5,5,2,2,2]
    };
    for(let i=0;i<3;i++)moving(0,1.864+i*.506,0,()=>{
      const row=[[accent,accent,accent,accent,accent],[accent,accent,accent,rim,rim],[rim,rim,rim,rim,0xbc7c14]][i];
      const word=['PLAYS','PLACE','CODES'][i];
      for(let j=0;j<5;j++){
        const x=(j-2)*.47;
        box(x,0,0,.46,.46,.405,hull);
        box(x,.223,0,.408,.029,.337,row[j],true);
        for(const side of [-1,1]){
          box(side*x,0,side*.205,.415,.407,.041,row[j],true);
          letters[word[j]].forEach((bits,line)=>{
            for(let k=0;k<3;k++)if(bits&(4>>k))
              box(side*(x+(k-1)*.075),.063*(2-line),side*.233,.076,.064,.026,milk,true);
          });
        }
      }
    },(g,t)=>{g.scale.y=.91+.085*Math.sin(t*2+i);g.rotation.z=.033*Math.sin(t*1.7+i);});
  }else if(id==='glyph'){
    // A glowing cursor follows the perimeter of a pixel mosaic.
    const plum=0x51204c,pink=0xf33f97,lemon=0xffda53;
    for(const [y,w,h,d,c,lit] of [[.103,2.52,.205,2.12,plum,false],[.213,2.59,.066,2.18,lemon,true],
      [.602,2.312,.75,1.89,hull,false],[.976,2.52,.15,2.07,pink,false],[1.066,2.57,.042,2.12,accent,true]]){
      box(0,y,0,w,h,d,c,lit);
    }
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        box(s*1.153,.6,.735-.291*i,.04,.47,.232,i%3?accent:warm,true);
        box(s*1.178,.719,.735-.291*i,.032,.054,.262,plum);
      }
      box(s*.834,.61,.95,.45,.47,.04,lemon,true);
      box(s*.834,.61,.99,.058,.49,.026,plum);
      for(const z of [-.81,.76]){
        drum(s*1.13,.612,z,.131,.83,pink,false,1,12);
        for(let i=0;i<3;i++)drum(s*1.13,.39+i*.193,z,.136,.068,milk,false,1,12);
      }
      drum(s*.872,1.45,-.434,.132,.81,brass,false,1,12);
      ball(s*.872,1.849,-.434,.169,lemon);
    }
    entrance(1.059,.103,.78,.7,0x893572);
    const start=0,arc=turn;
    drum(0,2.22,-.14,1.067,.48,plum,false,1,32,half);
    for(const r of [.746,1.027])ring(0,2.22,.137,r,.043,pink,true,0);
    const mark=['01010','11111','11111','01110','00100'];
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      box((i-2)*.198,2.22+(2-j)*.198,.184,.176,.176,.06,mark[j][i]==='1'?warm:accent,true);
    }
    for(let i=0;i<13;i++){
      box((i-6)*.192,1.097,.773,.194,.07,.617,i%2?milk:pink,false,.18);
    }
    moving(0,2.22,0,()=>{
      box(0,0,0,.219,.137,.095,lemon,true);
      box(-.019,0,.054,.115,.108,.046,glass);
    },(g,t)=>{
      const a=start+.16+(arc-.32)*(.5+.5*Math.cos(.816*t+.47));
      g.position.set(.863*Math.cos(a),2.22+.863*Math.sin(a),.327);g.rotation.z=a+half;
    });
  }else if(id==='shift'){
    // Sliding tile board suspended between two rows of blue spires.
    const navy=0x111f59,blue=0x1356d9;
    for(const [y,h,r,c,lit,top] of [[.14,.28,1.177,navy,false,.95],[.31,.06,1.197,accent,true,1],
      [.611,.57,1.17,glass,false,.936],[.888,.093,1.177,brass,false,1],[1,.124,1.19,blue,false,.78],
      [1.12,.13,.876,navy,false,.76],[1.22,.075,.654,accent,true,.93],[1.31,.103,.632,navy,false,.73]]){
      drum(0,y,0,r,h,c,lit,top,8);
    }
    for(let i=1;i<16;i++){
      const a=i*turn/16;
      box(1.096*Math.sin(a),.625,1.096*Math.cos(a),.213,.326,.048,i%2?accent:ice,true,0,a);
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const h=1.85+.58*i,x=s*(1.138-.077*i),z=.36-.57*i;
        box(x,h*.5,z,.289,h-.08,.38,i%2?blue:navy,false,0,0,-s*.14);
        box(x+s*.007,h*.509,z+.208,.114,h-.31,.06,i%2?accent:ice,true,0,0,-s*.14);
        box(x+s*(h*.5-.223)*.14,h-.223,z,.327,.127,.414,brass,false,0,0,-s*.14);
        part(new T.ConeGeometry(.219,.398,4),x+s*.068*h,h+.028,z,1,1,1,blue);
      }
      box(s*.539,.674,.964,.129,1.137,.2,blue,false,0,0,s*.462);
      box(s*.539,.688,1.074,.061,1.135,.034,ice,true,0,0,s*.462);
    }
    entrance(1.142,.086,.58,.809,0x135ab5);
    ring(0,1.385,0,.474,.028,ice,true);
    moving(0,2.31,0,()=>{
      box(0,0,0,1.29,1.29,.235,navy);
      for(let i=0;i<15;i++){
        const x=(i%4-1.5)*.309,y=(1.5-Math.floor(i/4))*.309;
        for(const side of [-1,1])box(x,y,.134*side,.282,.282,.101,[ice,accent,blue,warm][i%4],true);
      }
      ring(0,0,0,.91,.03,warm,true,1.09);
      ball(.91,0,0,.065,accent);
    },(g,t)=>{g.rotation.y=t*.84;g.position.y=2.31+.058*Math.sin(t*1.81);});
  }else throw new Error('Unknown storefront');
  cube.dispose();sphere.dispose();
  for(const [pivot,sets] of batches){
    sets.forEach(({positions,normals,colors,indices},lit)=>{
      if(!positions)return;
      const geometry=new T.BufferGeometry();
      geometry.setIndex(indices);
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const material=lit?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
        new T.MeshStandardMaterial({vertexColors:true,metalness:.41,roughness:.34});
      pivot.add(new T.Mesh(geometry,material));
    });
  }
  return time=>{for(const move of motions)move(time);};
}
