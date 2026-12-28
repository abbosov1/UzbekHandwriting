let engine, prior, progress=()=>{}
export async function ocr(canvas,lang='uzb',log=()=>{}){
 // Worker logger lives longer than one recognition. Route through the current run.
 progress=log
 try{
  if(prior!==lang&&engine){await engine.terminate();engine=null}
  if(!engine){
   const path=new URL('./',location.href).href
   engine=await Tesseract.createWorker(lang,1,{workerPath:path+'worker.min.js',langPath:path.slice(0,-1),corePath:path,logger:e=>progress(e.status+' · '+Math.round(100*e.progress||0)+'%'),errorHandler:e=>console.warn(e)})
   prior=lang
  }
  return (await engine.recognize(canvas)).data.text.trim()
 }finally{progress=()=>{}}
}
