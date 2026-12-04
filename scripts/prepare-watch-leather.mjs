// Install the watch strap renderer alongside the pinned engine at build time.
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../jewelry/PhysicalStudioModel.tsx');
let source=await readFile(file,'utf8');
if(source.includes('const leatherPalette')&&!source.includes('const curvedStrap')){
 const start=source.includes('    const photoGrainStrap')?source.indexOf('    const photoGrainStrap'):source.includes('    const embossedStrap')?source.indexOf('    const embossedStrap'):source.indexOf('    const leatherPalette'),end=source.indexOf('    return {root,size:bounds.getSize',start);
 if(start<0||end<0)throw Error('Leather renderer changed');
 source=source.slice(0,start)+source.slice(end);
}
if(!source.includes('const curvedStrap')){
 const anchor='    return {root,size:bounds.getSize';
 if(!source.includes(anchor))throw Error('Watch renderer changed');
 source=(source.includes('import {CanvasTexture, RepeatWrapping}')?'':"import {CanvasTexture, RepeatWrapping} from 'three'\n")+(source.includes('import {CapsuleGeometry}')?'':"import {CapsuleGeometry} from 'three'\n")+source.replace(anchor,`    const curvedStrap=true;\n    const leatherPalette:Record<string,string>={black:'#292624',cognac:'#be7850',espresso:'#83563f',burgundy:'#732d40',navy:'#273b53',forest:'#344c39'};
    const query=new URL(url,window.location.href).searchParams;
    let leather=query.get('leather')??'';
    root.traverse(o=>{if(o.userData.ames_leather)leather=String(o.userData.ames_leather)});
    if(curvedStrap && info?.kind==='watch' && Object.hasOwn(leatherPalette,leather)){
      const hide: Object3D[]=[];
      const skin=new MeshPhysicalMaterial({color:leatherPalette[leather],metalness:0,roughness:.39,clearcoat:.34,clearcoatRoughness:.30});
      const grain=document.createElement('canvas');grain.width=56;grain.height=188;
      const ctx=grain.getContext('2d');
      if(ctx){
        const sample=atob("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");
        const pixels=ctx.createImageData(56,188);
        for(let i=0;i<sample.length;i++){
          const tone=Math.min(255,Math.round(40+sample.charCodeAt(i)*1.55));
          pixels.data.set([tone,tone,tone,255],4*i);
        }
        ctx.putImageData(pixels,0,0);
        const texture=new CanvasTexture(grain);texture.wrapT=RepeatWrapping;
        skin.map=texture;skin.bumpMap=texture;skin.bumpScale=.075;
        skin.addEventListener('dispose',()=>texture.dispose());
      }
      const thread=new MeshPhysicalMaterial({color:leatherPalette[leather],roughness:.78});thread.color.lerp(thread.color.clone().set('#c69667'),.52);
      const hardware=new MeshPhysicalMaterial({color:'#e0ddd5',metalness:1,roughness:.19,envMap:studio.metal});
      materials.push(skin,thread,hardware);
      const pitch=info.pitch,width=info.width_mm,verts:number[]=[],uv:number[]=[],idx:number[]=[];
      // A padded oval cross-section with rounded edges, running along each existing strap joint.
      for(let end=0;end<2;end++)for(let j=0;j<=32;j++){const a=j*Math.PI/16,c=Math.cos(a),s=Math.sin(a);
        verts.push((end-.5)*pitch*1.05,Math.sign(s)*Math.pow(Math.abs(s),.55)*1.65,Math.sign(c)*Math.pow(Math.abs(c),.55)*width*.49);
        uv.push(.5+.49*Math.sign(c)*Math.pow(Math.abs(c),.55),end*pitch/(width*3.36));if(end&&j){const i=j-1;idx.push(i,i+33,i+1,i+33,i+34,i+1)}}
      const pad=new BufferGeometry();pad.setAttribute('position',new BufferAttribute(new Float32Array(verts),3));pad.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));pad.setIndex(idx);pad.computeVertexNormals();skin.side=2;
      const stitch=new BoxGeometry(pitch*.28,.20,.22);geometries.push(pad,stitch);
      for(const {object,order} of links){
        if(/head/i.test(object.name))continue;
        for(const child of object.children)hide.push(child);
        const section=pad.clone();geometries.push(section);
        const positions=section.getAttribute('position'),coords=section.getAttribute('uv');
        for(let i=0;i<positions.count;i++){
          const along=order+positions.getX(i)/pitch;
          const taper=.82+.18*Math.min(1,Math.max(0,1-Math.abs(along-links.length/2)/(links.length/2)));
          const tip=order===links.length-1?1-.48*Math.pow(Math.max(0,positions.getX(i)/pitch+.5),2):1;
          const lateral=Math.abs(positions.getZ(i))/(width*.49);
          if(order===links.length-1 && i>=33)positions.setX(i,positions.getX(i)+pitch*.45*(1-lateral*lateral));
          if(order===0)positions.setX(i,positions.getX(i)*.28+pitch*.39);
          positions.setZ(i,positions.getZ(i)*taper*tip);
          coords.setY(i,coords.getY(i)+order*pitch/(width*3.36));
        }
        section.computeVertexNormals();
        let face=skin;
        if(order>=links.length-5){
          face=skin.clone();const mask=document.createElement('canvas');mask.width=128;mask.height=128;
          const c=mask.getContext('2d');if(c){c.fillStyle='white';c.fillRect(0,0,128,128);c.fillStyle='black';
            c.beginPath();c.ellipse(64,64,8,17,0,0,Math.PI*2);c.fill();
            const a=new CanvasTexture(mask);a.wrapT=RepeatWrapping;a.repeat.y=width*3.36/pitch;
            face.alphaMap=a;face.alphaTest=.5;face.addEventListener('dispose',()=>a.dispose())}
          materials.push(face);
        }
        object.add(new Mesh(section,face));
        const bar=(a:Vector3,b:Vector3,r:number,m:MeshPhysicalMaterial)=>{
          const dir=b.clone().sub(a),geo=new CapsuleGeometry(r,Math.max(.01,dir.length()-2*r),4,12);
          geometries.push(geo);const part=new Mesh(geo,m);part.position.copy(a).lerp(b,.5);
          part.quaternion.setFromUnitVectors(new Vector3(0,1,0),dir.normalize());object.add(part)};
        if(order===0){
          const a=pitch*.69,b=width*.435,y=1.45;
          for(const sign of [-1,1]){
            bar(new Vector3(-a,y,sign*b),new Vector3(a,y,sign*b),.8,hardware);
            bar(new Vector3(sign*a,y,-b),new Vector3(sign*a,y,b),.8,hardware)}
          bar(new Vector3(-a,y,0),new Vector3(a+.2,y+.5,0),.55,hardware);
        }else if(order===1||order===2){
          const ring=new BufferGeometry(),points:number[]=[],loopUV:number[]=[],indices:number[]=[];
          for(let i=0;i<=40;i++)for(let j=0;j<=10;j++){
            const a=i*Math.PI/20,b=j*Math.PI/5,c=Math.cos(a),s=Math.sin(a);
            points.push(1.65*Math.sin(b),Math.sign(s)*Math.pow(Math.abs(s),.42)*2.02+.5*s*Math.cos(b),Math.sign(c)*Math.pow(Math.abs(c),.42)*width*.425+.5*c*Math.cos(b));
            loopUV.push(i/40,j/10);
            if(i&&j){const k=i*11+j;indices.push(k-12,k-1,k,k-12,k,k-11)}
          }
          ring.setAttribute('position',new BufferAttribute(new Float32Array(points),3));ring.setAttribute('uv',new BufferAttribute(new Float32Array(loopUV),2));ring.setIndex(indices);ring.computeVertexNormals();geometries.push(ring);
          object.add(new Mesh(ring,skin));
        }
        if(order!==0)for(const side of [-1,1])for(const x of [-.33,0,.33]){
          const seam=new Mesh(stitch,thread);const edge=section.getAttribute('position').getZ(x>0?33:0);seam.position.set(x*pitch,1.55,side*edge*.85);seam.rotation.y=side*.09;object.add(seam)}
      }
      hide.forEach(o=>{o.visible=false});
    }
`+anchor);
 await writeFile(file,source);
}

