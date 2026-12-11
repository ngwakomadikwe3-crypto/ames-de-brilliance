import {Vector3, Matrix4, CatmullRomCurve3, LineCurve3, TubeGeometry, CylinderGeometry, SphereGeometry} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NodeIO, Accessor} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const base='public/ames-engine', folder=base+'/ames-pear-fringe-necklace/web';
for(const cut of ['Round','Oval','Cushion']){
  const necklace=await io.read(folder+'/pear-fringe-necklace-v3.glb');
  const template=await io.read(base+'/gallery-cuts/'+cut+'/stone-amethyst.glb');
  const source=template.getRoot().listMeshes()[0].listPrimitives()[0];
  const pos=source.getAttribute('POSITION'), normal=source.getAttribute('NORMAL');
  const lo=pos.getMin([]),hi=pos.getMax([]);
  const drops=necklace.getRoot().listNodes().filter(n=>n.getName().startsWith('Pear drop diamond'));
  for(const node of drops){
    const prim=node.getMesh().listPrimitives()[0], original=prim.getAttribute('POSITION');
    const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
    for(let i=0;i<original.getCount();i++){const p=original.getElement(i,[]);p.forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});}
    const scale=1.08*Math.min(...[0,2].map(k=>(max[k]-min[k])/(hi[k]-lo[k])));
    const positions=new Float32Array(pos.getCount()*3);
    for(let i=0;i<pos.getCount();i++) positions.set(pos.getElement(i,[]).map((v,k)=>(v-(hi[k]+lo[k])/2)*scale+(max[k]+min[k])/2),i*3);
    const attr=(arr)=>necklace.createAccessor().setType(Accessor.Type.VEC3).setArray(arr).setBuffer(original.getBuffer());
    prim.setIndices(null).setAttribute('POSITION',attr(positions)).setAttribute('NORMAL',attr(new Float32Array(normal.getArray())));
    // Follow the actual girdle around the new drop and hang it from the same link.
    const contour=new Map();
    for(let i=0;i<pos.getCount();i++){
      const [x,y,z]=pos.getElement(i,[]);
      const angle=Math.atan2(z-(hi[2]+lo[2])/2,x-(hi[0]+lo[0])/2);
      const key=Math.round(angle*1000), distance=Math.hypot(x-(hi[0]+lo[0])/2,z-(hi[2]+lo[2])/2);
      if(!contour.has(key)||distance>contour.get(key).distance)contour.set(key,{angle,distance,i});
    }
    const outline=[...contour.values()].filter(p=>p.distance>.01).sort((a,b)=>a.angle-b.angle);
    // Convex hull removes inner facet vertices from the setting outline.
    const points=outline.map(p=>new Vector3().fromArray(positions,p.i*3)).sort((a,b)=>a.x-b.x||a.z-b.z);
    function half(rows){const h=[];for(const p of rows){while(h.length>=2){const a=h.at(-2),b=h.at(-1);if((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)>1e-8)break;h.pop();}h.push(p);}return h.slice(0,-1);}
    const hull=half(points).concat(half([...points].reverse()));
    const seatY=(max[1]+min[1])/2-(max[1]-min[1])*.08;
    hull.forEach(p=>p.y=seatY);
    const radius=scale*.035;
    const top=hull.reduce((a,b)=>a.z>b.z?a:b);
    const hanger=new Vector3().applyMatrix4(new Matrix4().fromArray(node.getMatrix()).invert());
    const rail=mergeGeometries([new TubeGeometry(new CatmullRomCurve3(hull,true),64,radius,8,true),new TubeGeometry(new LineCurve3(top,hanger),1,radius,8,false)]).toNonIndexed();
    const mount=necklace.getRoot().listNodes().find(n=>n.getName()===node.getName().replace('diamond','setting'));
    const old=mount.getMesh().listPrimitives()[0];
    const fitted=necklace.createPrimitive().setMaterial(old.getMaterial()).setAttribute('POSITION',attr(rail.attributes.position.array)).setAttribute('NORMAL',attr(rail.attributes.normal.array));
    mount.setMesh(necklace.createMesh().addPrimitive(fitted)).setMatrix(node.getMatrix());
    node.setExtras({...node.getExtras(),ames_cut:cut.toLowerCase(),ames_gemstone_id:'house-cut-diamond'});
  }
  await io.write(folder+'/fringe-'+cut.toLowerCase()+'.glb',necklace);
}

