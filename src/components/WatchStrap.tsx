'use client';
import {HouseChoices} from './HouseChoices';
import {DIAL_FACES} from '../lib/dial-faces';
/** A watch's numerals: as it was designed, or any of the house's faces (lib/watch-dial). */
export function WatchNumerals({value,onChange}:{value:string;onChange:(v:string)=>void}){
 return <HouseChoices label="Numerals" value={value} choices={{'':'As designed',...DIAL_FACES}} onChange={onChange}/>;
}
export const leatherColours={black:'Black',cognac:'Cognac',espresso:'Espresso',burgundy:'Burgundy',navy:'Navy',forest:'Forest green'};
export function WatchStrap({strap,colour,setStrap,setColour}:{strap:string;colour:string;setStrap:(v:string)=>void;setColour:(v:string)=>void}){
 return <><HouseChoices label="Strap" value={strap} choices={{metal:'Metal bracelet',leather:'Leather strap'}} onChange={setStrap}/>
 {strap==='leather'&&<HouseChoices label="Leather colour" value={colour} choices={leatherColours} onChange={setColour}/>}</>;
}
