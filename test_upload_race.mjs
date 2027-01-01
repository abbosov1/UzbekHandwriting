import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source = Object.fromEntries(['app.js','tools.js','quality.mjs','decode-line.mjs'].map(name=>[name,readFileSync(new URL('./webapp/'+name,import.meta.url),'utf8')]))
const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
let id=0
const originalWarn=console.warn
before(()=>{console.warn=error=>originalWarn(error?.message??String(error))})
after(()=>{console.warn=originalWarn})

// Run the real app's event handlers and real CER/action helpers with a small DOM
// and deferred ImageBitmap decoder. No OCR model inference or browser rendering.
async function fixture(){
 const elements=new Map()
 for(const name of ['work','paper','msg','undo','result','clear','demo','width','file','camera','stop','cam','mode','size','read','modelLoad','cancelLoad','lineWarning','notice','gold','normalize','qualityScore','qualityRun','qualityClear','referenceReview','referenceReuse','download','copy']){
  const el={id:name,tagName:'BUTTON',textContent:'',value:'',hidden:false,disabled:false,listeners:{},addEventListener(kind,handler){(this.listeners[kind]??=[]).push(handler)},input(){for(const handler of this.listeners.input??[])handler()},after(){},focus(){},setPointerCapture(){},click(){return this.onclick?.({currentTarget:this,preventDefault(){}})}}
  elements.set(name,el)
 }
 const el=name=>elements.get(name)
 el('file').tagName='INPUT';el('mode').tagName='SELECT'
 el('mode').value='uzb';el('width').value='6';el('normalize').checked=true
 const paper=el('paper');paper.width=1080;paper.height=224;paper.clientWidth=1080;paper.clientHeight=224
 paper.content=''
 const ctx={fillRect(){paper.content='blank'},fillText(t){paper.content=t},drawImage(im){if(im.name==='paint-fail')throw Error('paint rejected');paper.content=im.name},getImageData(){return {content:paper.content,data:new Uint8ClampedArray(paper.width*paper.height*4)}},putImageData(last){paper.content=last.content},beginPath(){},moveTo(){},lineTo(){},stroke(){paper.content='ink'}}
 paper.getContext=()=>ctx
 globalThis.document={
  querySelector:s=>el(s.slice(1)),
  getElementById:el,
  createElement(name){
   if(name==='canvas')return {getContext:()=>({fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray(384*384*4)}}})}
   return {id:'',innerHTML:'',querySelector:s=>s==='output'?el('qualityScore'):el(s.slice(1))}
  }
 }
 globalThis.addEventListener=()=>{}
 // Recognition is mocked at the engine boundary; the real read handler is used.
 const decodes=new Map()
 globalThis.fakeOCR=async canvas=>'OCR:'+canvas.content
 // Keep the real line preprocessing and decodeLine; inject a scripted ONNX engine only.
 globalThis.fakeNext=(_seq,i)=>i===2?2:10+i
 globalThis.fakeFallback=()=>99
 globalThis.fakeStart=async()=>{
  let index=0
  class Tensor{constructor(_type,data){this.data=data}dispose(){}}
  return {ort:{Tensor},enc:{run:async()=>({states:{dispose(){}}})},dec:{run:async({tokens})=>{
   const data=new Float32Array(110).fill(-10);const i=index++;data[await globalThis.fakeNext(Array.from(tokens.data,Number).slice(1),i)]=10;data[globalThis.fakeFallback(i)]=5
   return {logits:{data,dispose(){}}}
  }},tok:{decode:seq=>seq.slice(1).join(' ')}}
 }
 globalThis.createImageBitmap=file=>new Promise((resolve,reject)=>decodes.set(file.name,{resolve,reject}))
 const app=source['app.js'].replace('start(log).catch','globalThis.fakeStart(log).catch').replace("'./tools.js'",JSON.stringify(dataURL(source['tools.js'])))
  .replace("'./quality.mjs'",JSON.stringify(dataURL(source['quality.mjs'])))
  .replace("'./decode-line.mjs'",JSON.stringify(dataURL(source['decode-line.mjs'])))
  .replace("'./ocr.js'",JSON.stringify(dataURL("export async function ocr(canvas,lang,log){return globalThis.fakeOCR(canvas,lang,log)}")))
 await import(dataURL(app+'\n// fixture '+(++id)))
 const file=el('file')
 function choose(name,size=1){file.files=[{name,size}];file.value=name;return file.onchange({currentTarget:file,target:file,preventDefault(){}})}
 function resolve(name,w=640,h=321){const image={name,width:w,height:h,closed:false,close(){this.closed=true}};decodes.get(name).resolve(image);return image}
 function reject(name){decodes.get(name).reject(new Error('decode rejected'))}
 return {el,paper,choose,resolve,reject,file}
}
test('a newer upload wins even when the older decode finishes last',async()=>{
 const f=await fixture(),a=f.choose('old'),b=f.choose('new')
 const newImage=f.resolve('new',320,123);await b
 assert.equal(f.paper.content,'new')
 assert.equal(f.paper.width,320)
 assert.equal(f.paper.height,123)
 const oldImage=f.resolve('old');await a
 assert.equal(f.paper.content,'new')
 assert.equal(f.paper.width,320);assert.equal(f.paper.height,123)
 assert.equal(newImage.closed,true);assert.equal(oldImage.closed,true)
})
test('clear and fresh drawing cancel pending uploads',async()=>{
 const f=await fixture(),first=f.choose('old')
 f.el('clear').click();f.resolve('old');await first
 assert.equal(f.paper.content,'blank')
 const second=f.choose('older')
 f.paper.onpointerdown({isPrimary:true,button:0,pointerId:1,offsetX:10,offsetY:10})
 f.paper.onpointerup({pointerId:1})
 f.resolve('older');await second
 assert.equal(f.paper.content,'ink')
})
test('pending file clears old OCR and blocks recognition until decoded',async()=>{
 const f=await fixture();await f.el('read').click()
 assert.match(f.el('result').value,/^OCR:/)
 f.el('gold').value=f.el('result').value;f.el('qualityRun').click()
 assert.match(f.el('qualityScore').textContent,/CER/)
 const pending=f.choose('upload')
 assert.equal(f.el('result').value,'')
 assert.equal(f.el('qualityScore').textContent,'')
 f.el('qualityRun').click();assert.match(f.el('qualityScore').textContent,/Avval/)
 await f.el('read').click()
 assert.equal(f.el('result').value,'')
 f.resolve('upload');await pending
 await f.el('read').click()
 assert.equal(f.el('result').value,'OCR:upload')
})
test('stale decode failures are ignored; current failures are shown and retryable',async()=>{
 const f=await fixture(),a=f.choose('bad-old'),b=f.choose('new')
 f.resolve('new');await b
 f.reject('bad-old');await a
 assert.equal(f.el('notice').textContent,'')
 assert.equal(f.paper.content,'new')
 const failed=f.choose('bad-now');f.reject('bad-now');await failed
 assert.match(f.el('notice').textContent,/decode rejected/)
 assert.equal(f.file.value,'')
 const retry=f.choose('bad-now');const image=f.resolve('bad-now');await retry
 assert.equal(f.paper.content,'bad-now');assert.equal(image.closed,true)
 assert.equal(f.el('notice').textContent,'')
})
test('changing OCR language does not discard the selected image; valid upload and recognition unchanged',async()=>{
 const f=await fixture(),pending=f.choose('scan')
 f.el('mode').value='rus';f.el('mode').onchange()
 const im=f.resolve('scan',2200,1100);await pending
 assert.equal(im.closed,true);assert.equal(f.paper.content,'scan')
 assert.equal(f.paper.width,1900);assert.equal(f.paper.height,950)
 await f.el('read').click();assert.equal(f.el('result').value,'OCR:scan')
})