// Earrings in the same cuts (Dec 2026, Make it yours on the Gemstones page): the pear drop of each earring becomes a
// round, oval or cushion of the same width (an oval upright, as long as the pear), its top edge where the pear's tip
// was so it still hangs from the same jump ring. Six fresh claws stand evenly round the new stone, one at the top
// where it hangs, and the gallery under it follows the stone's centre.
const earFolder=base+'/ames-pear-drop-earrings/web';
for(const cut of ['Round','Oval','Cushion']){
  const earrings=await io.read(earFolder+'/earrings-v5.glb');
  const template=await io.read(base+'/gallery-cuts/'+cut+'/stone-amethyst.glb');
  const source=template.getRoot().listMeshes()[0].listPrimitives()[0];
  const pos=source.getAttribute('POSITION'), normal=source.getAttribute('NORMAL');
  // the template's points, stood upright (long axis along z) when it lies along x
  let tp=[],tn=[];
  for(let i=0;i<pos.getCount();i++){tp.push(pos.getElement(i,[]));tn.push(normal.getElement(i,[]));}
  const ext=k=>Math.max(...tp.map(v=>v[k]))-Math.min(...tp.map(v=>v[k]));
  if(ext(0)>ext(2)*1.05){const turn=v=>[v[2],v[1],-v[0]];tp=tp.map(turn);tn=tn.map(turn);}
  const lo=[0,1,2].map(k=>Math.min(...tp.map(v=>v[k]))), hi=[0,1,2].map(k=>Math.max(...tp.map(v=>v[k])));
  const nodes=earrings.getRoot().listNodes();
  for(const drop of nodes.filter(n=>/^Pear drop(\.\d+)?$/.test(n.getName()))){
    const suffix=drop.getName().slice('Pear drop'.length);
    const prim=drop.getMesh().listPrimitives()[0], original=prim.getAttribute('POSITION');
    const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
    for(let i=0;i<original.getCount();i++){const p=original.getElement(i,[]);p.forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});}
    const width=(max[0]-min[0])/(hi[0]-lo[0]);
    const scale=cut==='Oval'?Math.min(width,(max[2]-min[2])/(hi[2]-lo[2])):width;
    // depth follows the pear's own depth so the stone sits in the same gallery height
    const centre=[(max[0]+min[0])/2,(max[1]+min[1])/2,min[2]+(hi[2]-lo[2])*scale/2];
    const positions=new Float32Array(tp.length*3);
    tp.forEach((v,i)=>positions.set(v.map((x,k)=>(x-(hi[k]+lo[k])/2)*scale+centre[k]),i*3));
    const attr=arr=>earrings.createAccessor().setType(Accessor.Type.VEC3).setArray(arr).setBuffer(original.getBuffer());
    prim.setIndices(null).setAttribute('POSITION',attr(positions)).setAttribute('NORMAL',attr(new Float32Array(tn.flat())));
    drop.setExtras({...drop.getExtras(),ames_cut:cut.toLowerCase()});
    const rim=new Map();
    for(let i=0;i<tp.length;i++){
      const x=positions[i*3]-centre[0], z=positions[i*3+2]-centre[2], key=Math.round(Math.atan2(z,x)*36/Math.PI);
      const r=Math.hypot(x,z); if(!rim.has(key)||r>rim.get(key)) rim.set(key,r);
    }
    const radiusAt=a=>{for(let d=0;d<4;d++){const k=Math.round(a*36/Math.PI);for(const j of [k+d,k-d])if(rim.has(j))return rim.get(j);}return Math.max(...rim.values());};
    const oldCentre=[(max[0]+min[0])/2,(max[2]+min[2])/2];
    // the pear's own outline, to keep each claw as far inside the stone's edge as it was on the pear
    const oldRim=new Map();
    for(let i=0;i<original.getCount();i++){const v=original.getElement(i,[]),x=v[0]-oldCentre[0],z=v[2]-oldCentre[1],key=Math.round(Math.atan2(z,x)*36/Math.PI),r=Math.hypot(x,z);if(!oldRim.has(key)||r>oldRim.get(key))oldRim.set(key,r);}
    const oldRadiusAt=a=>{for(let d=0;d<4;d++){const k=Math.round(a*36/Math.PI);for(const j of [k+d,k-d])if(oldRim.has(j))return oldRim.get(j);}return Math.max(...oldRim.values());};
    const parts=nodes.filter(n=>n.getName().startsWith('Pear drop setting')&&n.getName().endsWith(suffix)&&n.getMesh());
    const claws=parts.filter(n=>n.getName().includes('claw')).sort((a,b)=>parseInt(a.getName().match(/claw (\d+)/)[1])-parseInt(b.getName().match(/claw (\d+)/)[1]));
    const centroid=n=>{const p=n.getMesh().listPrimitives()[0].getAttribute('POSITION'),c=[0,0,0];for(let i=0;i<p.getCount();i++){const v=p.getElement(i,[]);c[0]+=v[0];c[1]+=v[1];c[2]+=v[2];}return c.map(v=>v/p.getCount());};
    const top=Math.atan2(min[2]-centre[2],0); // the hanging point, straight up the drop (towards -z)
    // fresh claws: an upright round wire on the stone's edge, from under the girdle to just over it, with a domed tip
    const girdle=centre[1], below=min[1]*.85, over=girdle+(max[1]-girdle)*.55, wire=(max[0]-min[0])*.045;
    claws.forEach((claw,k)=>{
      const a1=top+k*2*Math.PI/claws.length, r=radiusAt(a1)-wire*.35;
      const x=centre[0]+Math.cos(a1)*r, z=centre[2]+Math.sin(a1)*r;
      const post=new CylinderGeometry(wire,wire*1.1,over-below,12,1).translate(x,(over+below)/2,z);
      const tip=new SphereGeometry(wire,12,8,0,Math.PI*2,0,Math.PI/2).translate(x,over,z);
      const g=mergeGeometries([post.toNonIndexed(),tip.toNonIndexed()]);
      const old=claw.getMesh().listPrimitives()[0];
      const fresh=earrings.createPrimitive().setMaterial(old.getMaterial())
        .setAttribute('POSITION',attr(new Float32Array(g.attributes.position.array))).setAttribute('NORMAL',attr(new Float32Array(g.attributes.normal.array)));
      claw.setMesh(earrings.createMesh(claw.getName()).addPrimitive(fresh));
    });
    for(const g of parts.filter(n=>n.getName().includes('gallery'))){const t=g.getTranslation();g.setTranslation([t[0]+centre[0]-oldCentre[0],t[1],t[2]+centre[2]-oldCentre[1]]);}
  }
  await io.write(earFolder+'/earrings-'+cut.toLowerCase()+'.glb',earrings);
}