// End links ride on their neighbouring strap link; under leather they stay as the metal piece meeting the case.
{
 const hideAll='for(const child of object.children)hide.push(child);';
 if(source.includes(hideAll)){
  source=source.replace(hideAll,"for(const child of object.children)if(!/end[_ ]link/i.test(child.name))hide.push(child);");
  await writeFile(file,source);
 }
}

if(!source.includes('const railJoints:')){
 const anchor='    return {root,size:bounds.getSize';
 const insert=`    const railJoints: {from:Object3D;to:Object3D;end:Vector3;start:Vector3;bridge:Mesh}[]=[];
    const sortedLinks=[...links].sort((a,b)=>a.order-b.order);
    for(let i=1;i<sortedLinks.length;i++){
      const from=sortedLinks[i-1].object,to=sortedLinks[i].object;
      const rails=(link:Object3D)=>link.children.filter((o):o is Mesh=>o instanceof Mesh && !!o.userData.ames_rail_joint);
      const nextRails=rails(to);
      rails(from).forEach((rail,k)=>{
        if(!nextRails[k]||!from.parent)return;
        const a=rail.userData.ames_rail_joint,b=nextRails[k].userData.ames_rail_joint;
        const geo=new CylinderGeometry(a.radius,a.radius,1,10);
        const bridge=new Mesh(geo,rail.material);
        bridge.visible=false;geometries.push(geo);from.parent.add(bridge);
        railJoints.push({from,to,end:new Vector3().fromArray(a.end),start:new Vector3().fromArray(b.start),bridge});
      });
    }
    const a=new Vector3(),b=new Vector3(),up=new Vector3(0,1,0);
    const updateJoints=()=>{
      for(const j of railJoints){
        a.copy(j.end).applyQuaternion(j.from.quaternion).add(j.from.position);
        b.copy(j.start).applyQuaternion(j.to.quaternion).add(j.to.position);
        const distance=a.distanceTo(b);
        j.bridge.visible=distance>.001;
        if(!j.bridge.visible)continue;
        j.bridge.position.copy(a).lerp(b,.5);j.bridge.scale.y=distance;
        j.bridge.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
      }
    };
`;
 if(!source.includes(anchor)||!source.includes('  const flatProgress='))throw Error('Chain renderer changed');
 source="import {CylinderGeometry} from 'three'\nimport {useFrame} from '@react-three/fiber'\n"+source.replace(anchor,insert+'    return {root,updateJoints,size:bounds.getSize').replace('  const flatProgress=', '  useFrame(()=>built.updateJoints());\n  const flatProgress=');
 await writeFile(file,source);
}

if(!source.includes("'ames:hand-orbit'")){
 const anchor='  const flatProgress=';
 if(!source.includes(anchor))throw Error('Jewellery interaction hook changed');
 const hook=`  useEffect(()=>{
    const canvas=gl.domElement;
    const offset=new Vector3(),angles=new Spherical();
    const turn=(event:Event)=>{
      const {x,y}=(event as CustomEvent<{x:number;y:number}>).detail;
      if(!controls||!Number.isFinite(x)||!Number.isFinite(y))return;
      offset.copy(camera.position).sub(controls.target);
      angles.setFromVector3(offset);
      angles.theta-=x*4;
      angles.phi=Math.max(.10,Math.min(Math.PI-.10,angles.phi+y*3));
      camera.position.copy(controls.target).add(offset.setFromSpherical(angles));
      controls.update();invalidate();
    };
    canvas.addEventListener('ames:hand-orbit',turn);
    return ()=>canvas.removeEventListener('ames:hand-orbit',turn);
  },[gl,camera,controls,invalidate]);
`;
 source="import {Spherical} from 'three'\n"+source.replace(anchor,hook+anchor);
 await writeFile(file,source);
}
