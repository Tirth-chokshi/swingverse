// A small, articulated courier for testing the city without the external scans.
// Use the same joint samples as distant players, in metres and facing +Z.
import * as T from 'three'
import {poses} from '../../src/crowd/poses.js'
import {mirrored} from '../../src/crowd/retarget.js'
import {dusk, outfit} from '../../src/player/wardrobe.js'

const {names, clips}=poses
const data=new Int16Array(Uint8Array.from(atob(poses.data),c=>c.charCodeAt(0)).buffer)
const other=new Int16Array(data.length)
for(let i=0;i<clips.swing.n;i++){
  const frame=clips.swing.at+i
  mirrored(data,names,frame,other,frame)
}
const vec=()=>new T.Vector3()
const sides=['_l','_r']
const up=new T.Vector3(0,1,0)

function sample(clip,at){
  const {keys,n}=clip
  if(!keys){
    const f=(at-Math.floor(at))*n,i=Math.floor(f)
    return [clip.at+i,clip.at+(i+1)%n,f-i]
  }
  const j=keys.findIndex(k=>k>=at)
  if(j<=0){
    const f=clip.at+(j<0?n-1:0)
    return [f,f,0]
  }
  return [clip.at+j-1,clip.at+j,(at-keys[j-1])/(keys[j]-keys[j-1])]
}

// The city's post-process expects painted RGB and zero alpha from the player.
function suit(night){
  return new T.ShaderMaterial({
    uniforms:{night},
    vertexShader:`
      varying vec3 shade;
      varying vec3 face;
      void main(){
        mat3 m=mat3(instanceMatrix);
        vec3 n=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
        face=normalize(normalMatrix*n);
        shade=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      varying vec3 face;
      uniform float night;
      void main(){
        vec3 n=normalize(face);
        float light=dot(n,normalize(vec3(-.7,.9,.45)));
        vec3 lit=shade*(.68+.32*smoothstep(-.23,.12,light));
        lit+=vec3(.22,.13,.07)*smoothstep(.68,.74,light);
        lit=mix(lit,lit*vec3(.67,.73,.96),night*.7);
        lit+=vec3(.36,.25,.15)*(1.-smoothstep(.04,.36,n.z));
        gl_FragColor=vec4(lit,0.);
      }`
  })
}

