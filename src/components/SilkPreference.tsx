'use client';
import {useSyncExternalStore,useEffect} from 'react';
export const backgrounds=['Emerald','Burgundy','Pink','Sapphire','White','Dark'] as const;
export type Background=typeof backgrounds[number];
const key='ames-silk-colour';
let fallback:Background='Emerald';
function read():Background{
  try{const value=localStorage.getItem(key);return backgrounds.includes(value as Background)?value as Background:fallback}catch{return fallback}
}
function subscribe(update:()=>void){
  window.addEventListener('storage',update);window.addEventListener(key,update);
  return ()=>{window.removeEventListener('storage',update);window.removeEventListener(key,update)};
}
export function useSilk(){return useSyncExternalStore(subscribe,read,()=>'Emerald' as Background)}
export function chooseBackground(value:Background){
  fallback=value;try{localStorage.setItem(key,value)}catch{}
  window.dispatchEvent(new Event(key));
}
/** The colour the browser paints around the page (Safari's top bar, the overscroll area): the chosen silk's own tone. */
export const SILK_CHROME:Record<Background,string>={Emerald:'#061d19',Burgundy:'#30131d',Pink:'#4f2536',Sapphire:'#0a2547',White:'#faf9f7',Dark:'#212225'};
export function SilkRoot(){
  const value=useSilk();
  useEffect(()=>{
    document.documentElement.dataset.silk=value.toLowerCase();
    let meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if(!meta){meta=document.createElement('meta');meta.name='theme-color';document.head.appendChild(meta);}
    meta.content=SILK_CHROME[value];
  },[value]);
  return null;
}
