const MB=1024*1024;
const image=/\.(?:jpe?g|png|heic)$/i;
const crcTable=Array.from({length:256},(_,x)=>{
  for(let i=0;i<8;i++)x=x&1?0xedb88320^(x>>>1):x>>>1;
  return x;
});
function unpack(entry,remaining,signal){
  return new Promise((resolve,reject)=>{
    const stream=entry.internalStream('uint8array'),chunks=[];
    let bytes=0,crc=-1;
    stream.on('data',chunk=>{
      bytes+=chunk.length;
      if(signal.aborted||bytes>remaining||bytes>=40*MB){
        stream.pause();reject(Error('size'));return;
      }
      for(const b of chunk)crc=crcTable[(crc^b)&255]^(crc>>>8);
      chunks.push(chunk);
    }).on('error',reject).on('end',()=>{
      const name=entry.name.split('/').pop();
      if(!bytes||bytes!==entry._data.uncompressedSize||(crc^-1)!==entry._data.crc32)return reject(Error('corrupt'));
      const type=/png$/i.test(name)?'image/png':/heic$/i.test(name)?'image/heic':'image/jpeg';
      resolve(new File(chunks,name,{type}));
    }).resume();
  });
}
export async function expand(files,signal,report){
  const images=[],skipped=[];
  let remaining=256*MB;
  function accept(file,path){
    if(!image.test(file.name)||!file.size||file.size>=40*MB||file.size>remaining||images.length>=500){
      skipped.push(path);return;
    }
    remaining-=file.size;
    images.push({file,path});
  }
  for(const source of files){
    signal.throwIfAborted();
    if(!/\.zip$/i.test(source.name)){accept(source,source.webkitRelativePath||source.name);continue}
    report(source.name);
    try{
      if(source.size>256*MB)throw Error('size');
      await import('../vendor/jszip.min.js');
      const zip=await window.JSZip.loadAsync(source,{createFolders:false});
      const entries=Object.values(zip.files);
      if(entries.length>3000)throw Error('size');
      const before=images.length;
      for(const entry of entries){
        signal.throwIfAborted();
        const path=entry.name;
        if(entry.dir||!image.test(path)||/(^|\/)(__MACOSX|\._)/.test(path))continue;
        if(images.length>=500||entry._data.uncompressedSize>remaining||entry._data.uncompressedSize>=40*MB||
           path.length>1024||/(^|[\\/])\.\.([\\/]|$)|^([\\/]|[a-z]:)|[\\\x00-\x1f]/i.test(entry.unsafeOriginalName||path)){
          skipped.push(path);continue;
        }
        const file=await unpack(entry,remaining,signal);
        accept(file,path);
      }
      if(images.length===before)skipped.push(source.name);
    }catch(e){
      signal.throwIfAborted();
      skipped.push(source.name);
    }
  }
  return {images,skipped};
}