test('an in-flight OCR cannot restore stale text or report stale errors after a new upload',async()=>{
 const f=await fixture()
 let finish
 globalThis.fakeOCR=()=>new Promise(resolve=>{finish=resolve})
 const old=f.el('read').click(),pending=f.choose('scan')
 finish('old text');await old
 assert.equal(f.el('result').value,'')
 assert.match(f.el('msg').textContent,/Rasm ochilmoqda/)
 f.resolve('scan');await pending
 let fail
 globalThis.fakeOCR=()=>new Promise((resolve,reject)=>{fail=reject})
 const oldFailure=f.el('read').click(),newer=f.choose('other')
 f.resolve('other');await newer
 fail(new Error('old inference failed'));await oldFailure
 assert.equal(f.el('notice').textContent,'')
 assert.equal(f.el('result').value,'')
})
test('oversized input does not leave the decoder pending or block a retry',async()=>{
 const f=await fixture();await f.choose('too-large',12000001)
 assert.match(f.el('notice').textContent,/12 MB/)
 assert.equal(f.file.value,'')
 const p=f.choose('legal');f.resolve('legal');await p
 await f.el('read').click()
 assert.equal(f.el('result').value,'OCR:legal')
})

test('current canvas drawing failure still reports an error and releases the bitmap',async()=>{
 const f=await fixture(),pending=f.choose('paint-fail')
 const image=f.resolve('paint-fail');await pending
 assert.equal(image.closed,true)
 assert.match(f.el('notice').textContent,/paint rejected/)
 const retry=f.choose('valid');f.resolve('valid');await retry
 assert.equal(f.paper.content,'valid')
})

