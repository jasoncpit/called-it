import groups from "./equivalents.json" with {type:"json"}
import {key} from "./game.js"
const normal=t=>key(t).replaceAll("’","'").replace(/[.?!]+$/,"").trim()
const aliases=new Map(groups.flatMap(group=>group.map(text=>[normal(text),normal(group[0])])))
export function eventKey(text){
 const k=normal(text)
 return aliases.get(k)||k||key(text)
}
