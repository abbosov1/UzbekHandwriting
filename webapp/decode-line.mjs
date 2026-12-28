// The UI can invalidate an OCR run while ONNX is awaiting its current operation.
export async function decodeLine({ort,enc,dec,tok}, arr, current, log, yieldStep=()=>new Promise(resolve=>setTimeout(resolve,0))) {
 if(!current())return null
 let states
 try {
  const pixels=new ort.Tensor('float32',arr,[1,3,384,384])
  try{({states}=await enc.run({pixels}))}finally{pixels.dispose()}
  if(!current())return null
  const seq=[2]
  let complete=false,repeatGuardChanged=false
  for(let i=0;i<72&&current();i++){
   const tokens=new ort.Tensor('int64',BigInt64Array.from(seq,BigInt),[1,seq.length])
   let logits,best=0
   try{
    ({logits}=await dec.run({states,tokens}))
    if(!current())return null
    const v=logits.data
    let rawBest=0
    for(let j=1;j<v.length;j++)if(v[j]>v[rawBest])rawBest=j
    for(let t=2;t<seq.length;t++)if(seq[t-2]===seq.at(-2)&&seq[t-1]===seq.at(-1))v[seq[t]]=-Infinity
    for(let j=1;j<v.length;j++)if(v[j]>v[best])best=j
    repeatGuardChanged ||= best!==rawBest
   }finally{logits?.dispose();tokens.dispose()}
   if(best===2){complete=true;break}
   seq.push(best);log('O‘qilmoqda · '+tok.decode(seq,{skip_special_tokens:true}))
   await yieldStep()
  }
  return current()?{text:tok.decode(seq,{skip_special_tokens:true}).trim(),complete,repeatGuardChanged}:null
 }finally{states?.dispose()}
}