export function makePlayer(asset,shared={}){
  const root=new T.Group(), feet=[vec(),vec()], wrists=[vec(),vec()], eyes=vec()
  const body=new T.InstancedMesh(new T.SphereGeometry(1,12,9),suit(shared.night??{value:0}),35)
  root.name='Courier'
  root.add(body)
  body.castShadow=true
  body.frustumCulled=false
  body.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const joints=Object.fromEntries(names.map(key=>[key,vec()]))
  const points=Object.values(joints)
  const matrix=new T.Matrix4(), rotate=new T.Quaternion(), axis=vec(), scale=vec(), mid=vec()
  const across=vec(), forward=vec(), vertical=vec(), colour=new T.Color()
  const ink=0x1d1d3b, white=0xffefce, mint=0x47f8de
  let phase=0, worn=dusk, dye=true, count=0, danceName=null
  const player={root,feet,wrists,eyes,pace:{peak:0},update,
    get outfit(){return worn},
    wear(set){worn=(typeof set==='string'?outfit(set):set)??dusk;dye=true},
    get dancing(){return !!danceName}, get danceName(){return danceName},
    playDance(id){danceName=id},toggleDance(){danceName=null},travel:0,flipDance:()=>0
  }

  function oval(centre,x,y,z,hex,q=rotate){
    matrix.compose(centre,q,scale.set(x,y,z))
    body.setMatrixAt(count,matrix)
    if(dye)body.setColorAt(count,colour.setHex(hex,T.LinearSRGBColorSpace))
    count++
  }
  function limb(a,b,r,hex,length=.55){
    axis.subVectors(b,a)
    const half=Math.max(r,axis.length()*length)
    rotate.setFromUnitVectors(up,axis.normalize())
    oval(mid.lerpVectors(a,b,.5),r,half,r,hex)
  }
  function frame(a,b){
    vertical.subVectors(b,a).normalize()
    forward.crossVectors(across,vertical).normalize()
    across.crossVectors(vertical,forward).normalize()
    rotate.setFromRotationMatrix(matrix.makeBasis(across,vertical,forward))
  }
  const local=vec(), tip=vec()
  const offset=(base,x,y,z)=>local.copy(base).addScaledVector(across,x)
    .addScaledVector(vertical,y).addScaledVector(forward,z)

  function draw(){
    const p=joints, {jacket,lining,trousers,shoes}=worn
    count=0
    across.subVectors(p.upperarm_l,p.upperarm_r)
    frame(p.hip,p.neck)
    oval(p.hip,.185,.139,.14,trousers)
    oval(offset(p.spine_02,0,.006,0),.224,.302,.163,jacket)
    oval(offset(p.hip,0,.052,0),.193,.057,.151,ink)
    oval(offset(p.spine_02,0,.032,-.115),.158,.193,.084,ink)
    oval(offset(p.spine_02,0,.04,-.135),.132,.157,.079,lining)
    // Short chevrons on the pack help the player read a turn at speed.
    tip.copy(offset(p.spine_02,0,.082,-.214))
    for(const d of [-1,1])limb(tip,offset(p.spine_02,d*.078,-.001,-.202),.018,white)
    frame(p.neck,p.head)
    oval(p.neck,.199,.094,.177,lining)
    frame(p.head,p.head_end)
    oval(offset(p.head,0,.102,0),.158,.179,.155,ink)
    oval(offset(p.head,0,.137,-.014),.163,.159,.151,shoes)
    oval(offset(p.head,0,.141,-.025),.036,.163,.157,white)
    oval(offset(p.head,0,.092,.087),.165,.083,.106,ink)
    oval(offset(p.head,0,.104,.164),.105,.025,.034,mint)
    for(const [i,s] of sides.entries()){
      const shoulder=p['upperarm'+s],elbow=p['lowerarm'+s],wrist=p['hand'+s]
      const hip=p['upperleg'+s],knee=p['lowerleg'+s],ankle=p['foot'+s],toe=p['ball'+s]
      limb(shoulder,elbow,.089,jacket,.74)
      limb(elbow,wrist,.074,jacket,.66)
      oval(elbow,.076,.08,.076,ink)
      oval(mid.lerpVectors(elbow,wrist,.79),.077,.048,.077,lining)
      limb(wrist,p['middle_01'+s],.061,ink,.95)
      oval(wrist,.065,.036,.065,mint)
      limb(hip,knee,.097,trousers,.62)
      oval(knee,.075,.09,.081,ink)
      limb(knee,ankle,.075,trousers,.62)
      oval(ankle,.08,.087,.084,white)
      limb(ankle,toe,.082,shoes,.82)
      wrists[i].copy(wrist).applyMatrix4(root.matrixWorld)
      feet[i].copy(toe).applyMatrix4(root.matrixWorld)
    }
    eyes.copy(p.head).lerp(p.head_end,.6).applyMatrix4(root.matrixWorld)
    body.count=count
    body.instanceMatrix.needsUpdate=true
    if(dye)body.instanceColor.needsUpdate=true
    dye=false
  }

  function update(t,dt,speed,reset,action){
    player.action=action
    const {mode,anchor,hand,dive,velocity}=action
    let clip=clips.idle, at=t*.25
    if(reset){phase=0;danceName=null}
    if(mode!=='ground'||speed>.7) danceName=null
    if(anchor&&mode==='swing'){
      clip=clips.swing
      const yaw=root.rotation.y, pos=root.position
      const ahead=Math.sin(yaw)*(anchor.x-pos.x)+Math.cos(yaw)*(anchor.z-pos.z)
      at=Math.atan2(ahead,Math.max(.01,anchor.y-pos.y))
    }else if(mode==='swim'||mode==='wall'){
      clip=clips[mode]
      at=phase+=dt*(mode==='swim'?.5:.6+.12*velocity.length())
    }else if(mode==='land'){clip=clips.land;at=0}
    else if(mode!=='ground'){clip=dive?clips.dive:clips.air;at=-velocity.y}
    else if(speed>.7){
      clip=speed>3.2?clips.run:clips.walk
      at=phase+=dt*speed/clip.stride
    }
    const [a,b,f]=sample(clip,at)
    const source=clip===clips.swing&&hand<0?other:data
    const mix=reset?1:1-Math.exp(-dt*27)
    const stride=3*names.length
    for(let i=0;i<points.length;i++){
      const first=a*stride+i*3,last=b*stride+i*3
      axis.fromArray(source,first).lerp(mid.fromArray(source,last),f).multiplyScalar(.001)
      if(mode==='ground'||mode==='land')axis.y=Math.max(axis.y,.059)
      if(danceName){
        axis.x+=.15*Math.sin(t*6)*axis.y
        axis.y+=.07*Math.cos(t*12)*axis.y
      }
      points[i].lerp(axis,mix)
    }
    root.updateMatrixWorld(true)
    draw()
  }
  return player
}
