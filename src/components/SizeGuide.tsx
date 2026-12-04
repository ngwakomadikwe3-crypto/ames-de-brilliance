'use client';

import {useState} from 'react';
import CameraJewellery from './CameraJewellery';
import { TRY_ON_ENABLED } from '@/lib/try-on';

export default function SizeGuide({wrist,model,category}:{wrist:boolean;model:string;category:string}){
  const [open,setOpen]=useState(false);
  if(!TRY_ON_ENABLED)return null; // the camera size guide is a try-on, switched off with the rest
  return <>
    <button type="button" disabled={!model} className="min-h-11 underline" onClick={()=>setOpen(true)}>
      {wrist?'Virtual try-on':'Try on & measure'}
    </button>
    {open && <CameraJewellery mode="wear" model={model} category={category} onClose={()=>setOpen(false)}/>}
  </>;
}
