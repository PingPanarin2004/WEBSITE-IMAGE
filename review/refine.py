from pathlib import Path
p=Path('web/js/atrium.js')
s=p.read_text(encoding='utf-8-sig').replace('  for(let i=0;i<38;i++){','''  const skyline=standard({roughness:.82}), skylineFrame=standard({roughness:.64});
  const district=new T.Group();
  scene.add(district);
  for(let i=0;i<31;i++){''').replace('i*2.4,r=72+random()*48','1.9+i*.083,r=57+random()*46').replace('part(trim,0x98adbb,r*Math.sin(a),h/2,r*Math.cos(a),9,h,10);','''const x=r*Math.sin(a),z=r*Math.cos(a);
    part(skyline,0x607d90,x,h/2,z,8,h,8);
    for(let j=1;j<h;j+=1.5)part(skylineFrame,0x99aebb,x,j,z,8.1,.17,8.1);''').replace('    scene.add(mesh);','''    if(material===skyline||material===skylineFrame)district.add(mesh);
    else scene.add(mesh);''').replace('  const reduced=', '''  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const brush=shade.getContext('2d'),falloff=brush.createRadialGradient(64,64,10,64,64,64);
  falloff.addColorStop(0,'#071223bb');falloff.addColorStop(1,'#07122300');
  brush.fillStyle=falloff;brush.fillRect(0,0,128,128);
  const shadowMap=new T.CanvasTexture(shade);
  const shadow=new T.Mesh(new T.PlaneGeometry(37,28),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
  shadow.position.set(2,.3,-1);shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const reduced=''').replace('const radius=(108','district.rotation.y=a;\n    const radius=(118').replace('scene.children.forEach(child=>child.dispose?.());','scene.traverse(child=>child.dispose?.());\n    shadow.geometry.dispose();shadow.material.dispose();shadowMap.dispose();').replace('camera.position.set(Math.sin(a)*radius,5+intro*30','camera.position.set(Math.sin(a)*radius,5+intro*22').replace('    renderer.setSize(w,h,false);','    renderer.setSize(w,h,false);').replace('const w=host.clientWidth,h=host.clientHeight;', 'const w=canvas.clientWidth,h=canvas.clientHeight;')
p.write_text(s,encoding='utf8')
