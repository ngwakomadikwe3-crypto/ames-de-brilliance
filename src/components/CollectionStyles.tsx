'use client';
import {useEffect,useState} from 'react';
import {HouseChoices} from './HouseChoices';
import {BAND_GEMS,BAND_WIDTHS,bandFile,bandUrl,setBandGem} from '../lib/wedding-bands';
import {SHAPED,STONE_SHAPES,houseStyleFile,houseStyleSlug,styleTitle} from '../lib/house-styles';

const necklaces=['Prong Set','Rub Over Tennis','Bow Tie','Illusion','Cluster'];
const bracelets=['Tennis','Prong Set','Bezel Set','Delicate'];
const bangles=['Claw Set','Channel Set','Pavé Set','Fancy Bangles'];
const womens=['Diamond Set','Vintage','Gemstone'];
const mens=['Diamond Set','Gemstone'];
export function useCollectionStyles(id:string){
  const kind=({'demo-pave-solitaire':'ring','ames-pear-fringe-necklace':'necklace','ames-tennis-bracelet':'bracelet'} as Record<string,string>)[id];
  const [style,setStyle]=useState('Original'),[family,setFamily]=useState(kind==='ring'?'Women’s':'Bracelets');
  const [metal,setMetal]=useState('Platinum'),[width,setWidth]=useState('3'),[stone,setStone]=useState('Natural Diamond'),[shape,setShape]=useState('Round'),[gem,setGem]=useState('Sapphire');
  const [model,setModel]=useState({key:'',url:'',error:false});
  // Every style is a real model: rings the wedding bands (per style and width), necklaces and bracelets the house
  // styles (per style and stone shape). Metal by the engine; gemstones set here, in the model's stone carriers.
  const file=style==='Original'||!kind?'':kind==='ring'?bandFile(family,style,width):houseStyleFile(kind,family,style,shape);
  const gemmed=kind==='ring'?style==='Gemstone'&&gem!=='Sapphire':kind==='bracelet'&&stone==='Gemstone';
  const gemId=file&&gemmed?BAND_GEMS[gem]:'';
  const key=JSON.stringify([file,gemId,metal]);
  useEffect(()=>{
    if(!file||!gemId)return;
    let disposed=false,url='';
    fetch(file).then(r=>{if(!r.ok)throw Error('Style unavailable');return r.arrayBuffer()}).then(raw=>{
      if(disposed)return;
      url=URL.createObjectURL(new Blob([setBandGem(raw,gemId,metal)],{type:'model/gltf-binary'}));
      setModel({key,url,error:false});
    }).catch(()=>{if(!disposed)setModel({key,url:'',error:true})});
    return ()=>{disposed=true;if(url)URL.revokeObjectURL(url)};
  },[file,gemId,metal,key]);
  function row(label:string,value:string,items:string[],change:(v:string)=>void){
    return <HouseChoices label={label} value={value} choices={Object.fromEntries(items.map(v=>[v,label==='Band width'?v+' mm':v]))} onChange={change}/>;
  }
  const styles=kind==='necklace'?necklaces:kind==='bracelet'?(family==='Bangles'?bangles:bracelets):(family==='Men’s'?mens:womens);
  const controls=kind&&<div>
    {kind!=='necklace'&&row(kind==='ring'?'Wedding rings':'Collection',family,kind==='ring'?['Women’s','Men’s']:['Bracelets','Bangles'],v=>{setFamily(v);setStyle(kind==='ring'?'Diamond Set':v==='Bangles'?bangles[0]:bracelets[0]);if(kind==='ring')setWidth(v==='Men’s'?'5':'3')})}
    {row(kind==='ring'?'Ring style':kind==='necklace'?'Necklace style':'Bracelet style',style,['Original',...styles],setStyle)}
    {style!=='Original'&&<>
      {style!=='Black Zirconium'&&row('Metal',metal,['Platinum','White Gold','Yellow Gold','Rose Gold','Palladium','Black Zirconium'],setMetal)}
      {kind==='ring'&&row('Band width',width,BAND_WIDTHS,setWidth)}
      {kind==='ring'&&style==='Gemstone'&&row('Gemstone',gem,Object.keys(BAND_GEMS),setGem)}
      {kind==='bracelet'&&row('Stone type',stone,['Natural Diamond','Gemstone'],setStone)}
      {kind==='bracelet'&&stone==='Gemstone'&&row('Gemstone',gem,Object.keys(BAND_GEMS),setGem)}
      {kind==='bracelet'&&SHAPED.has(houseStyleSlug(kind,family,style))&&row('Stone shape',shape,STONE_SHAPES,setShape)}
    </>}
  </div>;
  const src=file&&!gemId?bandUrl(file,metal):model.key===key?model.url:'';
  const shaped=kind==='bracelet'&&SHAPED.has(houseStyleSlug(kind,family,style));
  const configuration=[kind!=='necklace'&&family,style,metal,kind==='ring'&&width+' mm',kind==='ring'&&style==='Gemstone'&&gem,
    kind==='bracelet'&&(stone==='Gemstone'?gem:stone),shaped&&shape].filter(Boolean).join(' · ');
  return {metal,configuration,controls,active:!!kind&&style!=='Original',src,error:!src&&!!file&&model.key===key&&model.error,style,
    title:kind&&style!=='Original'?styleTitle(kind,family,style):''};
}
