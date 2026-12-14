import * as T from 'three'
import { roadY, stream } from './streetLife'

/** A repeating world-space volume. Drops are generated once, and their
 * positions are derived in the vertex shader from a shared simulation clock.
 * The camera only changes the wrap boundary, never the field's origin. */
export function precipitation(
  kind: 'rain' | 'snow',
  day: boolean,
  high: boolean,
  time: { value: number },
) {
  const rain = kind === 'rain'
  const n = (rain ? 3900 : 3100) * (high ? 1 : 0.5)
  const source = stream('precipitation')
  const seeds = new Float32Array(n * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = source()
  const g = new T.InstancedBufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  )
  g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  g.setIndex([0, 1, 2, 2, 1, 3])
  g.instanceCount = n
  const m = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    uniforms: { seconds: time, bright: { value: day ? 1 : 0.87 } },
    defines: rain ? { RAIN: 1 } : {},
    vertexShader: `
      attribute vec4 seed;
      varying vec2 coords;
      varying float amount;
      uniform float seconds,bright;
      void main(){
        float radius=32.;
        float height=22.;
        vec2 eyeBack=vec2(viewMatrix[0].z,viewMatrix[2].z);
        // Intersect the aerial view ray with the middle of the rain cloud
        // (not the ground target), keeping the near street in the shower.
        float reach=clamp((cameraPosition.y-height*.5)/max(.22,viewMatrix[1].z),26.,61.);
        vec2 anchor=cameraPosition.xz-reach*eyeBack;
        vec3 p=seed.xyz*vec3(radius*2.,height,radius*2.);
        float factor=.65+.6*seed.w;
        #ifdef RAIN
          vec3 flow=vec3(.21,-1.,.09)*9.*factor;
          p+=flow*seconds;
        #else
          vec3 flow=vec3(.29,-1.,.08)*1.48*factor;
          p+=flow*seconds;
          float phase=seconds*factor+seed.x*101.;
          p.xz+=vec2(sin(phase),cos(phase*.93))*.52;
        #endif
        p.xz=anchor+mod(p.xz-anchor+radius,radius*2.)-radius;
        p.y=mod(p.y,height)+(${roadY});
        vec4 mv=viewMatrix*vec4(p,1.);
        float dist=length(p.xz-anchor)/radius;
        float coverage=1.-smoothstep(.78,1.,dist);
        coverage*=1.-smoothstep(.86,1.,p.y/height);
        coords=position.xy;
        #ifdef RAIN
          vec3 velocity=mat3(viewMatrix)*flow;
          vec2 motion=velocity.xy;
          vec2 stretch=motion/max(.001,length(motion));
          vec2 width=vec2(stretch.y,-stretch.x);
          float w=.024;
          float l=.21;
          mv.xy+=factor*(width*position.x*w+stretch*position.y*l);
          amount=coverage*bright*(.35+.42*seed.x);
        #else
          float size=.067;
          mv.xy+=factor*size*position.xy;
          amount=coverage*(.48+.52*seed.z);
        #endif
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 coords;
      varying float amount;
      void main(){
        #ifdef RAIN
          float fade=(1.-abs(coords.x))*(1.-coords.y*coords.y);
          gl_FragColor=vec4(.63,.84,1.,amount*fade);
        #else
          float fade=1.-smoothstep(.19,1.,dot(coords,coords));
          gl_FragColor=vec4(.87,.94,1.,amount*fade);
        #endif
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(g, m)
  mesh.name = kind
  mesh.frustumCulled = false
  mesh.renderOrder = 300
  return mesh
}
