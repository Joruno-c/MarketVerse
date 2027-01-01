import * as T from 'three'
import { editorSlot, facadeAtlas, serverSlot } from './facadeAtlas'
import { interiorAtlas } from './interiorAtlas'
import { curveFlag, surfaces } from './architecture'
import { glazing } from './companyShapes'
import { panelStride, panelStyles } from './panels'
import { lotLayer, faceMask } from './lotLayer'

// One source for the CPU surface IDs and their GLSL equivalents.
const finishes = Object.entries(surfaces)
  .map(([name, code]) => `const int ${name.toUpperCase()}=${code};`)
  .join('\n')

// The portfolio timeline adjusts only the instance matrix. Profiles and wall
// details follow these dimensions, including during the growth transition.
export function facadeMaterial(day: boolean, high = true, detailMap = false) {
  const material = new T.ShaderMaterial({
    fog: true,
    defines: { ...(high ? { INTERIOR: 1 } : {}), ...(detailMap ? { ADDRESS: 1 } : {}) },
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      front: { value: facadeAtlas(day) },
      office: { value: high ? interiorAtlas() : null },
      lightMode: { value: day ? 1 : 0 },
      weather: { value: 0 },
      opacity: { value: 1 },
      addressPage: { value: null as T.Texture | null },
      hasAddress: { value: false },
    },
    vertexShader: `
    #include <fog_pars_vertex>
    attribute vec4 detail;
    attribute vec4 section;
    attribute vec2 polish;
    #ifdef ADDRESS
      attribute float volume;
      flat varying float wallIndex;
    #endif
    flat varying vec2 finishLevel;
    flat varying vec4 info;
    varying vec3 n, size, tint, eye;
    varying vec3 uvw;
    varying float elevation, alongX, cap;
    void main(){
      info=detail;
      #ifdef ADDRESS
        wallIndex=volume;
      #endif
      finishLevel=polish;
      tint=instanceColor;
      size=vec3(length(instanceMatrix[0].xyz),instanceMatrix[1].y,length(instanceMatrix[2].xyz));
      vec2 shape=mix(section.xy,section.zw,position.y+.5);
      vec3 corner=position;
      corner.xz*=shape;
      vec3 normalLocal=normal;
      normalLocal.xz/=shape;
      normalLocal.y-=dot(normalLocal.xz,position.xz*(section.zw-section.xy));
      // The blade's upper edge can be displaced in XZ. Solve the vertical
      // component of the inverse transpose after accounting for taper.
      vec2 faceXZ=instanceMatrix[0].xz*(normalLocal.x/(size.x*size.x))
                + instanceMatrix[2].xz*(normalLocal.z/(size.z*size.z));
      n=normalize(vec3(faceXZ.x,(normalLocal.y-dot(faceXZ,instanceMatrix[1].xz))/size.y,faceXZ.y));
      alongX=abs(normal.z);
      cap=normal.y;
      // Weight wall UVs by panel width to keep windows aligned across a taper.
      float width=cap==0.?mix(shape.y,shape.x,alongX):1.;
      uvw=vec3((uv.x-.5)*width,uv.y,width);
      vec4 pos=instanceMatrix*vec4(corner,1.);
      eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      elevation=pos.y;
      pos=modelViewMatrix*pos;
      #ifdef USE_FOG
      vFogDepth=-pos.z;
      #endif
      gl_Position=projectionMatrix*pos;
    }`,
    fragmentShader: `
    ${finishes}
    #include <fog_pars_fragment>
    uniform sampler2D front;
    #ifdef ADDRESS
      uniform sampler2D addressPage;
      uniform bool hasAddress;
      flat varying float wallIndex;
    #endif
    #ifdef INTERIOR
      uniform sampler2D office;
    #endif
    uniform float lightMode, weather, opacity;
    flat varying vec4 info;
    flat varying vec2 finishLevel;
    varying vec3 n, size, tint, eye;
    varying vec3 uvw;
    vec2 v;
    varying float elevation, alongX, cap;
    float rnd(vec2 p) {
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float stripe(float d, float hw) {
      float a=max(.001,fwidth(d)*.55);
      return 1.-smoothstep(hw-a,hw+a,abs(d));
    }
    // Synthetic skyline reflected across several panes. Project the
    // reflected eye ray into a pair of interrupted rooflines. The tiny
    // variation in each pane models slightly different glass normals.
    vec3 skyline(vec3 eyeDir, vec3 normal, float horizontal, float bevel) {
      float angle=clamp(dot(normal,eyeDir),0.,1.);
      vec3 ray=reflect(-eyeDir,normal);
      float u=horizontal+dot(ray.xz,vec2(3.7,2.9))+.023*bevel;
      float h=elevation+ray.y*3.3+.036*bevel;
      #ifndef INTERIOR
        float ridge=.79+3.84*rnd(vec2(floor(u*.89),info.y));
        float sky=smoothstep(ridge-.16,ridge+.16,h);
        float rim=(1.-angle)*(1.-angle);
        vec3 blue=mix(vec3(.06,.18,.36),vec3(.27,.49,.79),lightMode);
        return blue*(.042+(.166+.196*lightMode)*sky+.126*rim);
      #else
      vec2 cell=floor(vec2(u*.89,u*1.67));
      float ridge=.79+3.84*rnd(vec2(cell.x,info.y));
      float low=.42+2.41*rnd(vec2(cell.y,info.y+1.36));
      float sky=smoothstep(ridge-.07,ridge+.09,h);
      float skyline=smoothstep(low-.04,low+.15,h);
      float horizon=1.-smoothstep(0.,6.5,abs(h-ridge));
      vec3 blue=mix(vec3(.10,.24,.47),vec3(.20,.49,.85),lightMode);
      vec3 haze=mix(vec3(.48,.61,.89),vec3(.81,.92,1.),lightMode);
      vec3 environment=mix(blue,haze,horizon*.73);
      environment*=mix(.19,1.,sky)*(.46+.54*skyline);
      float fresnel=pow(1.-angle,3.);
      environment+=haze*(.19+.17*bevel)*fresnel;
        vec2 q=vec2(u*9.,h*5.1);
        vec2 pane=abs(fract(q)-.5);
        float glint=(1.-sky)*(1.-smoothstep(.22,.39,max(pane.x,pane.y)));
        float lamp=step(.66,rnd(floor(q)));
        environment+=vec3(.48,.66,1.)*glint*lamp*(1.-lightMode)*.6;
        float highlight=1.-smoothstep(.0,.44,abs(fract(u*.57)*2.-1.));
        environment+=vec3(.2,.28,.42)*sky*highlight*highlight;
      float sun=max(.0,dot(ray,normalize(vec3(.18,.55,-1.))));
      float beam=pow(sun,48.);
      float weatherGain=weather==.0 ? 1. : .16;
      environment+=vec3(.97,.73,.45)*(beam*.48+beam*beam*1.22)*sky*lightMode*weatherGain;
      return environment*(.146+.164*lightMode+.22*fresnel);
      #endif
    }
    // Apertures belong to the long return or to the front, per plan.
    // Keep floor lines fixed while taller quotes reveal additional rows.
    vec3 panelWall(int style, vec3 slate, float face){
      float width=mix(size.z,size.x,alongX);
      bool fin=style==${panelStyles.Fin};
      bool pier=style==${panelStyles.Pier};
      bool band=style==${panelStyles.Band};
      float bays=max(1.,floor(width*(fin?5.4:pier?3.5:3.9)+.5));
      vec2 p=vec2(v.x*bays,(elevation-.5)*4.7);
      vec2 g=fract(p);
      vec2 pixel=fwidth(p);
      float distant=smoothstep(.30,.96,max(pixel.x,pixel.y));
      float y=fin?.08:pier?.055:band?.21:.142;
      float x=fin?.13:pier?.21:band?.016:.133;
      vec2 gap=vec2(x,y);
      vec2 reveal=smoothstep(gap,gap+vec2(.048,.057),min(g,1.-g));
      float edge=min(min(v.x,1.-v.x)*width,min(v.y,1.-v.y)*size.y);
      float pane=mix(reveal.x*reveal.y,fin?.52:pier?.47:band?.51:.43,distant)
        *smoothstep(.018,.048,edge);
      float lateral=rnd(vec2(floor(p.x),info.y));
      float wing=rnd(vec2(info.y,floor(p.y)));
      float seed=rnd(floor(p)+vec2(info.y,alongX));
      vec3 frame=tint*(.42+.29*face+.24*lightMode);
      float corner=1.-smoothstep(.017,.042,edge);
      float sill=(1.-smoothstep(.02,.058,abs(g.y-y)))*(pier?.045:.19);
      frame+=slate*(.074*corner+sill*(1.-distant));
      vec3 glass=mix(vec3(.048,.117,.208),vec3(.167,.335,.467),lightMode);
      glass+=slate*(.149*v.y+.067*lateral+.13*seed-.047);
      if(fin){
        // Shaded metal louvers on industrial walls never become office windows.
        float blade=1.-smoothstep(.04,.18,abs(g.x-.29));
        glass=mix(tint,slate,.34)*(.21+.15*wing+.17*lightMode+
          (1.-distant)*(.32*blade+.094*g.x));
      }else{
        float shadow=1.-smoothstep(.0,.116,min(g.x-x,1.-y-g.y));
        glass*=1.-.43*shadow*(1.-distant);
        float on=smoothstep(.84,.94,seed*.76+wing*.24+.055*info.w);
        vec3 warm=mix(vec3(.63,.84,1.),vec3(1.,.71,.32),step(.36,lateral));
        glass+=warm*on*(.67-.52*lightMode)*(.93-.55*distant);
      }
      return mix(frame,glass,pane)*(.72+.27*face+.056*v.y);
    }

    vec3 special(int finish, bool curved, vec3 normal, vec3 slate, float face){
      if(finish==ENAMEL) return tint*(.38+.67*face+.12*lightMode);
      if(finish==CLOCK){
        // Fixed decorative hands, never a live market timestamp. Calculate
        // the dial in physical wall units so cap height cannot stretch it.
        vec3 frame=tint*(.48+.53*face+.15*lightMode);
        if(cap>.8) return frame;
        float width=abs(normal.x)>.7?size.z:size.x;
        float radius=max(.0001,.414*min(width,size.y));
        vec2 point=(v-.5)*vec2(width,size.y)/radius;
        float r=length(point);
        if(r>1.12)return frame;
        vec3 bronze=vec3(.87,.65,.38)*face;
        if(r>1.)return bronze;
        vec3 ink=vec3(.064,.103,.125);
        if(r>.89 || r<.085) return ink;
        vec2 hour=vec2(-.477,.334),minute=vec2(.624,.361);
        vec2 a=point-hour*clamp(dot(point,hour)/dot(hour,hour),0.,1.);
        vec2 b=point-minute*clamp(dot(point,minute)/dot(minute,minute),0.,1.);
        if(length(a)<.061||length(b)<.044)return ink;
        if(r>.724 && abs(sin(6.*atan(point.y,point.x)))<.31) return ink;
        return mix(vec3(1.,.787,.452),vec3(.945,.91,.8)*face,lightMode);
      }
      if(finish==COURTYARD){
        // Timber lattice, warm paper panes and a shaded stone base. Keep
        // the three arches and red posts legible at skyline distance.
        if(cap>.8) return slate*.44;
        vec3 clay=vec3(.62,.116,.069)*(.6+.44*lightMode);
        float bay=fract(v.x*3.);
        vec2 pane=vec2((bay-.174)/.652,(v.y-.238)/.506);
        vec3 surface=tint*face*(.46+.52*lightMode+.12*v.y);
        if(v.y<.091 || v.y>.933) return slate*(.31+.11*lightMode);
        if(v.y>.823 || v.y<.125 || abs(bay-.5)>.461) return clay*face;
        if(max(abs(pane.x-.5),abs(pane.y-.5))<.5){
          vec3 frame=vec3(.116,.139,.18)*face;
          vec2 edge=abs(pane-.5);
          if(max(edge.x,edge.y)>.434)return frame;
          vec2 bars=abs(fract(pane*vec2(4.,5.))-.5);
          float lattice=smoothstep(.34,.42,max(bars.x,bars.y));
          vec3 lamp=mix(vec3(1.,.704,.321),vec3(.22,.334,.42),lightMode);
          return mix(lamp*(.7+.3*v.y),frame,lattice);
        }
        return surface;
      }
      if(finish==RACK || finish==COOLER){
        bool fan=finish==COOLER;
        if(fan && cap<.8)return tint*face*.73;
        if(!fan && (cap>.8 || alongX<.5))return tint*(.94-.17*lightMode);
        vec2 panel=vec2(v.x,1.-v.y)*vec2(56.,fan?56.:120.)+vec2(fan?68.:4.,4.);
        vec2 uv=(vec2(${serverSlot % 8}.,${Math.floor(serverSlot / 8)}.)+panel/128.)*.125;
        return texture2D(front,vec2(uv.x,1.-uv.y)).rgb*(.85+.21*face);
      }
      if(finish==EDITOR){
        if(cap>.8 || alongX>.5)return tint*(1.08-.2*lightMode);
        vec2 panel=vec2(v.x,1.-v.y)*.94+.03;
        vec2 uv=(vec2(${editorSlot % 8}.,${Math.floor(editorSlot / 8)}.)+panel)*.125;
        return texture2D(front,vec2(uv.x,1.-uv.y)).rgb*(.91+.13*face);
      }
      if(finish==TRUSS){
        if(cap>.8)return tint*(.82+.16*lightMode);
        // Keep the bracing inside each instance. Fade subpixel diagonals
        // at shallow angles and when viewing the crane at a distance.
        float span=mix(size.z,size.x,alongX);
        bool boom=span>size.y;
        vec2 p=boom?v.yx:v;
        float count=clamp(floor(max(span,size.y)/max(.01,min(span,size.y))+.5),1.,16.);
        vec2 q=p*vec2(1.,count);
        vec2 footprint=fwidth(q);
        float aa=clamp(max(footprint.x,footprint.y),.01,.28);
        float bars=min(min(p.x,1.-p.x),abs(fract(q.y+.5)-.5));
        float brace=abs(p.x-abs(fract(q.y*.5)*2.-1.));
        float beam=1.-smoothstep(.105-aa,.105+aa,min(bars,brace));
        return mix(tint*face*(.31+.76*beam),tint*face*.82,smoothstep(.13,.42,max(footprint.x,footprint.y)));
      }
      // Stone nosings, display cases and entrance canopies are all below
      // the first occupied floor. Don't tile rooftop machinery over them.
      if(cap>.8 && elevation<.45)return tint*(.84+.19*lightMode);
      if(cap>.8 && (size.x>.24 || curved)){
        int index=-finish-1+(curved?16:0);
        vec2 tile=vec2(float(index%8),float(index/8));
        vec2 coord=(tile+(v*.94+.03))*.125;
        coord.y=1.-coord.y;
        vec3 deck=texture2D(front,coord).rgb;
        vec2 q=abs(v-.5);
        float rim=smoothstep(.43,.47,curved?length(q):max(q.x,q.y));
        return finish==EDGE?mix(deck,tint*1.19,rim):deck+tint*.079;
      }
      if(finish==LOBBY){
        float row=3.-info.y;
        vec3 shop=texture2D(front,vec2(.003+v.x*.994,(row+.025+v.y*.95)*.125)).rgb;
        vec3 dir=normalize(eye);
        float reflection=1.-clamp(dot(normal,dir),0.,1.);
        float canopy=step(.92,v.y)*smoothstep(.18,.5,finishLevel.x);
        vec3 brass=vec3(.84,.64,.37);
        vec3 sky=skyline(dir,normal,(v.x-.5)*size.x,0.);
        float lamp=1.-smoothstep(.006,.11,abs(fract(v.x*12.)-.5)*(.04+v.y));
        float cove=smoothstep(.43,.93,v.y);
        vec3 wash=vec3(.35,.24,.14)*lamp*cove*(1.-lightMode*.84);
        return shop*(.64+.34*face+info.w*.09)+tint*.033+sky+wash+
          slate*reflection*reflection*.085+brass*canopy*.35;
      }
      if(finish==TANK || finish==BASIN || finish==CHIMNEY) {
        vec3 view=normalize(eye);
        vec3 halfVector=normalize(view+vec3(-.61,.05,.75));
        float shine=pow(max(0.,dot(normal,halfVector)),26.);
        float weld=stripe(fract(v.y*5.+.5)-.5,.022);
        float rail=stripe(fract(v.y*5.+.534)-.5,.007);
        float rib=stripe(fract(v.x*24.)-.5,.035);
        vec3 col=tint*(.14+.48*face+.35*shine+.105*lightMode-weld*.18-rib*.17+rail*.27);
        col+=vec3(.21,.36,.48)*smoothstep(.56,.95,v.y)*face;
        // Straight maintenance ladder, hoop guards and the safety lip.
        if(finish==TANK && size.y>.46){
          float u=fract(v.x*4.+.17)-.5;
          float bar=stripe(abs(u)-.059,.012);
          float rung=stripe(fract(elevation*13.)-.5,.12)*step(abs(u),.064);
          float hoop=step(abs(u),.094)*stripe(fract(elevation*3.)-.5,.054);
          col*=1.-.18*stripe(u,.079);
          col=mix(col,vec3(.93,.63,.21)*face,max(bar,max(rung,hoop))*.83);
          col=mix(col,vec3(.96,.68,.24),stripe(v.y-.97,.007));
        }
        if(finish==CHIMNEY && v.y>.43)col=mix(col,vec3(.81,.27,.177)*face,step(.52,fract(v.y*5.)));
        return col;
      }
      if(finish==SCREEN || finish==ATRIUM){
        vec2 cell=fract(v*(finish==SCREEN?vec2(22.,12.):vec2(7.,2.)));
        float grid=step(.855,max(cell.x,cell.y));
        if(finish==SCREEN)return tint*(.57+.37*v.y-grid*.19)+vec3(.19,.146,.2)*step(abs(v.y-.22-v.x*.48),.11);
        return mix(slate*.45+tint*.28,vec3(.65,.74,.86),grid)*face;
      }
      if(finish==VENT) return tint*face*(.48+.38*step(.68,fract(v.y*4.)));
      if(finish==PORTAL){
        float cove=stripe(abs(v.x-.5)-.33,.033);
        float trim=stripe(abs(v.y-.5)-.395,.014);
        float cut=stripe(fract(v.x*6.)-.5,.143);
        return tint*(face*(.65+.29*v.y-.19*cut)+.62*cove+.41*trim);
      }
      if(finish==PODIUM){
        float grout=stripe(fract(v.x*size.x*3.6+.5)-.5,.012);
        return tint*face*(.51+.54*v.y-grout*.29)+slate*step(.86,v.y)*.22;
      }
      if(finish==GARDEN){
        vec2 p=v*vec2(34.,6.);
        float cell=rnd(floor(p)+info.y);
        float leaf=rnd(floor(p*2.)+info.y);
        float edge=step(.928,v.y);
        return tint*face*(.48+.62*v.y+.32*cell+.32*leaf)+vec3(.22,.136,.037)*edge;
      }
      if(finish==VAULT || finish==COIN)return vec3(.983,.7,.314)*face;
      if(finish==EDGE || finish==CHIP || finish==SOLAR || finish==CLINIC){
        float tall=step(size.x*1.5,size.y);
        float radial=mix(v.y,v.x,tall);
        float core=1.-smoothstep(.013,.25,abs(radial-.55));
        float seam=step(.96,fract(elevation*4.7))*tall;
        float rim=step(.36,abs(radial-.5));
        return tint*(.74+.24*face-lightMode*.21+.38*core-.36*rim-.24*seam)+vec3(.115*core);
      }
      if(finish==SOLID && size.y>.5){
        float edge=stripe(abs(v.x-.5)-.396,.026);
        float glint=pow(1.-clamp(dot(normal,normalize(eye)),0.,1.),2.);
        float facet=fract(v.x*12.);
        float detail=step(.26,size.x)*(.18*facet-.26*stripe(facet-.06,.028));
        return tint*(.46+.36*face+.26*edge+.11*v.y+detail+glint*.31);
      }
      return tint*face*(.77+.19*v.y+.23*lightMode);
    }

    vec3 wall(int finish, bool curved, vec3 normal,vec3 slate,float face) {
      float style=float(finish);
      bool background=info.z<0.;
      float amount=max(0.,info.z);
      float w=curved?(size.x+size.z)*1.57:(alongX>.6?size.x:size.z);
      vec2 tiles=max(vec2(1.),floor(vec2(w*(style==1.?7.:5.),size.y*(style==3.?3.2:4.7))+.5));
      vec2 p=v*tiles;
      // Above the fixed podium, every occupied wall uses world-space floor
      // lines. Only the newly exposed crown reveals more window rows.
      if(!background)p.y=(elevation-.5)*(style==3.?3.2:4.7);
      vec2 g=fract(p);
      float r=rnd(floor(p)+vec2(info.y,curved?0.:step(.5,alongX)*.346));
      float band=rnd(vec2(floor(p.y),info.y));
      float vertical=rnd(vec2(floor(p.x),info.y));
      float grad=smoothstep(.0,1.,v.y);
      float xGap=style==3.?.012:(background?.137:.045);
      float yGap=style==1.?.061:(background?.194:.116);
      vec2 mask=smoothstep(vec2(xGap,yGap),vec2(xGap+.04,yGap+.045),min(g,1.-g));
      float distant=smoothstep(.35,1.,max(fwidth(p.x),fwidth(p.y)));
      float pane=mix(mask.x*mask.y,.44,distant);
      float light=smoothstep(.86-.225*info.w,.90-.225*info.w,r*.75+band*.2+vertical*.05);
      vec3 night=vec3(.032,.071,.142);
      // Glazing stays architectural even when a whole sector changes direction.
      vec3 blue=mix(vec3(.09,.22,.34),vec3(.21,.42,.53),lightMode);
      vec3 glass=mix(night,slate,.087+lightMode*.107)+blue*(.21+.32*grad);
      glass+=vec3(.048,.068,.093)*(vertical+.36*band);
      if(background){
        // Masonry and quiet windows. No ticker colours or light strips.
        float room=smoothstep(.62,.73,r*.59+vertical*.16+band*.25);
        vec3 lightTone=mix(vec3(.31,.68,1.),vec3(1.,.71,.41),step(.57,band));
        vec3 inside=lightTone*room*pane*(.41-.35*lightMode)*(.49+.38*step(.27,g.y));
        vec3 masonry=tint*(.42+.53*lightMode)*(.77+.23*grad)*face;
        float street=1.-smoothstep(.19,.32,elevation);
        inside+=vec3(.33,.21,.12)*street*mask.x*(.25+.75*step(.28,vertical))*
          (.97-.74*lightMode)*(.33+.67*g.y);
        return mix(masonry,glass*face,.80*pane)+inside+vec3(.012,.024,.048);
      }
      vec3 viewDir=normalize(eye);
      vec3 sky=skyline(viewDir,normal,(v.x-.5)*w,r-.5);
      vec3 room=vec3(.58,.15,.18);
      #ifdef INTERIOR
        // Grayscale interiors sit a short distance behind the glass.
        // The projected offset follows the eye while the frame stays put.
        float cosine=clamp(dot(normal,viewDir),0.,1.);
        vec2 tangent=vec2(normal.z,-normal.x);
        vec2 shift=vec2(dot(viewDir.xz,tangent),viewDir.y)*(.115/(.47+cosine));
        vec2 cell=floor(vec2(fract(r*6.32),fract(band*3.7+r))*4.);
        vec2 crop=clamp(g-shift,.035,.965);
        crop.x=mix(crop.x,1.-crop.x,step(.52,r));
        vec2 sampleUV=(cell+crop)*.25;
        room=textureGrad(office,sampleUV,dFdx(p)*.25,dFdy(p)*.25).rgb;
      #endif
      glass+=sky*(.39+finishLevel.x*.72+room.b*.24);
      glass*=.8+.129*step(.28,r)+.076*g.y+.142*room.r;
      vec3 lamp=mix(vec3(.57,.78,1.),vec3(.95,.98,1.),r);
      float warm=step(.746,band*.61+r*.39);
      lamp=mix(lamp,vec3(1.,.69,.347),warm);
      float energy=light*(.21+min(2.,info.w)*.22)*(.81+.2*grad)*(1.-.80*lightMode);
      vec3 col=glass*(.62+.51*pane)*face+vec3(.009,.018,.033);
      col+=lamp*energy*pane*(.17+.88*room.r);
      col+=vec3(.83,.89,1.)*room.g*(.04+.69*energy)*pane;
      if(style==2. && mod(floor(p.y),7.)==0.) col*=.62;
      float edge=min(v.x,1.-v.x)*w;
      float strip=curved?0.:1.-smoothstep(.018,.05,edge);
      float rib=stripe(fract(v.x*4.+.5)-.5,.014);
      if(style==1.) strip=max(strip,rib*.45);
      float roof=1.-smoothstep(.026,.065,(1.-v.y)*size.y);
      float sill=stripe(g.y-.164,.049);
      // Satin aluminium, glazed double mullions and champagne crown bands.
      // The paint stays dedicated to price direction. No luminaires are
      // needed for individual offices.
      float polish=finishLevel.x;
      float fin=stripe(g.x-.08,.037)*smoothstep(.08,.84,polish);
      float balcony=(1.-smoothstep(.015,.055,abs(g.y-.052)))*
                    step(.99,fract((floor(p.y)+.02)*.2+.99));
      vec3 metal=mix(slate,vec3(1.,.73,.38),smoothstep(1.9,3.8,finishLevel.y));
      float frame=strip*smoothstep(.1,.65,polish);
      col+=metal*((.164*fin+.40*balcony*polish)*(1.-distant)+frame*.27);
      col+=metal*(roof*.54+rib*.23*(1.-distant))*smoothstep(1.,3.9,finishLevel.y);
      col+=slate*(.178*strip+roof*.22+.14*sill*(1.-distant));
      col+=tint*amount*(strip*(.25+.16*v.y)+roof*.62);
      // Structure on top of the office glazing. The pattern belongs to
      // the facade, never to an individual window instance or a quote.
      if(style>=${glazing.lattice}.){
        vec2 grid=v*max(vec2(1.),floor(vec2(w,size.y)*1.58+.5));
        float mark;
        if(style==${glazing.lattice}.){
          vec2 crossBars=abs(fract(vec2(grid.x+grid.y,grid.x-grid.y)+.5)-.5);
          mark=stripe(min(crossBars.x,crossBars.y),.029);
        }else if(style==${glazing.ribbon}.){
          mark=stripe(fract(grid.y+.5)-.5,.066);
        }else{
          float rail=stripe(abs(fract(grid.x)-.5)-.165,.022);
          float joint=stripe(fract(grid.y)-.5,.069);
          mark=max(rail,joint*step(abs(fract(grid.x)-.5),.23));
        }
        vec3 accent=mix(vec3(.48,.67,.82),vec3(.91,.96,.99),lightMode);
        if(style==${glazing.circuit}.) accent=vec3(.99,.72,.41);
        col=mix(col,accent*face,.66*mark*(1.-distant));
      }
      #ifdef INTERIOR
      // Dark transoms with a narrow sun-facing lip and an inset shadow.
      float lip=stripe(g.y-yGap,.018);
      float inset=stripe(g.y-(1.-yGap),.044);
      col+=slate*.32*lip*(1.-distant);
      col*=1.-(.31*inset+.19*stripe(g.x-.104,.04))*(1.-distant);
      // Recessed service floors and illuminated edges stay locked to
      // absolute floor numbers when the occupied height changes.
      float mechanical=step(.999,fract((floor(p.y)+12.-mod(info.y,5.))/13.+.9995));
      float cover=mechanical*step(1.8,size.y)*smoothstep(.22,.46,min(v.y,1.-v.y)*size.y);
      float louvre=stripe(fract(g.y*5.)-.5,.167);
      vec3 intake=slate*(.22+.18*louvre)+blue*.12+metal*.34*stripe(g.y-.93,.045);
      col=mix(col,intake,cover*(.78-.47*distant));
      #endif
      float shade=1.-smoothstep(.036,.124,min(v.y,1.-v.y)*size.y);
      return col*(.78+.22*smoothstep(.0,.36,v.y)-shade*.126);
    }
    void main(){
      v=vec2(uvw.x/uvw.z+.5,uvw.y);
      vec3 normal=normalize(n);
      bool curved=info.x>7.5;
      int finish=int(floor(info.x-(curved?${curveFlag}.0:0.)+.5));
      int panel=0;
      if(finish<=-${2 * panelStride}){
        int code=(-finish)/${panelStride};
        finish+=code*${panelStride};
        if(cap<.8 && (code&1)==(alongX>.5?0:1)) panel=code/2;
      }
      vec3 slate=mix(vec3(.32,.45,.63),vec3(.74,.844,.894),lightMode);
      float face=.61+.4*max(0.,dot(normal,normalize(vec3(-.45,.64,.77))))+.09*lightMode;
      vec3 col;
      if(cap<-.8){
        // A projecting floor has a steel soffit, never a distorted window
        // grid. Four downlights are recessed into each entrance canopy.
        col=slate*(.33+.17*lightMode)+tint*.067;
        if(elevation<.42 && max(size.x,size.z)<1. && min(size.x,size.z)>.065){
          vec2 q=size.x>size.z?v:v.yx;
          vec2 lamp=(vec2(fract(q.x*4.),q.y)-.5)*vec2(1.5,1.);
          float r=dot(lamp,lamp);
          col+=vec3(1.,.84,.55)*(.082/(1.+30.*r)+1.-smoothstep(.004,.011,r));
        }
      }
      else if(panel>0) col=panelWall(panel,slate,face);
      else if (finish<0) {
        col=special(finish,curved,normal,slate,face);
        if(info.z<0.)col*=.74+.15*lightMode;
      }
      else if (cap>.8){
        float rim=step(.463,curved?length(v-.5):max(abs(v.x-.5),abs(v.y-.5)));
        if(info.z<0.){
          vec2 panel=abs(v-.5);
          float well=step(max(panel.x*1.6,panel.y),.31);
          float seam=step(.86,fract(v.y*9.));
          col=tint*(.37+.49*lightMode)+slate*(.14+rim*.19+well*(seam*.13-.16));
        }
        else col=slate*.68+info.z*tint*rim*.25+rim*vec3(.08);
      } else col=wall(finish,curved,normal,slate,face);
      #ifdef ADDRESS
        if(hasAddress && wallIndex>0. && cap>-.5) {
          // Match sheetCell in lotLayer. Distance filtering is continuous
          // and does not introduce another mesh or adjust the depth pass.
          float plane = cap>.5 ? 2. : curved || alongX>.5 ? 0. : 1.;
          float facet = (mod(wallIndex,${faceMask.stride}.)-1.)*3.+plane;
          const vec2 grid=vec2(${lotLayer.columns}.,${lotLayer.rows}.);
          vec2 cell=vec2(mod(facet,grid.x),floor(facet/grid.x));
          const float pad=${lotLayer.pad}./${lotLayer.cell}.;
          vec2 at=(cell+pad+vec2(v.x,1.-v.y)*(1.-2.*pad))/grid;
          vec4 detailTexel=texture2D(addressPage,vec2(at.x,1.-at.y));
          vec2 span=fwidth(v);
          float amount=1.-smoothstep(.038,.18,max(span.x,span.y));
          // Keep some daylight shading and the live colour underneath.
          if (wallIndex>=${faceMask.up}. && cap<.5) {
            // A foreshortened blade can be narrower than a texel. Its
            // safety band remains perpendicular to the span at every pitch.
            float tip = wallIndex>=${faceMask.down}. ? v.y : 1.-v.y;
            float aa = clamp(span.y*.55,.005,.07);
            float band = smoothstep(.12-aa,.12+aa,tip)-smoothstep(.22-aa,.22+aa,tip);
            vec3 ivory = mix(vec3(.64,.75,.83),vec3(.95,.98,.97),lightMode);
            col=mix(ivory,vec3(.95,.39,.23),band)*(.56+.5*face);
          } else {
            bool live=wallIndex>=${faceMask.glass}.;
            float strength=(live?.46:(cap>.5?.91:.88))*amount;
            // Premultiplied glass and trim retain their intended colour
            // after filtering rather than multiplying alpha twice.
            col=col*(1.-strength*detailTexel.a)+detailTexel.rgb*(.44+.64*face)*strength;
          }
        }
      #endif
      if(weather>0. && cap>.8)col=mix(col,slate+.15,.54);
      if(weather<0.)col*=vec3(.84,.90,.97);
      gl_FragColor=vec4(col,opacity);
      #include <fog_fragment>
    }`,
  })
  material.onBeforeRender = (_renderer, scene) => {
    const mode = scene.fog?.name
    material.uniforms.weather.value = mode === 'snow' ? 1 : mode === 'rain' ? -1 : 0
  }
  return material
}
