'use client';
import Link from 'next/link';
import {useEffect,useRef} from 'react';
import HouseWordmark from './HouseWordmark';
import {useSilk,backgrounds,chooseBackground,type Background} from './SilkPreference';
import {LanguageSetting} from './AtelierLanguage';

export default function HouseNavigation({light=false,language=true,staff}:{light?:boolean;language?:boolean;
 /** the house's staff pages (dashboard, compliance, staff sign in), at the foot of the menu */ staff?:{label:string;href:string;active?:boolean}[]}){
 const silk=useSilk(), menu=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
   const close=(e:PointerEvent)=>{if(menu.current&&!menu.current.contains(e.target as Node))menu.current.open=false};
   document.addEventListener('pointerdown',close);return ()=>document.removeEventListener('pointerdown',close);
 },[]);
 return <div className="house-navigation"><details ref={menu} onKeyDown={e=>{if(e.key==='Escape'&&menu.current){menu.current.open=false;menu.current.querySelector('summary')?.focus()}}}>
 <summary aria-label="Menu"><span aria-hidden="true">☰</span></summary>
 <nav aria-label="House menu" onClick={e=>{if((e.target as HTMLElement).closest('a')&&menu.current)menu.current.open=false}}>
 {Object.entries({'Boutique & SAME':'/app','My workspace':'/workspace','Profile & settings':'/app/account','My cart':'/cart','Purchases & invoices':'/app/billing'}).map(([name,href])=><Link key={href} href={href}>{name}</Link>)}
 {language&&<LanguageSetting menu/>}
 <label>Silk background <select className="min-h-9" value={silk} onChange={e=>chooseBackground(e.target.value as Background)}>{backgrounds.map(v=><option key={v}>{v}</option>)}</select></label>
 {staff&&staff.length>0&&<div className="mt-1 grid border-t pt-1 text-[12px] opacity-80" style={{borderColor:'color-mix(in srgb, currentColor 18%, transparent)'}} aria-label="Staff">{staff.map(l=><Link key={l.href} href={l.href} aria-current={l.active?'page':undefined}>{l.label}</Link>)}</div>}
 </nav></details><Link href="/app" aria-label="HOUSEofAMES home"><HouseWordmark size={14} tone={silk==='White'||(silk==='Emerald'&&light)?'ink':'light'}/></Link></div>;
}