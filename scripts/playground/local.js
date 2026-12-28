import {painting} from '../../src/load.js'
import sundown from '../../art/sundown.webp'
import east from '../../art/east.webp'
import flight from '../../art/flight.webp'
import './local.css'

// Use the game's painting decoder and texture budget, reading the checked-in
// paintings individually. The runner's mesh is generated entirely in memory.
export async function load(progress,low,targets,sheets){
  const images=Object.entries({sundown,east,flight}).filter(([name])=>targets[name]!==null)
  let done=0
  await Promise.all(images.map(async ([name,url])=>{
    const response=await fetch(url)
    if(!response.ok)throw Error('Could not load '+name)
    await painting(name,await response.arrayBuffer(),targets[name],sheets.share(name))
    progress(++done/images.length)
  }))
  return {asset:null}
}

export async function person(){throw Error('Extra characters require a packed build')}
export const multiplayer=()=>({on:false,set(){}})
const noop=()=>{}
export const createSound=()=>({
  on:false,music:false,enabled:false,start:noop,ahead:noop,update:noop,
  effect:noop,toggle:noop,toggleMusic:noop,soundtrack:noop
})
