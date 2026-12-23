'use client';
import {WatchNumerals,WatchStrap,leatherColours} from './WatchStrap';
import {useEffect,useState} from 'react';
import {colourDiamondModel} from '../lib/diamond-colour';
import {useAtelierLanguage} from './AtelierLanguage';
import {diamondCuts,HouseChoices} from './HouseChoices';
import {HOUSE_METALS} from '../lib/metal-tone';
import {DIAL_FACES,isDialFace,type DialFace} from '../lib/dial-faces';
/** The choices a Boutique piece can be opened with (a wishlist version, a shared link, SAME in the chat), each checked. */
export type DesignChoice = Partial<Record<'cut'|'colour'|'mixed'|'shape'|'metal'|'strap'|'leather'|'dial',string>>;
const VALID:Record<keyof DesignChoice,(v:string)=>boolean>={cut:v=>v==='Original'||diamondCuts.includes(v),colour:v=>v===''||v in diamondColourNames,mixed:v=>v===''||v==='mixed',
  shape:v=>['Original','Square','Slim','Round'].includes(v),metal:v=>v in HOUSE_METALS,strap:v=>v==='metal'||v==='leather',leather:v=>v in leatherColours,dial:v=>v===''||isDialFace(v)};
export function checkedChoice(raw?:Record<string,string>):DesignChoice{
  return Object.fromEntries(Object.entries(raw??{}).filter(([k,v])=>k in VALID&&VALID[k as keyof DesignChoice](v))) as DesignChoice;
}
export function useDiamondDesign(source:string, ring:boolean, necklace:boolean, initial?:Record<string,string>) {
  const start=checkedChoice(initial);
  const [cut,setCut]=useState(start.cut??'Original'),[colour,setColour]=useState(start.colour??''),[mixed,setMixed]=useState(start.mixed??'');
  const [shape,setShape]=useState(start.shape??(source.includes('/ames-iced-watch/')?'Square':'Original'));
  const model=shape!=='Original' ? source.replace(/[^/]+\.glb.*$/,'watch-'+shape.toLowerCase()+'.glb?v=8') /* v=8: no diamonds on the dial (22 Dec 2026, scripts/iced-watch/clear-dial.mjs); v=6: satin clasp links, the round case's screw-down back (Dec 2026 audit); v=5 solid link backs and satin flank; bump when the shapes are rebuilt so cached copies refresh */ : necklace && cut!=='Original' ? source.replace(/[^/]+\.glb.*$/,'fringe-'+cut.toLowerCase()+'.glb') : ring && cut!=='Original' ? source.replace(/[^/]+\.glb.*$/,'solitaire-'+cut.toLowerCase()+'.glb?v=2') /* v=2: real claws, long cuts along the finger (Dec 2026) */ : source;
  const [variant,setVariant]=useState({key:'',url:''}),[error,setError]=useState('');
  const [metal,setMetal]=useState(start.metal??'silver');
  const [strap,setStrap]=useState(start.strap??'metal'),[leather,setLeather]=useState(start.leather??'cognac');
  const [dial,setDial]=useState(start.dial??'');   // a watch's numerals, put on by the viewer: the model itself is not rebuilt
  const strapQuery=strap==='leather'?'leather='+leather:'';
  const modelUrl=model+([metal!=='silver'?'metal='+metal:'',strapQuery].filter(Boolean).length?(model.includes('?')?'&':'?')+[metal!=='silver'?'metal='+metal:'',strapQuery].filter(Boolean).join('&'):'');
  const customised=!!colour;
  const key=model+colour+metal+strapQuery+mixed;
  useEffect(()=>{
    if(!customised)return;
    const abort=new AbortController();let url='';
    fetch(model,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer();}).then(b=>{
      if(abort.signal.aborted)return;
      url=URL.createObjectURL(colourDiamondModel(b,colour,metal,strap==='leather'?leather:'',!!mixed));setVariant({key,url});setError('');
    }).catch(()=>{if(!abort.signal.aborted)setError(key);});
    return ()=>{abort.abort();if(url)URL.revokeObjectURL(url);};
  },[model,colour,metal,customised,key,strap,leather,mixed]);
  return {dial:(dial||null) as DialFace|null,setDial,mixed,setMixed,strap,setStrap,leather,setLeather,metal,setMetal,shape,setShape,cut,setCut,colour,setColour,// While a new colour is prepared, the piece on screen stays (the last design, or the uncoloured model) so the
  // live scene swaps to the new design rather than closing and rebuilding.
  src:customised?(error===key?'':variant.key===key?variant.url:variant.url||modelUrl):modelUrl,error:customised && error===key};
}
export const diamondColourNames:Record<string,string>={'#ffffff':'Colourless','#a6bcf4':'Blue','#f3cb43':'Yellow','#f18cad':'Pink','#88bc8c':'Green','#dc9253':'Orange','#a17baa':'Purple','#987358':'Brown'};
/** The customer's choices in words, for the one-line summary beside "Make it yours". */
export function designSummary(design:ReturnType<typeof useDiamondDesign>, {ring,watch,necklace}:{ring:boolean;watch:boolean;necklace:boolean}) {
  return [(ring||necklace)&&design.cut!=='Original'&&design.cut+' cut', HOUSE_METALS[design.metal]??design.metal, design.colour?(diamondColourNames[design.colour]??'Coloured')+(design.mixed?' centre, diamonds around':' stones'):'', watch&&design.shape, watch&&design.strap==='leather'&&'Leather strap', watch&&design.dial&&DIAL_FACES[design.dial]].filter(Boolean).join(' · ');
}
export function DiamondControls({design,ring,watch,necklace}:{design:ReturnType<typeof useDiamondDesign>;ring:boolean;watch:boolean;necklace:boolean}) {
  const {t}=useAtelierLanguage();
  const colours={...diamondColourNames,'':watch?'Diamond, pink & yellow sapphire':'Original','#ffffff':'Colourless','#a6bcf4':'Blue','#f3cb43':'Yellow','#f18cad':'Pink','#88bc8c':'Green','#dc9253':'Orange','#a17baa':'Purple','#987358':'Brown'};
  // Shown inside the "Make it yours" sheet, so the choices are listed directly (no extra Personalise fold).
  return <div className="text-sm" data-personalise>
    {(ring || necklace) && <HouseChoices label={ring?'Centre cut':'Drop cut'} value={ring&&design.cut==='Round'?'Original':design.cut} choices={ring?{Original:'Round',...Object.fromEntries(diamondCuts.filter(c=>c!=='Round').map(c=>[c,c]))}:Object.fromEntries(['Original','Round','Oval','Cushion'].map(c=>[c,c]))} onChange={design.setCut}/>}
    {watch && <WatchStrap strap={design.strap} setStrap={design.setStrap} colour={design.leather} setColour={design.setLeather}/>}
    {watch && <WatchNumerals value={design.dial??''} onChange={design.setDial}/>}
    {watch && <HouseChoices label="Case shape" value={design.shape} choices={{Original:'Original',Square:'Square',Slim:'Slim rectangle',Round:'Round'}} onChange={design.setShape}/>}
    <HouseChoices label="Metal" value={design.metal} choices={HOUSE_METALS} onChange={design.setMetal}/>
    <HouseChoices label="Diamonds" value={design.colour} choices={colours} onChange={design.setColour}/>
    {/* Mixed stones: the colour on the feature stones only, diamonds kept around them. */}
    {design.colour && design.colour!=='#ffffff' && <HouseChoices label="Colour on" value={design.mixed} choices={{'':'Every stone',mixed:ring?'Centre stone, diamond band':watch?'Crown stone, diamond pavé':necklace?'Drops, diamond chain':'Feature stones, with diamonds'}} onChange={design.setMixed}/>}
  </div>;
}
