const {chromium}=require(process.env.PW),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage();await p.goto('http://localhost/photosort/#/privacy');
const rows=[];
for(const [name,category] of Object.entries({graphic:'Graphic',iviva:'IVIVA',onsite:'Onsite',relay:'Onsite'})){
const vector=await p.evaluate(async data=>(await import('./js/vision.js')).describe(await (await fetch(data)).blob()),'data:image/jpeg;base64,'+fs.readFileSync('samples/'+name+'.jpg').toString('base64'));
rows.push({category,vector});console.log(name,vector.slice(0,6))}
fs.writeFileSync('web/js/vision-seed.json',JSON.stringify(rows));
}finally{await b.close()}})()
