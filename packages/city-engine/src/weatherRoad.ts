import * as T from 'three'
import type { Weather } from './weather'
import { pitch } from './layout'
import { lampOffset, roadY } from './streetLife'

// The repeating street grid lets us reflect a small analytical array of
// shop windows and street lamps in a rough road surface without drawing
// a second city or requiring a depth texture.
const wetPavement = `
  vec2 place=vStreet.xz;
  vec2 grit=texture2D(windMap,place*.22).rg;
  float puddle=smoothstep(.31,.71,texture2D(windMap,place*.032).r+.12*grit.r);
  float wet=.24+puddle*.76;
  vec3 sight=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  float grazing=pow(1.-clamp(sight.y,0.,1.),3.);
  // Disturb a shallow reflection by two wave fronts travelling at slightly
  // different speeds. All times are tied to the city's pause control.
  vec2 ray= -sight.xz/max(.052,sight.y);
  vec2 ripple=(texture2D(windMap,place*.13+windTime*vec2(.021,.05)).rg-.5);
  vec2 reflection=place+ray*(.45+.017*ripple.x)+ripple*.058;
  vec2 nearby=mod(reflection+parcel*.5,parcel)-parcel*.5;
  vec2 delta=nearby-sign(nearby.x)*vec2(${lampOffset},1.79);
  float lamp=1./(1.+dot(delta,delta)*82.);
  // Tinted, interrupted reflections rather than a literal mirror.
  vec2 lights=texture2D(windMap,(reflection+ray*.2)*.033).rg;
  float sheen=(.18+.67*grazing)*wet*(.65+grit.r*.55);
  vec3 window=mix(vec3(.011,.085,.27),vec3(.22,.093,.032),lights.y)*lights.r;
  vec3 reflected=mix(window,vec3(.32,.46,.61),daylight);
  #ifdef LOT_PROFILES
    // Sample the lot behind the specular line. Rain on roads reflects warm
    // showroom lighting more strongly beside an active or upgraded tower.
    vec2 districtGrid=floor((reflection+ray*.69)/parcel+.5);
    vec4 plot=parcelAt(districtGrid);
    float frontage=plot.b*(.26+.74*plot.a)*smoothstep(.1,.46,plot.r);
    vec2 axis=ray/max(.001,length(ray));
    float lateral=dot(delta,vec2(axis.y,-axis.x));
    float depth=dot(delta,axis);
    lamp+=.48/(1.+lateral*lateral*151.+depth*depth*9.);
    float road=smoothstep(.94,.999,clamp(vStreet.y/${roadY},0.,1.));
    reflected+=vec3(.23,.139,.058)*frontage*(1.-daylight)*(.53+.47*grit.g);
    sheen=clamp((.22+.67*grazing)*(.24+.76*wet)*(.67+.51*grit.g),.0,.72);
    sheen*=.33+.67*road;
  #endif
  reflected+=lamp*vec3(1.,.65,.25)*(2.2-1.99*daylight);
  vec3 street=mix(gl_FragColor.rgb*(.84-.15*wet),reflected,sheen*.7);
  gl_FragColor.rgb=street;
`

const snowBank = `
  vec2 place=vStreet.xz;
  vec2 lot=abs(mod(place+parcel*.5,parcel)-parcel*.5);
  float edge=max(lot.x,lot.y);
  vec2 paths=min(abs(lot-1.91),abs(lot-2.14));
  float tracks=min(paths.x,paths.y);
  vec2 grain=texture2D(windMap,place*.13).rg;
  float drifts=grain.r*.21+texture2D(windMap,place*.039).g*.26;
  // Snow collects on the raised kerb and between wheel paths.
  float cover=1.-smoothstep(1.84,2.19,edge+drifts*.64);
  cover+=.45*smoothstep(.047,.107,tracks+.018*grain.g)+.34*drifts;
  float slope=clamp(vStreet.y/${roadY},0.,1.);
  float curb=1.-.87*slope*(1.-slope);
  vec3 ice=mix(vec3(.24,.36,.54),vec3(.88,.95,1.),daylight);
  ice*=curb*(.87+.18*grain.g);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,ice,min(.85,cover*.71));
`

export function bindWeatherRoad(
  roads: T.Group,
  mode: Weather,
  day: boolean,
  tile: T.Texture,
  time: { value: number },
) {
  if (mode !== 'rain' && mode !== 'snow') return
  const asphalt = roads.getObjectByName('asphalt')
  if (!(asphalt instanceof T.Mesh) || !(asphalt.material instanceof T.MeshBasicMaterial)) return
  // One temporary material shares the original map. Reusing a compiled
  // material across storms would leave the old weather clock bound.
  const original = asphalt.material
  const m = original.clone()
  asphalt.material = m
  const setup = original.onBeforeCompile,
    base = original.customProgramCacheKey()
  m.customProgramCacheKey = () => base + ':surface:' + mode
  m.onBeforeCompile = function (program, renderer) {
    setup.call(this, program, renderer)
    program.uniforms.windMap = { value: tile }
    program.uniforms.windTime = time
    program.uniforms.daylight = { value: day ? 1 : 0 }
    program.uniforms.parcel = { value: pitch }
    program.vertexShader =
      'varying vec3 vStreet;\n' +
      program.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      #ifdef USE_INSTANCING
        vStreet=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        vStreet=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
    `,
      )
    program.fragmentShader =
      `#define OVERCAST
      varying vec3 vStreet;
      uniform sampler2D windMap;
      uniform float daylight,windTime,parcel;
    ` +
      program.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        (mode === 'rain' ? wetPavement : snowBank) + '\n#include <tonemapping_fragment>',
      )
  }
  return () => {
    if (asphalt.material === m) asphalt.material = original
    m.dispose()
  }
}