test('obsolete recognition progress cannot overwrite the new image status',async()=>{
 const f=await fixture()
 let finish,progress
 globalThis.fakeOCR=(_canvas,_lang,log)=>new Promise(resolve=>{finish=resolve;progress=log})
 const old=f.el('read').click()
 progress('old current progress')
 assert.equal(f.el('msg').textContent,'old current progress')
 const pending=f.choose('scan')
 progress('old stale progress')
 assert.match(f.el('msg').textContent,/Rasm ochilmoqda/)
 finish('old text');await old
 f.resolve('scan');await pending
 assert.equal(f.el('result').value,'')
})

test('handwriting read handler exposes cap and repeat status, retains raw OCR and clears on new mode',async()=>{
 const f=await fixture()
 f.el('mode').value='line';f.el('mode').onchange()
 globalThis.fakeNext=(_seq,i)=>[10,11,12][i%3]
 globalThis.fakeFallback=i=>i+30
 await f.el('read').click()
 assert.equal(f.el('result').value.split(' ').length,72)
 assert.equal(f.el('lineWarning').hidden,false)
 assert.match(f.el('lineWarning').textContent,/72 token/)
 assert.match(f.el('lineWarning').textContent,/Takrorlanishni/)
 f.el('gold').value=f.el('result').value
 f.el('qualityRun').click();assert.match(f.el('qualityScore').textContent,/CER · 0.00%/)
 f.el('mode').value='eng';f.el('mode').onchange()
 assert.equal(f.el('lineWarning').hidden,true)
 assert.equal(f.el('lineWarning').textContent,'')
 await f.el('read').click()
 assert.equal(f.el('result').value,'OCR:Bugun havo juda yaxshi')
 assert.equal(f.el('lineWarning').hidden,true)
})

test('normal complete handwriting remains unflagged; stale handwriting inference cannot set warning',async()=>{
 const f=await fixture()
 f.el('mode').value='line';f.el('mode').onchange()
 await f.el('read').click()
 assert.equal(f.el('result').value,'10 11')
 assert.equal(f.el('lineWarning').hidden,true)
 let release,entered
 const ready=new Promise(resolve=>{entered=resolve})
 globalThis.fakeNext=()=>new Promise(resolve=>{release=resolve;entered()})
 const pending=f.el('read').click()
 await ready
 f.el('clear').click()
 release(10);await pending
 assert.equal(f.el('lineWarning').hidden,true)
 assert.equal(f.el('result').value,'')
})

test('a completed but guard-altered handwriting line shows only repeat caution',async()=>{
 const f=await fixture()
 f.el('mode').value='line';f.el('mode').onchange()
 const sequence=[10,11,12,13,10,11,12,2]
 globalThis.fakeNext=(_seq,i)=>sequence[i]
 await f.el('read').click()
 assert.equal(f.el('result').value,'10 11 12 13 10 11 99')
 assert.match(f.el('lineWarning').textContent,/Takrorlanishni/)
 assert.doesNotMatch(f.el('lineWarning').textContent,/72 token/)
})

test('CER mode and notation caveat reflect raw OCR, preserve counts and invalidate on change',async()=>{
 const f=await fixture()
 const pairs=[
  ['−4,5%','4,5',0,2,3,5],['14:05','14 05',0,1,5,5],['2%','2',0,1,1,2],
  ['o‘t',"o't",0,1,3,3],['o‘t','ot',1,1,3,3],['Қўлёзма','Кулёзма',2,2,7,7],
  ['abc','',3,3,3,3]
 ]
 for(const [ref,pred,n,s,nt,st] of pairs){
  globalThis.fakeOCR=async()=>pred
  await f.el('read').click()
  f.el('result').value=ref // editing cannot improve the raw OCR score
  f.el('gold').value=ref
  f.el('normalize').checked=true
  f.el('qualityRun').click()
  const normalized=f.el('qualityScore').textContent
  assert.ok(normalized.startsWith('Normalizatsiyalangan CER ·'))
  assert.ok(normalized.includes(n+' ta tahrir / '+nt+' ta belgi'))
  assert.match(normalized,/minus, foiz yoki vaqt ajratgichi/)
  f.el('normalize').checked=false
  f.el('qualityRun').click()
  const strict=f.el('qualityScore').textContent
  assert.ok(strict.startsWith('Qat’iy CER ·'))
  assert.ok(strict.includes(s+' ta tahrir / '+st+' ta belgi'))
  assert.doesNotMatch(strict,/kafolatlamaydi/)
 }
 f.el('qualityClear').click()
 assert.equal(f.el('qualityScore').textContent,'')
 f.el('qualityRun').click();assert.match(f.el('qualityScore').textContent,/To‘g‘ri matn kerak/)
 f.el('gold').value='abc';f.el('qualityRun').click()
 f.el('mode').value='rus';f.el('mode').onchange()
 assert.equal(f.el('qualityScore').textContent,'')
 f.el('qualityRun').click();assert.match(f.el('qualityScore').textContent,/Avval/)
 globalThis.fakeOCR=async()=>{throw Error('fixture OCR failure')}
 await f.el('read').click()
 f.el('qualityRun').click();assert.match(f.el('qualityScore').textContent,/Avval/)
})


