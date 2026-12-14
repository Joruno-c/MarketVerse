import * as T from 'three'
import { hasAwning } from './architecture'
import { pitch, type Grid } from './layout'
import { sceneryLot } from './scenery'
import { SolarProfiles, encodeShadow, sunRange, sunX, sunZ } from './sunlight'
import type { District } from './streetLife'
import { roadY } from './streetLife'
import type { TowerMotion } from './towerMotion'

// One texel per parcel. The shadow profile and entrance lamps never
// appear at the same time, so the same four bytes serve both purposes.
export function lightField(radius: number, parks: Grid[], theme: District, day = false) {
  const profiles = day ? new SolarProfiles() : undefined
  const size = 2 * radius + 1
  const offset = (x: number, z: number) => 4 * ((z + radius) * size + x + radius)
  const empty = new Uint8Array(4 * size * size)
  for (let x = -radius; x <= radius; x++)
    for (let z = -radius; z <= radius; z++) {
      if (theme === 'HK' && x === 1) continue
      const { width, height, family, turn } = sceneryLot(x, z, theme === 'empire')
      const i = offset(x, z)
      if (day) {
        const a = width * 0.5 * family.width
        const b = width * 0.5 * family.depth
        const base = Math.max(a, b)
        const w = a * family.topX,
          d = b * family.topZ
        encodeShadow(empty, i, {
          base,
          rise: height,
          east: Math.max(base, (turn % 2 ? d : w) + height * sunX),
          north: Math.max(base, (turn % 2 ? w : d) + height * sunZ),
        })
        continue
      }
      empty[i] = Math.round((width * Math.max(family.width, family.depth) * 255) / 4)
      empty[i + 1] = Math.round((height * 255) / 8)
    }
  for (const park of parks) {
    const i = offset(park.x, park.z)
    empty.fill(0, i, i + 4)
  }
  const pixels = empty.slice()
  const map = new T.DataTexture(pixels, size, size, T.RGBAFormat)
  map.needsUpdate = true
  let version = -1,
    busy = -1
  let source: TowerMotion | undefined
  const refresh = (frame: TowerMotion) => {
    if (source === frame && version === frame.version && (day || busy === frame.busyVersion)) return
    version = frame.version
    busy = frame.busyVersion
    source = frame
    pixels.set(empty)
    for (const t of frame.rows) {
      const i = offset(t.x, t.z)
      if (profiles) {
        encodeShadow(pixels, i, profiles.read(t))
        continue
      }
      pixels[i] = Math.round(Math.min(1, t.width / 4) * 255)
      pixels[i + 1] = Math.round(255 * Math.min(1, t.height / 8))
      // Blue stores the fraction of the two frontages with a canopy.
      // A single-sided entrance also contributes less wet-road light.
      pixels[i + 2] = hasAwning(t, 1) ? 255 : 128
      pixels[i + 3] = Math.round((t.busy ?? 0.39) * 255)
    }
    map.needsUpdate = true
  }
  return { map, refresh }
}

