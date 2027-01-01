import * as T from 'three';
export function stadiumScene(){
  const scene=new T.Scene();
  scene.background=new T.Color(0x07112a);
  scene.fog=new T.FogExp2(0x192951,.0033);
  scene.add(new T.HemisphereLight(0xe3f4ff,0x616499,1.55));
  for(const [c,i,x,y,z] of [[0xfff0d4,2.3,-12,32,9],[0x72caff,1.4,10,10,-18]]){
    const light=new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
  }
  return scene;
}
