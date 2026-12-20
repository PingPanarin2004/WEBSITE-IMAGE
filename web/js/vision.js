// Local exemplar classifier. Only compact descriptors are retained after explicit corrections.
export async function describe(file){
  const bitmap=await createImageBitmap(file,{resizeWidth:160,resizeHeight:128,resizeQuality:'high'});
  const canvas=document.createElement('canvas');
  canvas.width=160;canvas.height=128;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  try{ctx.drawImage(bitmap,0,0,160,128)}finally{bitmap.close()}
  const pixels=ctx.getImageData(0,0,160,128).data;
  const hist=new Float32Array(16),tiles=new Float32Array(16);
  let flat=0,edges=0,axis=0,dark=0,sat=0,green=0;
  const light=i=>.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];
  const n=159*127;
  for(let y=0;y<127;y++)for(let x=0;x<159;x++){
    const i=(y*160+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2],l=light(i);
    const dx=Math.abs(l-light(i+4)),dy=Math.abs(l-light(i+640));
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    flat+=dx<1;dark+=l<60;sat+=(hi-lo)/(hi||1);green+=g>r+18&&g>b+4;
    hist[Math.min(7,Math.floor(l/32))]++;
    hist[8+(hi-lo<12?0:hi===r?1:hi===g?2:3)]++;
    tiles[(y>>5)*4+(x/40|0)]+=l/255;
    if(dx+dy>32){edges++;axis+=Math.min(dx,dy)<4}
    hist[12+Math.min(3,Math.floor((dx+dy)/12))]++;
  }
  return [flat/n,dark/n,sat/n,edges/n,axis/(edges||1),green/n,
    ...Array.from(hist,x=>x/n),...Array.from(tiles,x=>x/1280)].map(x=>+x.toFixed(4));
}
const key=id=>'photosort.vision.v1.'+id;
function learned(id){
  try{
    const rows=JSON.parse(localStorage.getItem(key(id))||'[]');
    return rows.filter(r=>Array.isArray(r?.vector)&&r.vector.length===38&&r.vector.every(Number.isFinite));
  }catch{return []}
}
export function exampleCount(id,category){
  return learned(id).filter(row=>row.category===category).length;
}
export function teach(id,category,vector){
  const rows=learned(id).filter(r=>r.vector.join()!==vector.join());
  rows.push({category,vector});
  localStorage.setItem(key(id),JSON.stringify(rows.slice(-120)));
}
export function remember(id,item){
  if(!item.confirmed||!item.ai?.features)return;
  try{teach(id,item.category,item.ai.features)}catch{}
}
let seed;
export async function analyze(file,id){
  const features=await describe(file);
  const [flat,dark,sat,edges,axis,green]=features;
  const labels=['Graphic','IVIVA','Onsite'];
  seed??=fetch(new URL('./vision-seed.json',import.meta.url)).then(r=>r.json()).catch(()=>[]);
  // Gaussian nearest exemplars, with a texture-based prior for unfamiliar layouts.
  const ranks=labels.map(category=>({category,distance:Infinity}));
  const custom=learned(id);
  const examples=[...custom,...(await seed).filter(row=>!custom.some(r=>r.vector.join()===row.vector.join()))];
  let best=Infinity;
  for(const row of examples){
    const rank=ranks.find(r=>r.category===row.category);
    if(!rank||row.vector?.length!==features.length)continue;
    const d=features.reduce((sum,v,i)=>sum+(v-row.vector[i])**2*(i<6?2:i<22?.6:.24),0);
    best=Math.min(best,d);
    rank.distance=Math.min(rank.distance,d);
  }
  // Narrow the similarity kernel near a known image. Broaden it for new layouts.
  for(const rank of ranks)rank.weight=Math.exp(-rank.distance/(.012+best*.65));
  const [graphic,iviva,site]=ranks;
  const screen=flat>.55||axis>.53;
  const prior=Math.min(1,best*10);
  graphic.weight+=.018+(edges>.07&&axis>.38 ? .12*prior : 0);
  iviva.weight+=.018+(screen&&(green>.01||dark>.46&&sat<.18) ? .14*prior : 0);
  site.weight+=.018+(!screen&&axis<.38 ? .14*prior : 0);
  ranks.sort((a,b)=>b.weight-a.weight);
  const score=ranks[0].weight/ranks.reduce((s,r)=>s+r.weight,0);
  const uncertain=best>.12||score<.7;
  return {category:ranks[0].category,score,uncertain,features};
}
