/** Reads an image file as base64 without the data URL prefix. */
export async function fileToBase64(file:File){
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).replace(/^data:[^,]*,/,""));
    reader.onerror=()=>reject(new Error("Could not read the photo."));
    reader.readAsDataURL(file);
  });
}
export async function preparePhoto(file:File){
  if(!file.size||file.size>30*1024*1024)throw Error("Choose a photo under 30 MB.");
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    img.src=url;
    await img.decode().catch(()=>{throw Error("Cannot read this image. Try a JPG or a cropped screenshot.")});
    const scale=Math.min(1,2000/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");
    if(!ctx)throw Error("Try a smaller picture.");
    ctx.fillStyle="white";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.9));
    if(!blob)throw Error("Try a smaller picture.");
    return new File([blob],(file.name.replace(/\.[^.]+$/,"")||"photo")+".jpg",{type:"image/jpeg"});
  }finally{URL.revokeObjectURL(url)}
}
