import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {uncached} from './baize.js';

function inset(){
  // A recessed ivory centre and a narrow brass lip around each inset.
  const profile=[[.016,-.0003,0x361b20],[.015,.0005,0xffdc91],[.013,.0002,0x975721],
    [.012,.0001,0xfff2d3],[0,.0001,0xfffdf2]];
  const stamp=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),16);
  const colors=[];
  for(let i=0;i<stamp.attributes.position.count;i++)
    colors.push(...new T.Color(profile[i%profile.length][2]).toArray());
  stamp.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return stamp;
}

// Keep the same handedness through every roll. Local +Y is the result,
// +Z faces the player, and each opposite pair adds up to seven.
export function die(value,tint,cache=uncached){
  const [front,right]=[[2,3],[6,3],[2,6],[2,1],[1,3],[2,4]][value-1];
  const box=cache.get('die',()=>new RoundedBoxGeometry(.163,.163,.163,3,.02));
  const enamel=cache.get('die:'+tint,()=>new T.MeshStandardMaterial({
    color:new T.Color(tint).multiplyScalar(.19),roughness:.29,metalness:.11
  }));
  const body=new T.Mesh(box,enamel);
  const ivory=cache.get('ivory',()=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const marks=new T.InstancedMesh(cache.get('pip',inset),ivory,21);
  const point=new T.Object3D(),q=Math.PI/2;
  let index=0;
  function face(n,rx,rz){
    point.rotation.set(rx,0,rz);
    function pip(x,z){
      point.position.set(x*.039,.0815,z*.039).applyQuaternion(point.quaternion);
      point.updateMatrix();marks.setMatrixAt(index++,point.matrix);
    }
    if(n%2)pip(0,0);
    for(const side of [-1,1]){
      if(n>=2)pip(side,side);
      if(n>=4)pip(side,-side);
      if(n===6)pip(side,0);
    }
  }
  face(value,0,0);face(7-value,Math.PI,0);
  face(front,q,0);face(7-front,-q,0);
  face(right,0,-q);face(7-right,0,q);
  body.add(marks);
  return body;
}

function printCard(id){
  const paper=document.createElement('canvas');paper.width=512;paper.height=364;
  const g=paper.getContext('2d'),rank=id%13+2,suit=Math.floor(id/13);
  const ink=suit<2?'#bc173a':'#151631',gold='#c8954a',cream='#fff9e8';
  const label=rank>10?'JQKA'[rank-11]:String(rank);
  g.fillStyle=cream;g.fillRect(0,0,512,364);
  g.textAlign='center';g.textBaseline='middle';
  function symbol(x,y,size){
    g.save();g.translate(x,y);g.scale(size,size);
    g.fillStyle=ink;g.beginPath();
    if(suit===1){
      g.moveTo(0,-.56);g.lineTo(.42,0);g.lineTo(0,.56);g.lineTo(-.42,0);
    }else{
      if(suit===2){
        for(const [a,b] of [[0,-.25],[-.235,.075],[.235,.075]]){
          g.moveTo(a+.25,b);g.arc(a,b,.25,0,Math.PI*2);
        }
      }else{
        if(suit===3){g.translate(0,-.09);g.scale(.94,-.85);}
        g.moveTo(0,.52);g.bezierCurveTo(-1,-.19,-.28,-.74,0,-.31);
        g.bezierCurveTo(.28,-.74,1,-.19,0,.52);
        if(suit===3){g.scale(1/.94,-1/.85);g.translate(0,.09);}
      }
    }
    g.fill();
    if(suit>=2){
      g.beginPath();g.moveTo(-.06,.06);g.lineTo(.06,.06);
      g.quadraticCurveTo(.07,.33,.25,.48);g.lineTo(-.25,.48);g.quadraticCurveTo(-.07,.33,-.06,.06);g.fill();
    }
    g.restore();
  }
  function frame(x,y,w,h,r){
    g.beginPath();g.roundRect(x,y,w,h,r);g.stroke();
  }
  g.lineWidth=2;g.strokeStyle=gold;frame(7,7,242,350,11);
  g.save();g.translate(128,182);
  for(let side=0;side<2;side++){
    g.fillStyle=ink;g.font='900 68px Arial, sans-serif';
    g.fillText(label,-87,-131,58);symbol(-87,-77,45);
    if(rank<=10){
      if(rank<4)symbol(0,-98,56);
      else for(const x of [-31,31]){
        symbol(x,-107,46);
        if(rank>=9)symbol(x,-36,46);
        else if(rank>=6&&!side)symbol(x,0,46);
      }
      if(rank===8||rank===10||(rank===7&&!side))symbol(0,rank===10?-72:-54,43);
    }else if(rank!==14){
      g.fillStyle=gold;g.beginPath();g.moveTo(-45,-119);
      for(const [x,y] of [[-20,-92],[0,-132],[20,-92],[45,-119],[34,-69],[-34,-69]])g.lineTo(x,y);
      g.fill();g.fillRect(-34,-64,68,5);
    }
    g.rotate(Math.PI);
  }
  if(rank===3||rank===5||rank===9)symbol(0,0,rank===3?56:44);
  if(rank>10)symbol(0,0,rank===14?130:92);
  g.restore();
  // The reverse shares the same texture so turning a card costs one draw.
  g.translate(256,0);g.fillStyle='#152248';g.fillRect(6,6,244,352);
  frame(12,12,232,340,8);frame(19,19,218,326,6);
  g.translate(128,182);
  for(let n=0;n<12;n++){g.rotate(Math.PI/12);frame(-35,-98,70,196,35);}
  const map=new T.CanvasTexture(paper);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function stock(){
  const x=.0875,y=.1245,r=.011;
  const outline=new T.Shape();
  outline.moveTo(-x+r,-y);outline.lineTo(x-r,-y);outline.quadraticCurveTo(x,-y,x,-y+r);
  outline.lineTo(x,y-r);outline.quadraticCurveTo(x,y,x-r,y);
  outline.lineTo(-x+r,y);outline.quadraticCurveTo(-x,y,-x,y-r);
  outline.lineTo(-x,-y+r);outline.quadraticCurveTo(-x,-y,-x+r,-y);
  const sheet=new T.ExtrudeGeometry(outline,{depth:.005,bevelEnabled:false,curveSegments:4});
  const {position,normal,uv}=sheet.attributes;
  for(let i=0;i<position.count;i++){
    const z=normal.getZ(i);
    if(z===0)uv.setXY(i,.008,.5);
    else uv.setXY(i,(z>0?.25:.75)+position.getX(i)/(4*x),.5+position.getY(i)/(2*y));
  }
  sheet.translate(0,0,-.0025);sheet.rotateX(-Math.PI/2);
  return sheet;
}

export function card(id,cache=uncached){
  const face=cache.get('card:'+id,()=>new T.MeshBasicMaterial({map:printCard(id),toneMapped:false}));
  return new T.Mesh(cache.get('stock',stock),face);
}