test('CER reference belongs to the current image, not the last OCR revision',async()=>{
 const f=await fixture()
 const reference=text=>{f.el('gold').value=text;f.el('gold').input()}
 const score=()=>{f.el('qualityRun').click();return f.el('qualityScore').textContent}
 const choose=async name=>{const p=f.choose(name);f.resolve(name);await p}
 const read=async s=>{globalThis.fakeOCR=async()=>s;await f.el('read').click()}
 const review=()=>{assert.equal(f.el('referenceReview').hidden,false);assert.equal(f.el('referenceReuse').hidden,false);assert.match(score(),/Rasm o‘zgardi/);assert.doesNotMatch(f.el('qualityScore').textContent,/CER ·/)}
 await choose('Bugun');await read('Bugun');reference('Bugun');assert.match(score(),/CER · 0.00%/)
 await choose('Salom');assert.equal(f.el('gold').value,'Bugun');assert.equal(f.el('qualityScore').textContent,'')
 await read('Salom');review()
 await read('Bugun');review()
 reference('Salom')
 assert.equal(f.el('referenceReview').hidden,true)
 f.el('result').value='Salom';assert.match(score(),/CER · 100.00%/)
 await read('Salom');assert.match(score(),/CER · 0.00%/)
 f.el('mode').value='rus';f.el('mode').onchange();await read('Salom');assert.match(score(),/CER · 0.00%/)
 f.el('normalize').checked=false;f.el('normalize').input();assert.match(score(),/Qat’iy CER · 0.00%/)
 const failed=f.choose('bad');reference('Salom');f.reject('bad');await failed
 await read('Salom');assert.equal(f.el('referenceReview').hidden,true);assert.match(score(),/CER · 0.00%/)
 // Gold edited while file decode is pending must not be certified for replacement pixels.
 const pending=f.choose('replacement');reference('Salom');f.resolve('replacement');await pending
 await read('Salom');review()
 f.el('referenceReuse').click();assert.equal(f.el('referenceReuse').hidden,true);assert.equal(f.el('qualityScore').textContent,'');assert.match(score(),/CER · 0.00%/)
 // Superseded decoder cannot invalidate the confirmed newer reference.
 const obsolete=f.choose('obsolete'),latest=f.choose('latest')
 f.resolve('latest');await latest;reference('Salom');f.resolve('obsolete');await obsolete
 await read('Salom');assert.match(score(),/CER · 0.00%/)
 f.el('demo').click();await read('Bugun havo juda yaxshi');review()
 f.el('qualityClear').click();assert.equal(f.el('referenceReview').hidden,true);assert.equal(f.el('gold').value,'');assert.match(score(),/To‘g‘ri matn kerak/)
 f.el('clear').click();await read('');assert.equal(f.el('referenceReview').hidden,true);assert.match(score(),/To‘g‘ri matn kerak/)
})
test('a drawing and undo invalidate the old gold, including edits during a stroke',async()=>{
 const f=await fixture()
 const reference=text=>{f.el('gold').value=text;f.el('gold').input()}
 const score=()=>{f.el('qualityRun').click();return f.el('qualityScore').textContent}
 f.el('clear').click()
 reference('Bugun')
 f.paper.onpointerdown({isPrimary:true,button:0,pointerId:1,offsetX:30,offsetY:20})
 assert.equal(f.el('referenceReview').hidden,false)
 reference('Salom')
 f.paper.onpointermove({pointerId:1,offsetX:80,offsetY:35})
 f.paper.onpointerup({pointerId:1})
 globalThis.fakeOCR=async()=> 'Salom';await f.el('read').click()
 assert.match(score(),/Rasm o‘zgardi/)
 f.el('referenceReuse').click();assert.match(score(),/CER · 0.00%/)
 f.el('undo').click();await f.el('read').click();assert.match(score(),/Rasm o‘zgardi/)
})
