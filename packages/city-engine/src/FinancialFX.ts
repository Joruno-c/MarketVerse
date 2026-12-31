import { positionFlag } from './flag'
import type { PortraitFrame } from './landmarkView'
import * as T from 'three'
import { flightPoint, progressAt, type MetricOverlay, type DividendFlight } from './financeLayers'
import { pitch, type Tower } from './layout'

// One quad in the street plane. Separate radii, shapes and colours let a
// zero reading remain visibly different from an unavailable series.
const vertex = `
 varying vec2 st;
 void main() {
   st=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const haloShader = `
varying vec2 st;
uniform float volatility, turnover, clock, sun;
float band(float d,float halfwidth,float aa){
 return 1.-smoothstep(halfwidth-aa,halfwidth+aa,abs(d));
}
void main() {
 vec2 p=st*2.-1.;
 float r=length(p);
 if(r>1. || r<.58)discard;
 float aa=max(.002, fwidth(r)*.68);
 float theta=atan(p.x,p.y);
 float turn=fract(theta/6.283185307+.125);
 float v=max(0.,volatility);
 float mid=.724+.05*v;
 float size=.013+.065*v;
 float glow=exp(-abs(r-mid)*12.)*(.26+.34*v);
 float purple=volatility<0.?0.:clamp(glow+band(r-mid,size,aa)*.55+band(r-mid-size,.011,aa)*.74,0.,1.);
 vec3 violet=mix(vec3(.42,.12,1.),vec3(.89,.73,1.),band(r-mid-size,.019,aa));
 violet+=.18*pow(max(0.,cos(theta*3.-clock)),8.);
 float tick=abs(fract(turn*50.)-.5);
 float marker=(1.-smoothstep(.18,.32,tick))*band(r-.908,.044,aa);
 float lit=step((floor(turn*50.)+.5)/50.,turnover);
 float cyan=turnover<0.?0.:max(marker*(.38+.62*lit),band(r-.859,.009,aa)*(.32+.6*step(turn,turnover)));
 vec3 blue=mix(vec3(.08,.28,.48),vec3(.22,.96,1.),lit);
 vec3 c=mix(violet,blue,step(purple,cyan));
 c=mix(c,c*vec3(.98,.96,1.),sun);
 float alpha=max(purple,cyan);
 if(alpha<.01)discard;
 gl_FragColor=vec4(c,alpha);
}`
const bandShader = `
 varying vec2 st;
 void main(){
  float y=abs(st.y-.5);
  float glint=1.-smoothstep(.035,.095,y);
  float dash=step(.32,fract(36.*st.x));
  float alpha=glint*(.36+.64*dash)+.45*exp(-y*6.);
  gl_FragColor=vec4(mix(vec3(1.,.51,.1),vec3(1.,.94,.57),glint),min(1.,alpha));
 }`
function material(fragmentShader: string) {
  return new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
}

function makeCoin() {
  const d = document.createElement('canvas')
  d.width = d.height = 128
  const c = d.getContext('2d')!
  c.translate(64, 64)
  const g = c.createRadialGradient(0, 0, 23, 0, 0, 64)
  g.addColorStop(0, '#ffb72deb')
  g.addColorStop(1, '#ff9c2200')
  c.fillStyle = g
  c.fillRect(-64, -64, 128, 128)
  const gold = c.createLinearGradient(-25, -30, 25, 30)
  gold.addColorStop(0, '#fffbd4')
  gold.addColorStop(0.45, '#ffc449')
  gold.addColorStop(1, '#e98a16')
  c.fillStyle = gold
  c.strokeStyle = '#fff9c2'
  c.lineWidth = 4
  c.beginPath()
  c.arc(0, 0, 32, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 24, 0, 2 * Math.PI)
  c.lineWidth = 2
  c.strokeStyle = '#bf700d'
  c.stroke()
  c.fillStyle = '#a3500f'
  c.font = 'bold 40px Arial'
  c.textAlign = 'center'
  c.fillText('$', 0, 14)
  const map = new T.CanvasTexture(d)
  map.colorSpace = T.SRGBColorSpace
  return map
}

const smooth = (n: number) => {
  const t = Math.min(1, Math.max(0, n))
  return t * t * (3 - 2 * t)
}
// The effect owns no timers or transaction state. Even if a tab is hidden
// or the canvas remounts, the recorded event keeps its original start time.
function route() {
  const root = new T.Group()
  const n = 80
  const strip = new T.PlaneGeometry(1, 1, n, 1)
  const positions = strip.getAttribute('position')
  const mat = material(`
   varying vec2 st;
   uniform float t;
   void main(){
    float d=abs(st.y-.5);
    float head=smoothstep(.025,.72,t);
    float width=.032+.058*exp(-abs(st.x-head)*7.);
    float trail=(1.-smoothstep(width*.45,width,d))*.91 + .66*exp(-d*8.);
    float fade=(1.-smoothstep(head-.02,head+.025,st.x))*(1.-smoothstep(.79,.97,t));
    gl_FragColor=vec4(mix(vec3(1.,.57,.08),vec3(1.,1.,.85),exp(-d*14.)),min(1.,trail)*fade);
   }
 `)
  mat.uniforms.t = { value: 0 }
  mat.side = T.DoubleSide
  const ribbon = new T.Mesh(strip, mat)
  const coins = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: makeCoin(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    7,
  )
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: '#fff1a4', transparent: true, depthWrite: false }),
    52,
  )
  const landing = new T.InstancedMesh(
    new T.RingGeometry(0.945, 1, 56),
    new T.MeshBasicMaterial({
      color: '#ffdf82',
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
    3,
  )
  for (const [i, obj] of [ribbon, landing, sparks, coins].entries()) {
    if (obj.material instanceof T.MeshBasicMaterial) obj.material.fog = false
    obj.frustumCulled = false
    obj.renderOrder = 12 + i
    root.add(obj)
  }
  const pen = new T.Object3D(),
    p = new T.Vector3(),
    dir = new T.Vector3(),
    look = new T.Vector3()
  const draw = (start: Tower, end: Tower, t: number, camera: T.Camera) => {
    mat.uniforms.t.value = t
    camera.getWorldDirection(look)
    for (let i = 0; i <= n; i++) {
      const a = flightPoint(start, end, i / n)
      const b = flightPoint(start, end, (i + 1) / n)
      p.set(a.x, a.y, a.z)
      dir
        .set(b.x - a.x, b.y - a.y, b.z - a.z)
        .cross(look)
        .normalize()
        .multiplyScalar(0.34)
      positions.setXYZ(i, p.x + dir.x, p.y + dir.y, p.z + dir.z)
      positions.setXYZ(i + n + 1, p.x - dir.x, p.y - dir.y, p.z - dir.z)
    }
    positions.needsUpdate = true
    let count = 0
    pen.quaternion.copy(camera.quaternion)
    for (let i = 0; i < 7; i++) {
      const u = (t - 0.02 - i * 0.045) / 0.6
      if (u < 0 || u >= 1) continue
      const a = flightPoint(start, end, u)
      const s = (i === 0 ? 1.03 : 0.78) * Math.min(smooth(u * 12), smooth((1 - u) * 14))
      pen.scale.set(s * (0.65 + 0.35 * Math.cos(u * 24 + i)), s, 1)
      pen.position.set(a.x, a.y, a.z)
      pen.updateMatrix()
      coins.setMatrixAt(count++, pen.matrix)
    }
    coins.count = count
    coins.instanceMatrix.needsUpdate = true
    count = 0
    for (let i = 0; i < 52; i++) {
      const u = (t - 0.013 - ((i * 31) % 53) * 0.0059) / 0.64
      if (u < 0 || u > 1) continue
      const a = flightPoint(start, end, u)
      const r = (0.08 + (i % 6) * 0.047) * Math.sin(u * Math.PI)
      const theta = 14 * u + i * 2.4
      pen.position.set(
        a.x + r * Math.sin(theta),
        a.y + r * Math.cos(theta),
        a.z + r * Math.cos(theta * 2),
      )
      pen.scale.setScalar((0.026 + 0.013 * (i % 3)) * Math.sin(Math.PI * u))
      pen.updateMatrix()
      sparks.setMatrixAt(count++, pen.matrix)
    }
    sparks.count = count
    sparks.instanceMatrix.needsUpdate = true
    count = 0
    pen.rotation.set(-Math.PI / 2, 0, 0)
    for (let i = 0; i < 3; i++) {
      const u = (t - 0.54 - 0.1 * i) / 0.26
      if (u < 0 || u > 1) continue
      pen.position.set(end.x * pitch, end.height + 0.2 + u * 0.5, end.z * pitch)
      pen.scale.setScalar(0.48 + smooth(u) * 1.41)
      pen.updateMatrix()
      landing.setMatrixAt(count++, pen.matrix)
    }
    landing.material.opacity = 0.82 * (1 - smooth((t - 0.84) / 0.16))
    landing.count = count
    landing.instanceMatrix.needsUpdate = true
  }
  return { root, draw }
}
export function createFinancialFX() {
  const group = new T.Group()
  const base = material(haloShader)
  base.uniforms = {
    volatility: { value: -1 },
    turnover: { value: -1 },
    clock: { value: 0 },
    sun: { value: 0 },
  }
  const halo = new T.Mesh(new T.PlaneGeometry(4.4, 4.4), base)
  halo.rotation.x = -Math.PI / 2
  halo.renderOrder = 5
  const cylinder = new T.CylinderGeometry(1, 1, 0.44, 96, 1, true)
  const pos = cylinder.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const scale = 1 / Math.pow(x ** 6 + z ** 6, 1 / 6)
    pos.setXYZ(i, x * scale, pos.getY(i), z * scale)
  }
  const band = new T.Mesh(cylinder, material(bandShader))
  band.material.side = T.DoubleSide
  band.renderOrder = 6
  group.add(halo, band)
  let current: ReturnType<typeof route> | undefined
  const screen = new T.Vector3()
  function update(
    row: Tower | undefined,
    overlay: MetricOverlay | undefined,
    time: number,
    day: boolean,
    tag: HTMLElement | null,
    camera: T.Camera,
    w: number,
    h: number,
    area?: PortraitFrame,
  ) {
    const active = row && overlay?.id === row.id ? overlay : undefined
    const u = base.uniforms
    u.volatility.value = active?.volatility ?? -1
    u.turnover.value = active?.turnover ?? -1
    u.clock.value = time
    u.sun.value = Number(day)
    halo.visible = !!active && (active.volatility !== undefined || active.turnover !== undefined)
    band.visible = !!active && active.vwapHeight !== undefined
    if (tag && !band.visible) tag.style.visibility = 'hidden'
    if (!row || !active) return
    const x = row.x * pitch,
      z = row.z * pitch
    halo.position.set(x, 0.135, z)
    if (active.vwapHeight !== undefined) {
      const radius = Math.max(1.4, row.width * 0.5 + 0.28)
      band.position.set(x, active.vwapHeight, z)
      band.scale.set(radius, 1, radius)
      if (tag) {
        screen.set(x, active.vwapHeight, z).project(camera)
        const center = ((screen.x + 1) * w) / 2
        positionFlag(
          tag,
          center,
          ((1 - screen.y) * h) / 2,
          radius * (camera as T.OrthographicCamera).zoom,
          w,
          h,
          area,
        )
      }
    }
  }
  function payment(
    flight: DividendFlight | undefined,
    byId: ReadonlyMap<string, Tower>,
    camera: T.Camera,
  ) {
    if (current) current.root.visible = false
    if (!flight) return
    const t = progressAt(flight, performance.now())
    const a = byId.get(flight.fromId),
      b = byId.get(flight.toId)
    if (t === undefined || !a || !b || b.kind !== 'cash' || a.kind === 'cash') return
    if (!current) {
      current = route()
      group.add(current.root)
    }
    current.root.visible = true
    current.draw(a, b, t, camera)
    return t
  }
  return { group, update, payment }
}
