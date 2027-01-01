// Everything shares the casino's metre grid. Addresses use the middle of
// the threshold. Local +Z points out of a building, -Z into it.
const {PI:pi,cos,sin,abs}=Math;
export const eyeHeight=1.67, lane=-64, gate=-23;
export const entry=[0,eyeHeight,-30,-.092,0,72];
export function addresses(shops){
  const plots=[];
  function put(id,name,accent,x,z,yaw,width,depth,height,door,shop=false){
    plots.push({id,name,accent,x,z:lane+z,yaw,width,depth,height,door,shop,
      c:Math.round(cos(yaw)),s:Math.round(sin(yaw)),solids:[],
      });
  }
  put('projects','Foundry',0x58caff,-26,-40,0,28,32,13,3);
  put('products','Archive',0xda91ff,26,-40,0,26,25,10,3);
  put('marketing','Signal',0xff548b,-42,0,pi/2,22,20,8,3);
  put('money','Reactor',0x50ffb3,42,0,-pi/2,22,22,9,3);
  put('agents','Citadel',0x62ffe6,-29,39,pi,24,23,9,3);
  put('machines','Harbor',0x52ddff,29,39,pi,26,26,11,3);
  shops.forEach(({id,name,accent},i)=>{
    const side=i<6?-1:1,row=i<6?i:i-6;
    put(id,name,accent,side*8.6,[28.3,18,7.7,-7.7,-18,-28.3][row],-side*pi/2,9.4,8.6,5.7,1.75,true);
  });
  return plots;
}
export function local(b,x,z){return [(x-b.x)*b.c-(z-b.z)*b.s,(z-b.z)*b.c+(x-b.x)*b.s];}
export function globalXZ(b,u,v){return [b.x+u*b.c+v*b.s,b.z+v*b.c-u*b.s];}
export function inside(plots,x,z){
  return plots.find(b=>{
    const [u,v]=local(b,x,z);
    return abs(u)<b.width*.5&&v<0&&v>=-b.depth;
  });
}
export function blocker(list){return (x,z,w,d)=>list.push([x,z,w*.5+.29,d*.5+.29]);}
const clear=(list,x,z)=>!list.some(([a,b,w,d])=>abs(x-a)<w&&abs(z-b)<d);
export function pedestrian(plots,street,casino){
  return (x,z)=>{
    const ax=abs(x);
    if(z>gate-.52&&(ax<16||z>2)){
      if(z< -16.86)return ax<1.48;
      if(z< -13.42&&ax<11&&z< -16.93+.39*ax)return false;
      return casino(x,z);
    }
    if(!clear(street,x,z))return false;
    for(const b of plots){
      const [u,v]=local(b,x,z),a=abs(u),w=b.width*.5;
      if(v>.55||v< -b.depth-.34||a>w+.38)continue;
      if(v>-.48&&a>b.door-.34)return false;
      if(a>w-.54||v< -b.depth+.54||!clear(b.solids,u,v))return false;
      return true;
    }
    return ax<41.55&&z>lane-39.54&&z<lane+(ax>16?38.56:40.58);
  };
}
