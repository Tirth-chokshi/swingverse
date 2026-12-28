// The Map page and the atlas share one lazy import for the current city.
const lists = { manhattan:()=>import('./places/manhattan.js'), sunset:()=>import('./places/sunset.js') }
export const placesFor = city => lists[city]()

// A visit is to an area, at any height. Even the fastest dive covers less
// than two horizontal metres per tick. Test the actual position, so a map
// jump can never collect a string of places between its ends.
export const radius = 70

export async function toursFor(city,storage=()=>localStorage) {
  const {places,tours} = await placesFor(city)
  return tours.map(({id,name,stops})=>{
    const key = 'swing-tour-1-'+city+'-'+id
    const points = stops.map(label=>{
      const [,x,z] = places.find(p=>p[0] === label)
      return {name:label,x,z}
    })
    let count = 0
    try {
      const saved = Number(storage().getItem(key))
      if (Number.isInteger(saved) && saved >= 0 && saved <= points.length) count = saved
    } catch { /* This page only. */ }
    return {id,name,points,
      get count(){return count},
      get complete(){return count === points.length},
      start(position){
        let index = this.complete ? 0 : count
        const near = p=>Math.hypot(points[index].x-p.x,points[index].z-p.z) <= radius
        // Starting in a circle (including via Go here) needs a fresh entry.
        let inside = near(position)
        return {id,name,points,
          get index(){return index},
          get next(){return points[index]},
          get inside(){return inside},
          visit(p){
            if (index === points.length) return null
            if (!near(p)) { inside = false; return null }
            if (inside) return null
            const stop = points[index++], last = index === points.length
            // Keep the completed stamp even during an unfinished replay.
            if (index > count) {
              count = index
              try { storage().setItem(key,String(count)) } catch { /* This page only. */ }
            }
            return {type:'visit',name:stop.name,tour:name,last}
          }
        }
      }}
  })
}
