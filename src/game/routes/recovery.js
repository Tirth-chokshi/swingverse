// A sphere can be approached from any direction. Wait for a close approach
// and a sustained departure before calling it a near miss. This is a local
// HUD hint only. It never generates a race event or changes the target.
const range = 10, retreat = 3, delay = .12, duration = 2.5

export function recovery() {
  let nearest = Infinity, height = 0, leaving = null, until = 0, cue = null

  function clear() {
    nearest = Infinity
    leaving = cue = null
  }

  // distance and y are measured at the closest point on this physics step.
  // A stationary player can neither approach nor leave the checkpoint.
  function observe(t,reach,distance,y,moving,approaching) {
    if (!moving) { leaving = null; return }
    if (approaching) {
      clear()
      if (distance <= reach+range) {
        nearest = distance
        height = y
      }
      return
    }
    if (nearest === Infinity) return
    leaving ??= t
    if (t-leaving < delay || distance-nearest < retreat) return

    // Near the vertical axis we can say how much higher or lower the body
    // would have had to be. Elsewhere give the shortest gap to the sphere.
    const flat2 = Math.max(0,nearest*nearest-height*height)
    if (flat2 <= .25*reach*reach) {
      cue = {gap:Math.abs(height)-Math.sqrt(reach*reach-flat2),side:height>0?'high':'low'}
    } else {
      cue = {gap:nearest-reach,side:'off'}
    }
    until = t+duration
    nearest = Infinity
  }

  return {clear,observe,read:t=>t < until ? cue : null}
}
