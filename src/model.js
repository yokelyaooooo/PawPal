'use strict'
// Parametric surfaces for the little animals. +Y is up, +Z points toward the viewer.
// One WebGL context per window, reused for portraits and animated poses.
const Model = (() => {
  const vertex = `#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec2 uv;
  uniform vec4 knots[4];
  uniform mat3 basis,view;
  uniform vec3 pivot;
  uniform vec2 ears;
  uniform float border;
  uniform int kind,animal,hood;
  uniform bool tube;
  out vec3 local,normal;
  const float PI=3.14159265;
  // Cubic tube with two hemispherical ends. Moving control points act as joints.
  vec3 curve(vec2 q){
    float t=clamp((q.y-.16)/.68,0.,1.);
    vec4 a=mix(knots[0],knots[1],t), b=mix(knots[1],knots[2],t), c=mix(knots[2],knots[3],t);
    vec4 m=mix(a,b,t),n=mix(b,c,t), p=mix(m,n,t);
    vec3 axis=normalize(n.xyz-m.xyz+vec3(.00001,0.,0.));
    vec3 side=normalize(cross(axis, vec3(1.,.01,.01)));
    float cap=clamp((q.y-.16)/.16,-1.,0.)+clamp((q.y-.84)/.16,0.,1.);
    float phi=cap*PI*.5;
    return p.xyz+p.w*(axis*sin(phi)+cos(phi)*(side*cos(q.x)+cross(axis,side)*sin(q.x)));
  }
  vec3 unitPoint(vec2 q){
    float a=PI*(q.y-.5);
    return vec3(cos(a)*sin(q.x),sin(a),cos(a)*cos(q.x));
  }
  vec3 surface(vec2 q){
    if(tube)return curve(q);
    vec3 p=unitPoint(q);
    if(kind==1){
      // Fuller cheeks, round chin. The pointed ears grow out of the skull,
      // with a continuous silhouette from the front, side and back.
      p.xz*=1.+.057*(1.-p.y*p.y)-.035*p.y;
      if(hood>0){
        vec3 skull=unitPoint(q);
        float seam=length((skull.xy+vec2(0.,.114))/vec2(.83,.739));
        float plush=skull.z<0.?1.:smoothstep(.94,1.13,seam);
        float welt=skull.z<0.?0.:exp(-pow(abs(seam-1.025)*18.,2.));
        p*=1.+.176*plush+.046*welt;
        p.y+=.038*plush;
      }else if(animal==13){
        // Rounded square cheeks under a dense, slightly uneven velvet pile.
        vec3 v=unitPoint(q);
        p.xy=sign(p.xy)*pow(abs(p.xy),vec2(.88,.91));
        p*=1.+.012*sin(18.*v.x+v.z)*sin(16.*v.y)*smoothstep(.50,.95,length(v.xy));
      }else if(animal>=10&&animal<=12){
        vec3 q0=unitPoint(q);
        float seam=length((q0.xy+vec2(0.,.17))/vec2(.824,.742));
        float cap=q0.z<0.?1.:smoothstep(.87,1.18,seam);
        float tuft=sin(17.*q0.x+4.*q0.z)*sin(16.*q0.y+6.*q0.z);
        p*=1.+cap*(.164+.021*tuft);
        p.y+=cap*(.16+.06*q0.y);
      }else if((animal<2||(animal>=5&&animal<=9))&&p.y>0.){
        float ear=p.x<0.?ears.x:ears.y;
        vec2 k=vec2((abs(p.x)-.655)/.335,(p.z+.105)/.47);
        float l=length(k);
        float tip=exp(-1.04*pow(l,1.62));
        float weight=tip*smoothstep(0.,.58,p.y);
        float tall=animal==5?.64:animal==7?1.19:animal==0?1.12:animal==6?.85:1.01;
        p.y+=(tall+.19*ear)*weight;
        p.x+=sign(p.x)*(.015-.22*ear)*weight;
        p.z+=ear*.14*weight;
      }
    }
    if(kind==2||kind==21||kind==22)p.xz*=1.-.12*p.y;
    if(kind==39){
      float flare=1.-.53*p.y;
      p.xz*=flare*(1.+.052*cos(12.*q.x+.24*p.y));
    }
    if(kind==38)p.xz*=1.+.38*p.y;
    if(kind==43){
      p.xz*=1.+.48*p.y*p.y+.08*p.y;
      p.y=sign(p.y)*pow(abs(p.y),.8);
    }
    if(kind==34)p.xz*=1.-.19*p.y;
    if(kind==45)p.xz*=1.-.57*p.y;
    if(kind==47){
      // Five points, in the XZ plane. Keep the dome rounded in depth.
      float angle=abs(mod(q.x+PI*.2,PI*.4)-PI*.2);
      p.xz/=cos(angle)+2.28*sin(angle);
    }
    if(kind>=27&&kind<=32)p=sign(p)*pow(abs(p),vec3(kind==27||kind==28?.26:.43));
    return knots[0].xyz+basis*p;
  }
  void main(){
    vec2 q=vec2(uv.x*2.*PI,uv.y);
    vec3 p=surface(q);
    vec2 v=vec2(q.x,clamp(q.y,.002,.998));
    vec2 d=vec2(.003,0.);
    vec3 dx=surface(v+d)-surface(v-d);
    vec3 dy=surface(v+d.yx*.3)-surface(v-d.yx*.3);
    vec3 N=normalize(cross(dx,dy));
    local=tube?vec3(uv,0.):unitPoint(q);
    normal=view*N;
    vec3 pos=view*p+pivot;
    // White sticker edge, drawn before the depth-tested colour pass.
    vec2 extent=normalize(normal.xy+vec2(.000001));
    gl_Position=vec4((pos.xy+extent*border)/176.,-pos.z/480.,1.);
  }`

  const fragment = `#version 300 es
  precision highp float; precision highp int;
  in vec3 local,normal;
  uniform int animal,kind,hood,coat;
  uniform float border,detail,legShade;
  uniform vec4 face;
  uniform vec2 gaze;
  out vec4 color;
  float smoothEdge(float dist){
    float width=max(.003,.64*fwidth(dist));
    return 1.-smoothstep(-width,width,dist);
  }
  float dotAt(vec2 p,vec2 center,vec2 radius){return smoothEdge(length((p-center)/radius)-1.);}
  vec3 fur(){
    if(animal==13)return vec3(.098,.089,.124);
    if(animal==0)return vec3(.038,.036,.052);
    if(animal==1)return vec3(1.,.61,.205);
    if(animal==2)return vec3(.168,.159,.19);
    if(animal==3)return vec3(1.,.977,.91);
    if(animal==5)return vec3(.47,.545,.665);
    if(animal==6)return vec3(.995,.948,.866);
    if(animal==7)return vec3(.97,.844,.676);
    if(animal==8)return vec3(1.,.968,.892);
    if(animal==12)return vec3(1.,.816,.83);
    if(animal==11)return vec3(.997,.965,.917);
    if(animal==10)return vec3(1.,.967,.89);
    if(animal==9)return vec3(.756,.79,.84);
    return vec3(.78,.465,.274);
  }
  vec3 fleece(){
    if(hood==1)return vec3(1.,.65,.748);
    if(hood==2)return vec3(.51,.846,.35);
    if(hood==3)return vec3(1.,.23,.317);
    if(hood==4)return vec3(.737,.461,.281);
    return vec3(1.,.805,.247);
  }
  vec3 fabric(vec2 p){
    vec3 cream=vec3(1.,.974,.878);
    float stripe=smoothstep(-.14,.14,cos(p.y*15.));
    if(coat==6)return vec3(.715,.57,.718);
    if(coat==1)return mix(vec3(.179,.423,.781),cream,stripe);
    if(coat==2)return mix(vec3(.29,.184,.165),vec3(1.,.75,.09),stripe);
    vec2 tile=fract(p*vec2(1.45,2.15)+.5)-.5;
    if(coat==3){
      float seeds=dotAt(tile,vec2(0.),vec2(.084,.17));
      return mix(vec3(.993,.276,.419),cream,seeds);
    }
    if(coat==4){
      vec3 plaid=mix(vec3(.275,.715,.609),vec3(.64,.927,.762),
        .48*step(.0,tile.x)+.42*step(.0,tile.y));
      return mix(plaid,vec3(1.,.869,.451),smoothEdge(abs(abs(p.x)-.57)-.092));
    }
    vec2 q=tile*vec2(1.,.68);
    float rays=cos(5.*atan(q.x,q.y+.00001));
    float star=smoothEdge(length(q)-.128-.05*rays);
    return mix(vec3(.573,.446,.902),vec3(1.,.87,.392),star);
  }
  // Stable, object-space curls. Fade the finest fibres out on small desktop pets.
  float wool(vec3 p){
    vec3 a=sin(p*37.+2.2*sin(p.yzx*32.));
    vec3 b=sin(p*126.+2.4*a.yzx);
    float fibres=1.-smoothstep(.9,3.5,length(fwidth(p))*92.);
    return .022*dot(a,a.zxy)+.027*fibres*dot(b,b.zxy);
  }
  void main(){
    if(border>0.){color=vec4(1.);return;}
    bool coal=animal==0,orange=animal==1,dog=animal==2,panda=animal==3,capy=animal==4,lamb=animal>=10&&animal<=12;
    bool latte=animal==11,peach=animal==12,tux=animal==13;
    vec3 n=normalize(normal);
    vec3 milk=vec3(1.,.963,.855),ink=vec3(.133,.114,.137);
    vec3 base=fur();
    float bright=0.;
    vec3 cocoa=vec3(.282,.197,.19),mist=vec3(.482,.424,.417),graphite=vec3(.273,.302,.38);
    if(kind==2||kind==21||kind==22){
      if(animal==8){
        base=mix(base,vec3(1.,.562,.154),smoothstep(.14,.2,local.x+.31*local.z));
        base=mix(base,ink,smoothstep(.28,.33,-local.x-.29*local.y));
      }
      if(animal==9)base=mix(base,graphite,.79*smoothstep(.4,.68,cos(12.*local.y+3.*local.z))*smoothstep(.1,.6,abs(local.x)));
    }
    if(lamb){
      vec3 fleeceColor=latte?vec3(.997,.955,.899):peach?vec3(1.,.789,.812):vec3(.977,.91,.81);
      vec3 skin=latte?vec3(1.,.924,.846):peach?vec3(1.,.894,.804):vec3(1.,.884,.748);
      if(kind==1){
        float seam=length((local.xy+vec2(0.,.17))/vec2(.824,.742));
        float hoodFur=(hood>0?0.:local.z<0.?1.:smoothstep(.935,.986,seam));
        base=mix(skin,fleeceColor+wool(local)*.84,hoodFur);
        base*=1.-.12*exp(-abs(seam-.948)*20.)*(hood==0?1.:0.);
      }
      if(kind==3||kind==23||kind==25||kind==26)base=latte?mix(skin,fleeceColor,smoothstep(.5,.91,local.y)):skin*.984;
      if(kind==34||kind==33)base=fleeceColor+wool(local*.64);
      if(kind==34&&latte)base+=vec3(.0,-.026,-.04)*(1.-smoothstep(-.9,.31,local.y));
      if(kind==35)base=mix(vec3(.983,.683,.613),vec3(.98,.876,.742),smoothstep(.35,.98,length(local.xy)));
      if((kind==2||kind==21||kind==22)&&coat==0)base+=wool(local);
    }
    if(kind==36||kind==37)base=vec3(.681,.526,.665)+.075*local.y;
    if(kind==36)base*=1.-.19*exp(-abs(local.y)*9.);
    if(kind==38)base=vec3(.852,.134,.227);
    if(kind==39)base=vec3(.704,.569,.706)+.036*cos(12.*atan(local.x,local.z+.00001));
    if(kind==40)base=vec3(1.,.976,.895);
    if(kind==41)base=vec3(.789,.532,.32)+.042*sin(12.*atan(local.x,local.y+.00001));
    if(kind==42)base=vec3(.49,.276,.165);
    if(kind==43)base=mix(vec3(.165,.625,.735),vec3(.437,.887,.888),local.y*.5+.5);
    if(kind==44)base=vec3(.15,.48,.643);
    if(kind==45){
      float inner=dotAt(local.xy,vec2(0.,.285),vec2(.62,.50))*smoothstep(.26,.66,local.z);
      base=mix(base,vec3(.95,.696,.685),inner);
    }
    if(kind==46)base=vec3(1.,.723,.748);
    if(kind==47||kind==48){
      float gleam=pow(max(0.,dot(n,normalize(vec3(-.41,.46,.79)))),9.);
      base=mix(vec3(.863,.456,.06),vec3(1.,.867,.391),.6+.32*n.y)+gleam*.52;
      bright=.45;
    }
    if(tux&&(kind==2||kind==21||kind==22||kind==45||kind==49))base+=wool(local*.81)*.68;
    if(kind==24&&panda)base=ink;
    if(kind==25||kind==26){
      if(kind==25&&(dog||orange||animal==6||animal==8||animal==9))base=milk;
      if(panda)base=ink;
      if(animal==7)base=cocoa;
    }
    if(kind==3||kind==23){
      if(animal==6)base=mix(base,mist,smoothstep(.40,.72,local.y));
      if(animal==7)base=mix(base,cocoa,smoothstep(.27,.74,local.y));
    }
    if((kind==2||kind==21||kind==22) && panda)base=mix(base,ink,smoothstep(.08,.15,local.y));
    if((kind==3||kind==23) && panda)base=ink;
    if((kind==3||kind==23) && dog)base=mix(base,milk,smoothstep(.58,.63,local.y));
    if(coat>0){
      if(kind==2||kind==21||kind==22){
        vec2 clothUV=vec2(local.x+.37*local.z,local.y);
        if(kind==21)clothUV.y=local.y*.64-.44;
        vec3 cloth=fabric(clothUV);
        if(kind==22)cloth=coat==1?vec3(.153,.319,.692):fabric(vec2(0.,.421));
        float coverage=kind==21?smoothstep(-.29,-.18,local.y+.28*local.z):1.;
        if(kind==21&&local.y+.28*local.z<-.088)cloth=mix(cloth,milk,.83);
        base=mix(base,cloth,coverage);
      }
      if(kind==23){
        float cuff=coat==4?.25:.415;
        vec3 sleeve=mix(fabric(vec2(.26,local.y)),milk,smoothstep(cuff-.075,cuff-.046,local.y));
        if(coat==6)sleeve=vec3(1.,.958,.874)-.10*smoothstep(.23,.26,local.y);
        base=mix(sleeve,base,smoothstep(cuff-.01,cuff+.015,local.y));
      }
    }
    if(kind==4) {
      if(animal==6)base=mist;
      if(animal==7)base=cocoa;
      if(animal==8)base=mix(vec3(.956,.502,.187),ink,step(.25,sin(local.y*9.)));
      if(animal==9)base=mix(base,graphite,smoothstep(.05,.38,sin(local.y*21.)));
      if(dog)base=mix(base,milk,smoothstep(.70,.73,local.y));
      if(orange){
        base=mix(base,vec3(.77,.327,.062),.95*smoothstep(.4,.54,sin(local.y*37.)));
        base=mix(base,milk,smoothstep(.82,.85,local.y));
      }
    }
    if(kind==5)base=dog?vec3(.106,.094,.123):panda?ink:vec3(.48,.274,.163);
    if(kind==6)base=vec3(1.,.481,.038);
    if(kind==7)base=vec3(.282,.593,.178);
    if(kind==8)base=tux?vec3(1.,.971,.93)+.65*wool(local*.72):milk;
    if(kind==9)base=vec3(.969,.548,.491);
    if(kind==10)base=fleece();
    if(kind==11)base=vec3(1.,.88,.849);
    if(kind==12)base=vec3(1.,.99,.93);
    if(kind==13)base=vec3(.162,.096,.123);
    if(kind==14)base=vec3(.34,.74,.282);
    if(kind==15)base=vec3(1.,.515,.105);
    if(kind==16)base=vec3(.951,.165,.214);
    if(kind==17)base=vec3(.991,.778,.517);
    if(kind==18)base=vec3(.803,.951,1.);
    if(kind==27)base=vec3(.85,.34,.35);
    if(kind==28)base=vec3(.98,.58,.55);
    if(kind==29)base=vec3(1.,.97,.88);
    if(kind==30)base=vec3(.27,.84,.76);
    if(kind==31)base=vec3(1.,.72,.18);
    if(kind==32)base=vec3(1.,.55,.56);
    if(kind==1){
      vec2 p=local.xy;
      float front=smoothstep(.08,.24,local.z);
      vec2 sym=vec2(abs(p.x),p.y);
      if(tux){
        // A narrow white bridge ends in two soft, joined cheek patches.
        float bridge=length((p-vec2(0.,-.211))/vec2(.167+.12*max(0.,-p.y),.53));
        float cheeks=length((sym-vec2(.205,-.548))/vec2(.341,.262));
        float edge=min(bridge,cheeks)-.09*exp(-9.*abs(bridge-cheeks));
        float fluff=wool(local*.85);
        base=mix(base,vec3(1.,.967,.925),front*(1.-smoothstep(.95,1.06,edge+fluff*.85)));
        base+=fluff*.74;
      }
      if(orange){
        float stripes=smoothEdge(abs(p.x)-.062)*smoothstep(.20,.30,p.y)
          +smoothEdge(abs(sym.x-.255+.05*p.y)-.054)*smoothstep(.37,.49,p.y)
          +smoothEdge(abs(p.y+.16)-.045)*smoothstep(.68,.82,sym.x)
          +smoothEdge(abs(p.y+.36)-.045)*smoothstep(.65,.83,sym.x);
        base=mix(base,vec3(.82,.34,.062),min(1.,stripes));
        base=mix(base,milk,.93*front*dotAt(p,vec2(0.,-.57),vec2(.35,.29)));
      }
      if(animal>=5&&animal<=9){
        float ears=smoothstep(.44,.72,p.y)*smoothstep(.23,.5,sym.x);
        if(animal==5)base=mix(base,vec3(.78,.815,.865),dotAt(p,vec2(0.,-.54),vec2(.43,.32))*front);
        if(animal==6){
          float blaze=smoothstep(.11,.17,sym.x+.6*p.y+.045);
          base=mix(base,mist,max(ears,blaze*(1.-smoothstep(.24,.59,p.y-.37*sym.x))*front));
        }
        if(animal==7){
          float mask=1.-smoothstep(.53,.99,length((p-vec2(0.,-.28))*vec2(.97,1.26)));
          base=mix(base,cocoa,max(ears,mask*front));
        }
        if(animal==8){
          float blaze=smoothstep(.12,.155,sym.x+.53*p.y+.07*sin(p.y*7.));
          base=mix(base,p.x<0.?vec3(.982,.502,.153):ink,blaze);
          base=mix(base,vec3(1.,.624,.219),dotAt(p,vec2(.78,-.478),vec2(.237,.2)));
        }
        if(animal==9){
          float stripes=max(smoothEdge(abs(p.x)-.067)*smoothstep(.16,.28,p.y),
            smoothEdge(abs(sym.x-.18-.21*p.y)-.073)*smoothstep(.25,.32,p.y));
          float whiskers=smoothstep(.68,.81,sym.x)*smoothstep(.1,.46,cos((p.y-.2*sym.x)*23.));
          base=mix(base,graphite,max(max(stripes,whiskers),ears));
          base=mix(base,milk,front*dotAt(p,vec2(0.,-.6),vec2(.422,.36)));
        }
        if(hood==0){
          float inner=dotAt(vec2(sym.x-.28*(p.y-.61),p.y),vec2(.647,.61),vec2(.101,.10));
          base=mix(base,vec3(.953,.64,.62),inner*smoothstep(.15,.35,local.z));
        }
      }
      if(dog)base=mix(base,milk,front*max(dotAt(p,vec2(0.,-.59),vec2(.48,.41)),smoothEdge(abs(p.x)-.127-.23*p.y*p.y)));
      if(panda)base=mix(base,ink,dotAt(sym,vec2(.422,-.166),vec2(.286,.375))*front);
      if(capy)base=mix(base,vec3(.48,.277,.155),front*dotAt(p,vec2(0.,-.44),vec2(.53,.43)));
      if(front>.0){
        vec3 faceColor=base;
        float happy=face.y;
        float lid=face.x;
        vec2 eye=tux?vec2(.37,-.185):latte?vec2(.347,-.142):lamb?vec2(.386,-.16):vec2(capy?.578:.416,capy?-.042:-.137);
        float radius=tux?.154:latte?.137:peach?.138:lamb?.123:coal?.213:capy?.074:panda?.144:.17;
        vec2 e=(vec2(sym.x*(.964+.17*sym.x*sym.x),p.y)-eye-gaze*vec2(sign(p.x),1.)*.042)/vec2(radius,radius*(coal?1.16:1.28));
        float stroke=(tux||lamb?.125:coal?.121:animal>=5?.234:.142)+detail;
        vec3 gold=mix(vec3(1.,.714,.121),vec3(1.,.869,.356),clamp(.6-e.y*.5,0.,1.));
        if(!coal)gold=orange?vec3(.32,.26,.14):capy?vec3(.202,.125,.1):vec3(.895,.647,.341);
        if(animal==5)gold=vec3(1.,.643,.175);
        if(animal==6||animal==7)gold=vec3(.22,.75,.995);
        if(animal==8)gold=vec3(.262,.745,.514);
        if(animal==9)gold=vec3(.419,.652,.273);
        if(lamb)gold=vec3(.267,.145,.105);
        float closeCurve=mix(-.52,.51,happy)*(.59-e.x*e.x);
        // The upper lid descends first. The remaining line curves up at both ends.
        float edge=lid*(1.-happy)*.50*(1.-smoothstep(.68,1.,lid));
        vec2 q=vec2(e.x,(e.y+edge-lid*closeCurve)/max(.09,1.-lid));
        // Match the eye's projected width and height on the flattened skull.
        if(latte||tux)q.y*=1.075;
        if(latte||tux)gold=mix(vec3(.13,.107,.152),vec3(.32,.309,.405),clamp(-q.y,0.,1.));
        float a=length(q);
        float band=smoothEdge(a-1.-stroke);
        float pupil=smoothEdge(a-1.+stroke);
        float arc=smoothEdge(max(abs(e.y-closeCurve)-stroke*1.24,abs(e.x)-.90));
        float oval=band-pupil;
        float eyeMask=mix(oval,arc,smoothstep(.62,.96,lid));
        if(capy)eyeMask=smoothEdge(max(abs(e.y-lid*closeCurve)-.37,abs(e.x)-1.12));
        vec3 pupilShade=lamb?vec3(.152,.076,.052):vec3(.018,.016,.027);
        if(latte||tux){
          pupilShade=mix(vec3(.048,.037,.067),vec3(.139,.178,.247),smoothstep(.18,.94,q.y));
          float rim=smoothEdge(abs(length(q)-1.144)-.047)*(1.-lid);
          faceColor=mix(faceColor,vec3(.875,.811,.761),rim*smoothstep(-.12,.89,q.y)*.75);
          if(tux)gold+=vec3(.109,.103,.126);
          if(tux)gold=mix(gold,vec3(.816,.781,.867),lid);
        }
        faceColor=mix(faceColor,pupilShade,pupil*(1.-lid));
        faceColor=mix(faceColor,gold,eyeMask);
        float glint=dotAt(q,vec2(-sign(p.x)*.28,.34),vec2(coal?.17:.20));
        if(latte||tux){
          vec2 spec=vec2(q.x*sign(p.x)+.31,q.y-.33);
          glint=dotAt(vec2(spec.x,spec.y-.45*spec.x),vec2(0.),vec2(.283,.14));
        }
        glint+=.69*dotAt(q,vec2(sign(p.x)*.29,-.31),vec2(.085));
        faceColor=mix(faceColor,vec3(1.,.985,.882),glint*(1.-lid)*(capy?0.:1.));
        vec3 lip=coal?vec3(.93,.536,.468):vec3(.23,.127,.105);
        if(animal>=5)lip=vec3(.76,.35,.364);
        if(latte||tux){
          // One tiny fork of embroidery below the nose, with rounded thread ends.
          // The mouth is narrower than the nose even at the smallest render size.
          vec2 tip=vec2(sym.x,p.y+.495);
          vec2 arm=vec2(.042,-.038);
          float fork=length(tip-arm*clamp(dot(tip,arm)/dot(arm,arm),0.,1.));
          float stem=length(tip-vec2(0.,clamp(tip.y,0.,.085)));
          float seam=smoothEdge(min(stem,fork)-.0098-.031*detail);
          faceColor=mix(faceColor,vec3(.365,.18,.189),seam*(1.-face.z));
          vec2 nose=vec2(p.x*(1.-.22*(p.y+.386)/.07),p.y+.386);
          float button=dotAt(nose,vec2(0.),vec2(.091,.073));
          vec3 thread=mix(vec3(.715,.242,.292),vec3(1.,.566,.614),smoothstep(-.064,.057,nose.y));
          faceColor=mix(faceColor,thread,button);
        }else if(coal){
          float nose=dotAt(vec2(p.x,p.y-.40*abs(p.x)),vec2(0.,-.409),vec2(.057,.037));
          faceColor=mix(faceColor,vec3(1.,.67,.61),nose);
        }else if(lamb){
          float muzzle=dotAt(p,vec2(0.,-.48),vec2(.25,.208));
          faceColor=mix(faceColor,vec3(1.,.94,.825),muzzle);
          float smile=smoothEdge(max(abs(p.y+.546-4.*pow(abs(sym.x-.067),2.))-.018,sym.x-.134));
          if(peach)smile=smoothEdge(max(abs(p.y+.594-3.8*p.x*p.x)-.021,sym.x-.139));
          faceColor=mix(faceColor,vec3(.375,.212,.177),smile);
          faceColor=mix(faceColor,vec3(.667,.33,.287),dotAt(vec2(p.x,p.y-.38*sym.x),vec2(0.,-.443),vec2(.086,.064)));
        }else if(!capy){
          faceColor=mix(faceColor,lip,dotAt(p,vec2(0.,-.413),vec2(.085,.061)));
        }
        if(capy)faceColor=mix(faceColor,lip,dotAt(sym,vec2(.134,-.358),vec2(.039,.044)));
        if(face.z>.01){
          faceColor=mix(faceColor,vec3(.963,.515,.506),dotAt(p,vec2(0.,-.51),vec2(.096,.15*face.z)));
        }
        float blush=dotAt(sym,vec2(.653,-.415),vec2(.115,.063));
        if(lamb)blush=exp(-.94*pow(length((sym-vec2(.526,-.38))/vec2(.16,.137)),2.));
        if(peach)blush*=1.26;
        if(latte||tux)blush=(tux?1.52:.64)*exp(-pow(length((sym-vec2(.445,-.421))/vec2(.155,.132)),2.));
        faceColor=mix(faceColor,vec3(1.,.549,.533),blush*min(.92,happy*.69+(lamb?.69:coal?.23:.31)));
        base=mix(base,faceColor,front);
        bright=front*max(eyeMask,glint);
      }
    }
    if(kind==1&&hood>0){
      float seam=length((local.xy+vec2(0.,.114))/vec2(.83,.739));
      float rim=local.z<0.?2.:seam;
      vec3 cloth=fleece();
      if(hood==3){
        vec2 tile=fract(vec2(atan(local.x,local.z)*2.1,local.y*3.4)+.5)-.5;
        cloth=mix(cloth,vec3(1.,.907,.506),dotAt(tile,vec2(0.),vec2(.085,.159)));
      }
      cloth=mix(milk,cloth,smoothstep(1.02,1.07,rim));
      base=mix(base,cloth,smoothstep(.952,.983,rim));
      bright*=1.-smoothstep(.952,.983,rim);
    }
    float lit=clamp(.53+.47*dot(n,normalize(vec3(-.38,.74,.58))),0.,1.);
    float fres=pow(1.-abs(n.z),3.);
    vec3 shaded=base*(.75+.25*lit)+vec3(.07,.06,.055)*lit*lit+.072*fres;
    if((coal||tux)&&(kind<10||kind==21||kind==22)&&(kind!=1||hood==0)&&((kind!=2&&kind!=21&&kind!=22)||coat==0))shaded=base*(.60+.4*lit)+vec3(.029,.026,.037)*lit*lit+.088*fres;
    // Near-side contour light and cooler far limbs separate two legs
    // crossing in silhouette, especially on coal and the dark panda paws.
    if(abs(legShade)>.0001){
      float farLeg=max(0.,-legShade),nearLeg=max(0.,legShade);
      shaded*=1.-farLeg*.26;
      if(coal||panda||dog||tux){
        shaded+=nearLeg*(vec3(.067,.065,.09)+vec3(.14,.128,.16)*fres);
        if(coal)shaded+=nearLeg*vec3(.13,.12,.17)*fres;
        shaded+=farLeg*vec3(.009,.008,.02);
      }else{
        shaded+=nearLeg*vec3(.063,.048,.039)*lit;
        shaded-=nearLeg*vec3(.128,.105,.084)*fres;
      }
    }
    color=vec4(mix(shaded,base,bright*.92),1.);
  }`

  function grid(gl,w,h){
    const vao=gl.createVertexArray(),coords=[],index=[]
    gl.bindVertexArray(vao)
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      coords.push(i/w,j/h)
      if(i&&j){
        const k=j*(w+1)+i
        index.push(k-w-2,k-w-1,k,k-w-2,k,k-1)
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW)
    return {vao,count:index.length}
  }
  class Renderer {
    constructor(){
      this.canvas=document.createElement('canvas')
      this.gl=this.canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'})
      if(!this.gl)throw Error('WebGL 2 unavailable')
      this.init()
      this.canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
      this.canvas.addEventListener('webglcontextrestored',()=>this.init())
    }
    init(){
      const gl=this.gl,program=gl.createProgram()
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type)
        gl.shaderSource(shader,source)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
        gl.deleteShader(shader)
      }
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      this.u={}
      for(const key of 'knots basis view pivot ears animal kind hood coat face border detail legShade tube gaze'.split(' ')){
        this.u[key]=gl.getUniformLocation(program,key)
      }
      this.head=grid(gl,100,60)
      this.body=grid(gl,40,24)
      this.key=grid(gl,16,10)
      this.tube=grid(gl,16,32)
      gl.enable(gl.DEPTH_TEST)
      gl.clearColor(0,0,0,0)
    }
    render(pose,resolution,edge){
      const gl=this.gl,u=this.u
      if(gl.isContextLost())return null
      if(this.canvas.width!==resolution){
        this.canvas.width=this.canvas.height=resolution
        gl.viewport(0,0,resolution,resolution)
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(u.animal,pose.animal)
      gl.uniform1i(u.hood,pose.hood)
      gl.uniform1i(u.coat,pose.coat)
      gl.uniformMatrix3fv(u.view,false,pose.view)
      gl.uniform3fv(u.pivot,pose.pivot)
      gl.uniform4fv(u.face,pose.face)
      gl.uniform2fv(u.ears,pose.ears)
      gl.uniform2fv(u.gaze,pose.gaze)
      gl.uniform1f(u.detail,Math.max(0,Math.min(.103,16/resolution-.03)))
      for(const border of edge?[edge,0]:[0]){
        gl.uniform1f(u.border,border)
        if(border===0)gl.clear(gl.DEPTH_BUFFER_BIT)
        for(const piece of pose.parts){
          const grid=piece.tube?this.tube:piece.kind===1||piece.kind===39?this.head:piece.kind>=27&&piece.kind<=32?this.key:this.body
          gl.bindVertexArray(grid.vao)
          gl.uniform1i(u.kind,piece.sleeve?23:piece.kind)
          gl.uniform1f(u.legShade,piece.shade||0)
          gl.uniform1i(u.tube,piece.tube?1:0)
          gl.uniform4fv(u.knots,piece.knots)
          if(piece.basis)gl.uniformMatrix3fv(u.basis,false,piece.basis)
          gl.drawElements(gl.TRIANGLES,grid.count,gl.UNSIGNED_SHORT,0)
        }
      }
      return this.canvas
    }
  }
  let renderer
  function paint(c,pose,x,y,size,portrait=false){
    if(renderer===undefined) {
      try { renderer=new Renderer() }
      catch(error){console.warn('PawPal: using the 2D renderer',error);renderer=null}
    }
    if(!renderer)return false
    const extent=size*352/(portrait?(pose.hood===1?174:pose.hood?151:pose.animal===13?139:pose.animal>=10?145:139):220)
    const resolution=portrait?320:pose.print?2048:Math.max(192,Math.min(800,Math.ceil((pose.renderSize||size)*1.6*devicePixelRatio/64)*64))
    const image=renderer.render(pose,resolution,portrait?0:Math.max(4.0,Math.min(7,300/size)))
    if(!image)return false
    c.drawImage(image,x-extent/2,y-extent/2,extent,extent)
    return true
  }
  return {paint,active:()=>!!renderer&&!renderer.gl.isContextLost()}
})()