// Direction matches the key light on the towers. Trace four nearby
// footprints analytically. A soft cutoff conceals the finite search
// radius at the end of long shadows, avoiding a second rendering pass.
const falloff = `
  #define LOT_PROFILES
  varying vec3 lotPosition;
  uniform sampler2D profiles;
  uniform vec3 doorLight;
  uniform float fieldSize;
  const float tileWidth=${pitch};
  vec4 parcelAt(vec2 grid){
    return texture2D(profiles,.5+grid/fieldSize);
  }
  #ifdef SOLAR_LIGHT
  float shadow(vec2 local, vec4 data){
    // Four axial bounds and two oblique side planes, matching the hexagon
    // on the software road layer. The crop accounts for byte rounding.
    vec4 box=data*vec4(${sunRange.map((n) => n.toFixed(1)).join(',')});
    float a=box.r;
    vec2 centre=box.g*vec2(${sunX},${sunZ});
    vec2 hi=clamp(box.ba,vec2(a),vec2(a)+centre);
    vec2 neck=hi-2.*max(vec2(0.),hi-centre);
    vec2 o=local*vec2(1.,-1.);
    vec2 axial=min(o+a,hi-o);
    vec2 edge=(o.yx+a)*(hi-a)-(o-a)*(neck.yx+a);
    float side=min(edge.x,edge.y)/max(.025,box.g*.478);
    float clearance=min(min(axial.x,axial.y),side);
    float blur=.052+.07*max(0.,dot(o,vec2(.5,.866))-a);
    return smoothstep(-blur,blur,clearance)*smoothstep(.0,.78,box.g);
  }
  #endif
  vec3 lightGround(vec3 surface){
    vec2 grid=floor(lotPosition.xz/tileWidth+.5);
    vec2 local=lotPosition.xz-grid*tileWidth;
    vec2 span=abs(local);
    float crossway=max(span.x,span.y), along=min(span.x,span.y);
    vec4 home=parcelAt(grid);
    float floorDistance=crossway-home.r*2.;
    float curb=clamp(lotPosition.y/${roadY},0.,1.);
    if(curb>.001 && curb<.998){
      // Vertical stone curb. Staggered granite joints and a bevel
      // catch the sky instead of stretching one dark edge texel.
      float grout=smoothstep(.448,.495,abs(fract(along*3.15)-.5));
      float bevel=1.-smoothstep(.02,.15,curb);
      vec3 kerb=vec3(.069,.088,.122)*(.61+.56*bevel-.38*curb-.18*grout);
      #ifdef SOLAR_LIGHT
        kerb*=3.7;
      #endif
      return kerb;
    }
    float occlusion=(1.-smoothstep(.0,.34,floorDistance))*step(.01,home.r);
    surface*=1.-occlusion*.57;
    #ifdef SOLAR_LIGHT
      vec2 west=vec2(-1.,0.), north=vec2(0.,1.);
      float cover=shadow(local,home);
      cover=max(cover,shadow(local-west*tileWidth,parcelAt(grid+west)));
      cover=max(cover,shadow(local-north*tileWidth,parcelAt(grid+north)));
      cover=max(cover,shadow(local-(west+north)*tileWidth,parcelAt(grid+west+north)));
      #ifdef OVERCAST
        surface*=mix(vec3(.93,.98,1.06),vec3(.66,.71,.79),cover);
      #else
        surface*=mix(vec3(1.16,1.09,1.0),vec3(.32,.43,.6),cover);
      #endif
    #else
      // Warm pools below recessed doors and trampling paths. The soft
      // border stops inside the pavement, leaving the roadway clear.
      float outward=mix(step(span.x,local.y),step(0.,local.x+local.y),step(.75,home.b));
      float reach=max(0.,crossway-min(home.r*1.972,1.325));
      float radius=1.-smoothstep(1.36,1.75,crossway);
      float lamp=step(.25,home.b)*(.45+.55*home.a)*radius;
      float spot=1.-smoothstep(.09,.46+reach*.43,along);
      // The two panes project a pair of widening highlights, separated
      // by the soft shadow of the central mullion. Back streets are dim.
      float pane=1.-smoothstep(.08,.15,abs(along-.11-.17*reach));
      float spill=outward*pane*smoothstep(.0,.039,along)*(1.-smoothstep(.04,.65,reach));
      float glint=1.-smoothstep(.04,.2,abs(along-.67));
      float canopy=1.-smoothstep(.03,.38,abs(along-.93));
      surface+=doorLight*lamp*(spot*(.21+.49*outward)+.48*canopy);
      surface+=vec3(.52,.29,.108)*spill*lamp;
      surface+=vec3(.027,.047,.071)*glint*lamp;
    #endif
    return surface;
  }
`

export function lightStreets(
  material: T.MeshBasicMaterial,
  radius: number,
  parks: Grid[],
  theme: District,
  day: boolean,
) {
  const { map, refresh } = lightField(radius, parks, theme, day)
  const palette: Record<District, number> = {
    US: 0x805331,
    CN: 0x943b23,
    HK: 0x426b86,
    CRYPTO: 0x6244ba,
    empire: 0x88663b,
  }
  material.addEventListener('dispose', () => map.dispose())
  material.customProgramCacheKey = () => (day ? 'parcel-shadow' : 'parcel-light')
  material.onBeforeCompile = (program) => {
    program.uniforms.profiles = { value: map }
    program.uniforms.doorLight = { value: new T.Color(palette[theme] ?? 0x805331) }
    program.uniforms.fieldSize = { value: map.image.width }
    program.vertexShader =
      'varying vec3 lotPosition;\n' +
      program.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nlotPosition=(instanceMatrix*vec4(transformed,1.)).xyz;',
      )
    program.fragmentShader =
      (day ? '#define SOLAR_LIGHT\n' : '') +
      falloff +
      program.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.rgb=lightGround(gl_FragColor.rgb);',
      )
  }
  return refresh
}
