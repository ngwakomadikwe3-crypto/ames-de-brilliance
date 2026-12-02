'use client';
import {Canvas,useThree} from '@react-three/fiber';
import {Environment,OrbitControls,useGLTF} from '@react-three/drei';
import {useEffect,useMemo,useRef} from 'react';
import {Box3,CatmullRomCurve3,Color,Group,MeshBasicMaterial,MeshStandardMaterial,Quaternion,SRGBColorSpace,TextureLoader,Vector3} from 'three';
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js';
import {dress} from '../lib/ar/jewel-dress';
import {createMetalStudioEnvironment} from '../lib/metal-studio-env';
import {defaultJoints,poseJoints,trackedPose,type Joint,type HandFit} from '../lib/fitting-hand';

function Model({model,fit,wrist,watch,tone,colour,curls,live}:{model:string;fit:HandFit|null;wrist:boolean;watch:boolean;tone:number;colour?:string;live:Joint[]|null;curls:number[]}){
 const {invalidate,gl,camera}=useThree();
 const pivot=useRef<Group>(null);
 const studio=useMemo(()=>createMetalStudioEnvironment(gl,0,'#a39d93'),[gl]);useEffect(()=>()=>studio.dispose(),[studio]);
 useEffect(()=>{
   const canvas=gl.domElement,home=camera.position.clone(),target=new Vector3(0,wrist?-.37:.35,0);
   let animation=0;
   function command(event:Event){
     const group=pivot.current;if(!group)return;
     const d=(event as CustomEvent<{x?:number;y?:number;zoom?:number;reset?:boolean}>).detail;
     cancelAnimationFrame(animation);
     if(d.reset){
       const orientation=group.quaternion.clone(),identity=new Quaternion(),position=camera.position.clone(),start=performance.now();
       const tick=(now:number)=>{const t=Math.min(1,(now-start)/1000),ease=t*t*(3-2*t);group.quaternion.slerpQuaternions(orientation,identity,ease);camera.position.lerpVectors(position,home,ease);invalidate();if(t<1)animation=requestAnimationFrame(tick)};
       animation=requestAnimationFrame(tick);return;
     }
     if(d.x||d.y){const axis=new Vector3(d.y?1:0,d.x?1:0,0).applyQuaternion(camera.quaternion);group.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,(d.x||d.y||0)*Math.PI))}
     if(d.zoom){const offset=camera.position.clone().sub(target);camera.position.copy(target).add(offset.setLength(Math.max(1.3,Math.min(6,offset.length()/d.zoom))))}
     invalidate();
   }
   canvas.addEventListener('ames:saved-gesture',command);return ()=>{cancelAnimationFrame(animation);canvas.removeEventListener('ames:saved-gesture',command)};
 },[camera,gl,invalidate,wrist]);
 const {scene}=useGLTF(model),skin=useMemo(()=>fit?.outline?.surface?new MeshBasicMaterial({toneMapped:false}):new MeshStandardMaterial({roughness:.62}),[fit?.outline?.surface]);
 const points=useMemo(()=>live?trackedPose(fit?.joints||defaultJoints,live):poseJoints(fit?.joints||defaultJoints,curls),[fit,curls,live]);
 const outline=fit?.outline;
 const finger=outline?outline.digits[3]*.44:Math.max(.072,Math.min(.15,fit?.fingerRatio && (fit.fingerRatio!==1 || (fit.mm>0 && !wrist))?fit.fingerRatio*.44:.098));
 const wristRadius=outline?outline.wrist*.44:Math.max(.29,Math.min(.59,fit?.wristRatio && (fit.wristRatio!==1 || (fit.mm>0 && wrist))?fit.wristRatio*.44:.39));
 const photo=outline?.surface;
 useEffect(()=>{
   if(!photo)return;
   let active=true;
   const texture=new TextureLoader().load(photo.image,loaded=>{
     if(!active)return;
     loaded.colorSpace=SRGBColorSpace;skin.map=loaded;skin.needsUpdate=true;invalidate();
   });
   return ()=>{active=false;skin.map=null;skin.needsUpdate=true;texture.dispose()};
 },[photo,skin,invalidate]);
 if(photo)skin.color.setScalar(Math.pow(2,(50-tone)/50));
 else if(colour)skin.color.set(colour).multiplyScalar(Math.pow(2,(50-tone)/50));
 else skin.color.copy(new Color('#f4d3b7').lerp(new Color('#42271f'),tone/100));
 const surface=useMemo(()=>new MarchingCubes(80,skin,true,false,20000),[skin]);
 const hand=useMemo(()=>{
   const res=surface.resolution,extent=2.45;
   surface.reset();
   surface.isolation=0;surface.field.fill(-1);
   function blob(c:Vector3,rx:number,ry:number,rz:number){
     const radii=[rx,ry,rz],pos=c.toArray(),lo=pos.map((v,i)=>Math.max(1,Math.floor((1+(v-radii[i]*1.5)/extent)*res/2))),hi=pos.map((v,i)=>Math.min(res-2,Math.ceil((1+(v+radii[i]*1.5)/extent)*res/2)));
     for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
       const d=1-Math.hypot(((2*x/res-1)*extent-c.x)/rx,((2*y/res-1)*extent-c.y)/ry,((2*z/res-1)*extent-c.z)/rz);
       const k=x+res*(y+res*z);surface.field[k]=Math.max(surface.field[k],d);
     }
   }
   for(let j=0;j<30;j++){const u=j/29;blob(points[0].clone().add(new Vector3(0,-u*1.05,0)),wristRadius*(1+.22*u),.30,.19+.045*u)}
   const knuckleCentre=points[5].clone().lerp(points[17],.5);
   for(let j=0;j<=12;j++){
     const t=j/12,c=points[0].clone().lerp(knuckleCentre,t);
     const width=outline?wristRadius+(outline.palm*.44-wristRadius)*Math.sin(t*Math.PI*.75):.32+.16*Math.sin(t*Math.PI*.75);
     blob(c,width,.23,.15+.055*Math.sin(t*Math.PI));
   }
   for(const base of [5,9,13,17]){
     for(let j=0;j<=8;j++){
       const t=j/8,c=points[0].clone().lerp(points[base],.35+.65*t);
       blob(c,.18-.06*t,.19-.05*t,.16-.045*t);
     }
   }
   for(let digit=0;digit<5;digit++){
     const base=digit*4+1,knuckles=points.slice(base,base+4);
     const curve=new CatmullRomCurve3([points[0].clone().lerp(knuckles[0],.65),...knuckles]);
     const r=outline?outline.digits[digit]*.44:[.126,.107,.112,finger,.088][digit];
     for(let i=0;i<=42;i++){const t=i/42,rad=r*(1.12-.48*t+.055*Math.cos(6*Math.PI*t));blob(curve.getPointAt(t),rad,rad*1.05,rad*.87)}
   }
   surface.update();
   if(photo && fit && photo.uv.length===21){
     const geometry=surface.geometry,positions=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
     const edges=[[0,9],...Array.from({length:5},(_,d)=>Array.from({length:3},(_,k)=>[1+4*d+k,2+4*d+k])).flat()];
     const bones=edges.map(([a,b])=>{
       const axis=points[b].clone().sub(points[a]),length=axis.length();axis.normalize();
       const rest=new Vector3(...fit.joints[b]).sub(new Vector3(...fit.joints[a])).normalize();
       const inverse=new Quaternion().setFromUnitVectors(axis,rest);
       const [u,v]=photo.uv[a],du=photo.uv[b][0]-u,dv=photo.uv[b][1]-v;
       return {a,b,axis,length,inverse,rest,u,v,du,dv};
     });
     const p=new Vector3(),delta=new Vector3(),off=new Vector3();
     for(let i=0;i<surface.count;i++){
       p.fromBufferAttribute(positions,i).multiplyScalar(extent);
       let best=bones[0],bestDist=Infinity,t=0;
       for(const bone of bones){
         delta.copy(p).sub(points[bone.a]);
         const along=Math.max(0,Math.min(bone.length,delta.dot(bone.axis)));
         const distance=delta.addScaledVector(bone.axis,-along).lengthSq();
         if(distance<bestDist){bestDist=distance;best=bone;t=along}
       }
       off.copy(p).sub(points[best.a]).addScaledVector(best.axis,-t).applyQuaternion(best.inverse);
       const along=t/Math.max(.001,best.length);
       const side=(off.y*best.rest.x-off.x*best.rest.y)/Math.max(.001,best.length);
       const sign=fit.mirror?-1:1;
       // The far side and forearm were outside the photographed hand surface.
       if(off.z<-.06 || p.y<points[0].y-.06)uv.setXY(i,.001,.001);
       else uv.setXY(i,best.u+along*best.du-sign*side*best.dv/photo.aspect,best.v+along*best.dv+sign*side*best.du*photo.aspect);
     }
     uv.needsUpdate=true;
   }
   surface.geometry.computeBoundingSphere();surface.scale.setScalar(extent);return surface;
 },[points,surface,finger,wristRadius,outline,photo,fit]);
 useEffect(()=>()=>hand.geometry.dispose(),[hand]);useEffect(()=>()=>skin.dispose(),[skin]);
 const piece=useMemo(()=>{
   const group=new Group(),copy=scene.clone(true);
   // Worn metal: the chosen house metal, lit by the softbox studio in a warm, lit room (never black on skin).
   dress(copy,studio.texture,new URL(model,window.location.href).searchParams.get('metal')??'');
   const bounds=new Box3().setFromObject(copy),size=bounds.getSize(new Vector3());
   copy.position.sub(bounds.getCenter(new Vector3()));group.add(copy);
   const axis=size.z<=size.x&&size.z<=size.y?new Vector3(0,0,1):size.y<=size.x?new Vector3(0,1,0):new Vector3(1,0,0);
   if(watch)group.rotation.z=-Math.PI/2;else if(axis.z)group.rotation.x=Math.PI/2;else if(axis.x)group.rotation.z=-Math.PI/2;
   const diameter=wrist?wristRadius*2.24:finger*2.45;
   group.scale.setScalar(diameter/(watch?Math.max(size.y,.00001):Math.max(size.x,size.y,size.z,.00001)));
   const mount=new Group();mount.add(group);
   mount.position.copy(wrist?points[0].clone().add(new Vector3(0,-.22,0)):points[13].clone().lerp(points[14],.35));
   if(!wrist)mount.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),points[14].clone().sub(points[13]).normalize()));
   return mount;
 },[model,scene,points,wrist,watch,wristRadius,finger,studio]);
 return <group ref={pivot} scale={[fit?.mirror?-1:1,1,1]}><primitive object={hand}/><primitive object={piece}/></group>;
}
export default function FittingHandScene(props:{model:string;fit:HandFit|null;wrist:boolean;watch:boolean;tone:number;colour?:string;live:Joint[]|null;curls:number[]}){
 return <Canvas frameloop="demand" dpr={[1,1.6]} camera={{position:[0,0,4.8],fov:40}}><ambientLight intensity={.65}/><directionalLight position={[-3,4,5]} intensity={2.3}/><Environment files="/ames-engine/environments/jewellery-tent-v3.hdr"/><Model {...props}/><OrbitControls enablePan={false} minDistance={1.3} maxDistance={6} target={[0,props.wrist?-.37:.35,0]}/></Canvas>;
}
