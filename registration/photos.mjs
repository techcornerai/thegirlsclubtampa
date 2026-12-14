import sharp from 'sharp';
export async function cleanPhoto(buffer,kind){
 if(!Buffer.isBuffer(buffer)||buffer.length>12*1024*1024||!buffer.length)throw Error('size');
 const im=sharp(buffer,{limitInputPixels:50000000,failOn:'error'}),meta=await im.metadata();
 if(!['jpeg','png','webp','heif','avif'].includes(meta.format)||(meta.pages||1)>1)throw Error('format');
 const result=await im.rotate().resize(kind==='avatar'?640:1400,kind==='avatar'?640:1400,{fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:82,mozjpeg:true}).toBuffer();
 if(result.length>2*1024*1024)throw Error('size');return result;
}
