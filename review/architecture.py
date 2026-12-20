from pathlib import Path
p=Path('web/js/atrium.js')
s=Path('review/architecture-before/atrium.js').read_text(encoding='utf8')
i=s.index('  const glass=')
j=s.index('  const line=',i)
s=s[:i]+"""  // One atmosphere for the sky, the distant buildings and reflections.
  const uniforms={dusk:{value:0},bearing:{value:0}};
  const atmosphere=`
    uniform float dusk,bearing;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.37,73.51)))*13758.5453);}
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec3 skyColor(vec3 ray){
      float high=smoothstep(-.09,.46,ray.y);
      vec3 horizon=mix(vec3(.94,.91,.84),vec3(.91,.48,.28),dusk);
      vec3 zenith=mix(vec3(.21,.50,.75),vec3(.025,.066,.16),dusk);
      vec3 col=mix(horizon,zenith,pow(high,.68));
      vec2 p=vec2(ray.x-ray.z*.62,ray.y*4.)*4.;
      float haze=noise(p)*.54+noise(p*2.3)*.27+noise(p*5.)*.13+noise(p*12.)*.06;
      col=mix(col,horizon,smoothstep(.42,.79,haze)*.41);
      float sun=max(0.,dot(ray,normalize(vec3(.87,.12,.49))));
      return col+vec3(1.,.67,.32)*(pow(sun,60.)*.4+pow(sun,1000.)*.7);
    }
  `;
  const dome=new T.Mesh(new T.SphereGeometry(390,32,16),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){
      ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:atmosphere+`varying vec3 ray;void main(){
      gl_FragColor=vec4(skyColor(normalize(ray)),1.);
    }`
  }));
  dome.renderOrder=-1;scene.add(dome);
  function curtainWall(distant){
    return new T.ShaderMaterial({
      uniforms,defines:{DISTANT:distant?1:0},
      vertexShader:`varying vec3 world,n,local;
        void main(){
          vec4 pos=instanceMatrix*vec4(position,1.);
          local=pos.xyz;world=(modelMatrix*pos).xyz;
          n=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:atmosphere+`
      varying vec3 world,n,local;
      void main(){
        vec3 eye=normalize(cameraPosition-world);
        vec2 grid=vec2(local.x+local.z,local.y);
        #if DISTANT
          grid*=vec2(1.38,.85);
        #else
          grid*=vec2(2.,.5);
        #endif
        vec2 cell=floor(grid),q=fract(grid);
        float room=hash(floor(cell/vec2(4.,1.)));
        float pane=hash(cell);
        vec3 r=reflect(-eye,n);
        r.y+=(pane-.5)*.013;
        vec3 reflection=skyColor(r);
        float az=atan(r.x,r.z)*18.;
        float roof=hash(vec2(floor(az),.1))*.21-.09;
        float silhouette=1.-smoothstep(roof-.008,roof+.008,r.y);
        reflection=mix(reflection,vec3(.09,.15,.21)+.11*pane,silhouette*.82);
        float face=.58+.42*abs(n.z);
        vec3 glass=reflection*vec3(.68,.85,.96)*face*(.87+.15*pane);
        glass+=vec3(.028,.038,.056)*room;
        float on=smoothstep(.95-dusk*.43,1.-dusk*.43,room);
        vec3 lamp=mix(vec3(1.,.68,.34),vec3(.98,.92,.77),hash(cell+7.));
        float blind=step(.76,pane)*step(.4,q.y);
        float light=on*(.24+.38*pane+.29*step(.82,q.y))*(1.-blind*.7);
        float frame=smoothstep(0.,max(.045,fwidth(grid.x)*.56),min(q.x,1.-q.x));
        float band=smoothstep(.14,.23,q.y)*(1.-smoothstep(.93,1.,q.y));
        vec3 color=mix(glass*.43,glass+lamp*light,frame*band);
        #if DISTANT
          float fog=smoothstep(140.,245.,distance(world,cameraPosition));
          color=mix(color,skyColor(-eye)*.72,.42+.54*fog);
        #endif
        gl_FragColor=vec4(color,1.);
      }`
    });
  }
  const glass=curtainWall(false);
  const trim=standard({metalness:.64,roughness:.25});
  const bronze=new T.MeshBasicMaterial({color:0xffcd89});
"""+s[j:]
s=s.replace('const steel=0xd5dce0','const steel=0xa3a8a8').replace('w=f<13?18:f<21?15:12, d=12','w=f<10?20:f<18?16:12, d=14').replace('const x=(18-w)/2','const x=(20-w)/2-1')
s=s.replace('w+.55,.19,d+.55','w+.24,.095,d+.24').replace('0x243746,x,y+.22,0,w,.26,d','0x243746,x,y+.14,0,w,.18,d')
i=s.index('        for(let j=0;j<length;j++)')
j=s.index('        if(f===12)',i)
s=s[:i]+'''        panel(glass,0xffffff,0,1.11,0,length,1.79,.08);
        for(let j=0;j<=length;j++){
          const major=j===0||j===length||j%4===0;
          panel(trim,major?0xcbb799:0x526777,j-length/2,1,.09,
            major?.105:.038,2,major?.42:.12);
        }
        if([0,9,17,23].includes(f)){
          panel(trim,steel,0,1.87,.22,length+.55,.21,.5);
          panel(bronze,0xffffff,0,1.77,.49,length+.8,.045,.05);
        }
''' +s[j:]
i=s.index('  for(let i=0;i<4;i++)part')
j=s.index('  const district=',i)
s=s[:i]+'''  // Recessed rooftop plant, louvres and illuminated perimeter.
  part(glass,0xffffff,3,53,0,10,2,12,23);
  for(let j=0;j<10;j++)part(trim,steel,3,52+j*.22,0,10.4,.08,12.4,23);
  for(let j=0;j<=24;j++){
    const h=2.6+j*.09;
    for(const side of [-1,1])part(trim,0xcdbda1,-3+j*.5,52+h/2,side*6.94,.088,h,.16,23);
  }
  part(trim,0x293745,0,-.2,0,480,.3,480);
  for(let i=0;i<3;i++)part(trim,0x77797b,0,i*.1,0,35-i,.11,27-i);
  part(glass,0xffffff,-1,2,0,20,4,14);
  part(trim,steel,0,3.1,8,16,.22,5);
  for(let j=0;j<5;j++)part(bronze,0xffffff,0,2.97,7+j*.8,15,.04,.07);
  for(let x=-10;x<=8;x++)part(trim,steel,x,2,7,.09,4,.13);
  const skyline=curtainWall(true);
'''+s[j:]
s=s.replace('for(let i=0;i<31;i++)','for(let i=0;i<65;i++)').replace('1.9+i*.083,r=57+random()*46,h=6+random()*27','2.16+i*.031,r=60+random()*78,h=6+random()*22')
s=s.replace('    for(let j=1;j<h;j+=1.5)part(skylineFrame,0x99aebb,x,j,z,8.1,.17,8.1);','    part(skyline,0xffffff,x,h+.7,z,5,1.45,5);').replace('||material===skylineFrame','')
s=s.replace('part(trees,random()>.5?0x486f53:0x658756,x,2,z,.89,1+random(),.89);','''for(let b=0;b<12;b++)part(trees,random()>.5?0x253d30:0x405239,
      x+random()*1.6-.8,1.7+random()*1.3,z+random()*1.6-.8,.65,.65,.65);''')
s=s.replace('    lights.opacity=.04+dusk*.88;', '    uniforms.dusk.value=dusk;').replace('    district.rotation.y=a;','    district.rotation.y=a;').replace('    renderer.render(scene,camera);','    dome.position.copy(camera.position);\n    renderer.render(scene,camera);')
s=s.replace('    shadow.geometry.dispose();','    dome.geometry.dispose();dome.material.dispose();\n    shadow.geometry.dispose();')
s=s.replace('124+gap*55','115+gap*53').replace('5+intro*23','4+intro*14').replace('11-intro*9','11-intro*8').replace('auth ? .000022 : .000044','auth ? .000016 : .000031').replace('const a=.58','const a=.47')
s=s.replace('dusk:{value:0},bearing:{value:0}','dusk:{value:0}').replace('float dusk,bearing','float dusk')
p.write_text(s,encoding='utf8')
