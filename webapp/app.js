import {$,html,load,action,notice,save} from './tools.js'
import {ocr} from './ocr.js'
import {decodeLine} from './decode-line.mjs'
html('#work',`<div class="split" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr))">
<div class="panel stack"><div class="between"><h2>Yozuv maydoni</h2><div class="row"><button id="demo" class="light sm">Namuna</button><button id="clear" class="light sm">Tozalash</button></div></div>
<canvas id="paper" aria-label="Barmoq yoki sichqoncha bilan yozing" width="1080" height="224" style="width:100%;touch-action:none;border:1px solid #b5c9c4;border-radius:9px;cursor:crosshair"></canvas>
<div id="paperTools"><button class="light sm" id="undo" disabled>↶ Ortga</button><label>Qalam <input aria-label="Qalam qalinligi" type="range" min="2" max="16" value="6" id="width"></label></div><small>Oq joyga barmoq yoki sichqoncha bilan yozing. Har bir so‘z orasida ozroq joy qoldiring.</small>
<label>Rasm yuklash<input id="file" type="file" accept="image/jpeg,image/png,image/webp"></label>
<div class="row"><button class="light" id="camera">Kamera</button><button class="light" id="stop" hidden>Yopish</button></div>
<video muted playsinline hidden id="cam" style="border-radius:10px"></video>
</div><div class="panel stack"><h2>Matnni tanish</h2>
<label>Model<select id="mode"><option value="line">Qo‘lyozma · TrOCR · bir satr</option><option value="uzb">Bosma · o‘zbek lotin</option><option value="uzb_cyrl">Bosma · o‘zbek kirill</option><option value="rus">Bosma · ruscha</option><option value="eng">Bosma · inglizcha</option></select></label>
<small id="size"></small><button id="read">Matnga aylantirish →</button><progress id="modelLoad" aria-label="Model yuklanishi" hidden style="width:100%;accent-color:var(--accent)"></progress><button class="light sm" id="cancelLoad" hidden>Yuklashni to‘xtatish</button><div id="msg" class="note" role="status"></div>
<p id="lineWarning" role="status" hidden class="note"></p>
<label>Natija · tahrirlash mumkin<textarea id="result" rows="4" placeholder="Matn shu yerda ko‘rinadi"></textarea></label>
<div class="row"><button id="download" class="light">TXT yuklash</button><button class="light" id="copy">Nusxalash</button></div></div></div>`)
const paper=$('#paper'),ctx=paper.getContext('2d',{willReadFrequently:true}),msg=t=>$('#msg').textContent=t
let demo=true,activePointer=null,stream,model,revision=0
// Image content can change independently of OCR revision (model changes or pending file decode).
let referenceNeedsReview=false
const referenceReviewMessage='Rasm o‘zgardi. To‘g‘ri matnni yangi rasmga moslab tahrirlang yoki shu matnni tasdiqlang.'
function showReferenceReview(){
 const review=$('#referenceReview'),reuse=$('#referenceReuse')
 if(review)review.hidden=!referenceNeedsReview
 if(reuse)reuse.hidden=!referenceNeedsReview
}
function invalidateImageReference(){
 if($('#qualityScore'))$('#qualityScore').textContent=''
 referenceNeedsReview=Boolean($('#gold')?.value.trim())
 showReferenceReview()
}
function finishStroke(){
 const id=activePointer;activePointer=null
 // Even reference edits made during a stroke precede its final image.
 if(id!==null)invalidateImageReference()
 if(id!==null&&paper.hasPointerCapture?.(id))paper.releasePointerCapture(id)
}
let uploadRequest=0,uploadPending=false
function cancelUpload(){uploadRequest++;uploadPending=false}
const audit=createRecognitionAudit()
const lineWarning=$('#lineWarning')
function resetAudit(){audit.reset();lineWarning.textContent='';lineWarning.hidden=true}
const strokes=[]
const undo=$('#undo')
function remember(){
 if(paper.width*paper.height>1600000&&strokes.length>=2)strokes.shift()
 if(strokes.length>=12)strokes.shift()
 strokes.push(ctx.getImageData(0,0,paper.width,paper.height));undo.disabled=false
}
undo.onclick=()=>{
 const last=strokes.pop()
 if(!last)return
 finishStroke();cancelUpload()
 invalidateImageReference()
revision++;resetAudit();ctx.putImageData(last,0,0);undo.disabled=!strokes.length;$('#result').value='';msg('')
}
paper.tabIndex=0
paper.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo.click()}}

function blank(w=1080,h=224){
 finishStroke();cancelUpload()
 invalidateImageReference()
revision++;resetAudit();strokes.length=0;undo.disabled=true;paper.width=w;paper.height=h;ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.lineWidth=6;ctx.strokeStyle='#18282b';ctx.lineCap='round';ctx.lineJoin='round';demo=false;$('#result').value='';msg('');notice('')
}
$('#clear').onclick=()=>blank()
$('#demo').onclick=()=>{blank(1080,150);ctx.font='italic 55px monospace';ctx.fillStyle='#121212';ctx.fillText('Bugun havo juda yaxshi',32,92);demo=true}
$('#demo').click()
function coords(e){
 const scale=Math.min(paper.clientWidth/paper.width,paper.clientHeight/paper.height)
 return [(e.offsetX-(paper.clientWidth-scale*paper.width)/2)/scale,(e.offsetY-(paper.clientHeight-scale*paper.height)/2)/scale]
}
paper.onpointerdown=e=>{if(activePointer!==null||!e.isPrimary||e.button!==0)return
 if(demo)blank()
 cancelUpload()
 invalidateImageReference()
revision++;resetAudit();remember();paper.focus({preventScroll:true});paper.setPointerCapture(e.pointerId);activePointer=e.pointerId
 $('#result').value='';msg('');ctx.lineWidth=+$('#width').value
 ctx.beginPath();ctx.moveTo(...coords(e));ctx.lineTo(...coords(e));ctx.stroke()}
paper.onpointermove=e=>{if(e.pointerId===activePointer){ctx.lineTo(...coords(e));ctx.stroke()}}
paper.onlostpointercapture=paper.onpointercancel=paper.onpointerup=e=>{if(e.pointerId===activePointer)finishStroke()}
function draw(im,w,h){
 const s=Math.min(1,1900/Math.max(w,h))
 blank(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));ctx.drawImage(im,0,0,paper.width,paper.height)
}
$('#file').onchange=action(async e=>{
 const f=e.target.files[0];if(!f)return
 // Reset immediately so selecting the same file after a failed decode works.
 e.target.value=''
 finishStroke()
 const ticket=++uploadRequest
 uploadPending=true;revision++;resetAudit()
 if($('#qualityScore'))$('#qualityScore').textContent=''
 $('#result').value='';msg('Rasm ochilmoqda…')
 let im,painting=false
 try{
  if(f.size>12e6)throw Error('12 MB gacha rasm tanlang')
  im=await createImageBitmap(f)
  // A newer image selection, clear, drawing, undo or camera capture wins.
  if(ticket!==uploadRequest)return
  painting=true
  draw(im,im.width,im.height)
 }catch(e){
  if(ticket!==uploadRequest&&!painting)return
  msg('Rasm ochilmadi. Boshqa rasm tanlang yoki avvalgi rasmni qayta taniting.')
  throw e
 }finally{
  im?.close()
  if(ticket===uploadRequest)uploadPending=false
 }
})
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('#camera').textContent='Kamera';$('#stop').hidden=$('#cam').hidden=true}
addEventListener('pagehide',stop);$('#stop').onclick=stop
$('#camera').onclick=action(async()=>{const v=$('#cam');if(stream){draw(v,v.videoWidth,v.videoHeight);stop();return}
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});v.srcObject=stream;await v.play();v.hidden=$('#stop').hidden=false;$('#camera').textContent='Surat olish'})
$('#mode').onchange=()=>{revision++;resetAudit();if($('#qualityScore'))$('#qualityScore').textContent='';$('#result').value='';$('#size').textContent=$('#mode').value==='line'?'TrOCR · ilk yuklash 393 MB atrofida. Kompyuter tavsiya etiladi. Faqat bitta satrni yaqinroq oling.':'Tesseract · til va brauzerga qarab 5–8 MB.'}
$('#mode').onchange()
// Page hosts may compress ONNX files. Progress uses decompressed bytes, not Content-Length.
const meter=$('#modelLoad'),cancel=$('#cancelLoad')

import {createRecognitionAudit} from './quality.mjs'
function qualityPanel(){
 const editor=document.getElementById('result')
 const group=document.createElement('details')
 group.id='quality'
 group.innerHTML=`<summary>Aniqlikni tekshirish · CER</summary>
 <p>To‘g‘ri matnni kiriting. CER asl, tahrirlanmagan OCR natijasidan hisoblanadi. Tahrirlar bahoni o‘zgartirmaydi. Kichik qiymat yaxshiroq.</p>
 <label>To‘g‘ri matn<textarea id="gold" maxlength="2200" rows="3"></textarea></label>
 <p id="referenceReview" class="note" role="status" hidden>${referenceReviewMessage}</p>
 <button type="button" class="compact light" id="referenceReuse" hidden>Shu matn yangi rasmga mos</button>
 <label><input type="checkbox" id="normalize" checked> Katta-kichik harf, tinish belgilari va ortiqcha bo‘shliqlarni tenglashtirish</label>
 <p>Normalizatsiya minus, foiz va vaqt ajratgichi kabi belgilarni ham hisobdan chiqarishi mumkin. Belgilar muhim bo‘lsa, katakni olib tashlang va qayta hisoblang (qat’iy CER).</p>
 <div class="hintRow"><button type="button" class="compact" id="qualityRun">Xatoni hisoblash</button><button type="button" class="compact" id="qualityClear">Tozalash</button></div>
 <output id="qualityScore" aria-live="polite"></output>`
 editor.after(group)
 const gold=group.querySelector('#gold'),norm=group.querySelector('#normalize'),out=group.querySelector('output')
 const clear=()=>out.textContent=''
 const acceptReference=()=>{referenceNeedsReview=false;showReferenceReview();clear()}
 gold.addEventListener('input',acceptReference)
 norm.addEventListener('input',clear)
 group.querySelector('#referenceReuse').onclick=acceptReference
 group.querySelector('#qualityClear').onclick=()=>{gold.value='';acceptReference()}
 showReferenceReview()
 group.querySelector('#qualityRun').onclick=()=>{
  try {
   if(audit.available(revision,$('#mode').value)&&referenceNeedsReview)throw Error(referenceReviewMessage)
   const {total,edits,substitutions,deletions,insertions}=audit.score(gold.value,revision,$('#mode').value,norm.checked)
   out.textContent=`${norm.checked?'Normalizatsiyalangan':'Qat’iy'} CER · ${(edits*100/total).toFixed(2)}% · ${edits} ta tahrir / ${total} ta belgi. Almashtirilgan ${substitutions}, tushib qolgan ${deletions}, ortiqcha ${insertions}. Faqat ushbu namuna uchun.${norm.checked?' 0% ham minus, foiz yoki vaqt ajratgichi saqlanganini kafolatlamaydi. Qat’iy CER uchun katakni olib tashlab qayta hisoblang.':''}`
  } catch (err) { out.textContent=err.message }
 }
}
qualityPanel()

let request
cancel.onclick=()=>request?.abort()
async function weights(name,log){
 const url=new URL('./'+name+'.onnx',location.href).href
 const label=name==='encoder'?'1/2 · Tasvir modeli':'2/2 · Matn modeli'
 // The pinned local and CI exports have different encoder sizes.
 const sizes=name==='encoder'?[89653085,89701825]:[299700369]
 const total=Math.max(...sizes)
 let cache
 try{cache=await caches.open('uzbek-handwriting-7a60274-v1')}catch{}
 const hit=await cache?.match(url)
 const controller=new AbortController()
 request=controller
 meter.hidden=false;meter.value=0;meter.max=total;cancel.hidden=false
 const source=hit?'keshdan o‘qilmoqda':'yuklanmoqda'
 log(label+' '+source+'…')
 try{
  const res=hit||await fetch(url,{signal:controller.signal})
  if(!res.ok)throw Error('Yuklashda xato · HTTP '+res.status)
  const bytes=new Uint8Array(total)
  const reader=res.body.getReader()
  controller.signal.addEventListener('abort',()=>reader.cancel().catch(()=>{}),{once:true})
  let n=0,last=0
  for(;;){
   const {value,done}=await reader.read()
   controller.signal.throwIfAborted()
   if(done)break
   if(n+value.length>total)throw Error('Yangi model formati. Sahifani qayta oching.')
   bytes.set(value,n);n+=value.length
   if(performance.now()-last>200||n===total){
    last=performance.now();meter.value=n
    log(label+' '+source+' · '+Math.floor(n*100/total)+'% · '+(n/1e6).toFixed(1)+' / '+Math.round(total/1e6)+' MB')
   }
  }
  if(!sizes.includes(n))throw Error('Fayl to‘liq yuklanmadi. Qayta urinib ko‘ring.')
  if(cache&&!hit){
   cancel.hidden=true;log(label+' · brauzerga saqlanmoqda…')
   try{await cache.put(url,new Response(bytes.subarray(0,n)))}catch{}
  }
  return bytes.subarray(0,n)
 }catch(e){
  if(hit)await cache?.delete(url)
  throw e
 }finally{request=null;meter.hidden=true;cancel.hidden=true}
}
async function start(log){
 const ort=await import('./ort.wasm.min.mjs'),{Tokenizer}=await import('./tokenizers.min.mjs')
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./',location.href).href
 async function create(name){
  const data=await weights(name,log)
  log(name==='encoder'?'Tasvir modeli ochilmoqda…':'Matn modeli ochilmoqda…')
  return ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'basic'})
 }
 const enc=await create('encoder')
 let dec
 try{
  dec=await create('decoder')
  return {ort,enc,dec,tok:new Tokenizer(await load('text.json'),{})}
 }catch(e){
  await enc.release();await dec?.release();throw e
 }
}
async function line(current,log){
 const w=paper.width,h=paper.height,px=ctx.getImageData(0,0,w,h).data
 let a=w,b=h,c=0,d=0
 for(let i=0;i<w*h;i++)if(px[4*i]+px[4*i+1]+px[4*i+2]<495){let x=i%w,y=Math.floor(i/w);a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
 if(c<=a||d<=b)throw Error('Avval bir satr yozing.')
 const cv=document.createElement('canvas');cv.width=cv.height=384;const g=cv.getContext('2d');g.fillStyle='white';g.fillRect(0,0,384,384)
 g.imageSmoothingQuality='high';g.drawImage(paper,a,b,c-a+1,d-b+1,12,94,360,196)
 const z=g.getImageData(0,0,384,384).data,L=384*384,arr=new Float32Array(3*L)
 for(let i=0;i<L;i++)for(let j=0;j<3;j++)arr[j*L+i]=z[4*i+j]/127.5-1
 if(!current())return null
 const loaded=await (model??=start(log).catch(e=>{model=null;throw e}))
 return decodeLine(loaded,arr,current,log)
}
$('#read').onclick=action(async()=>{
 if(uploadPending)return msg('Rasm ochilmoqda. Kuting…')
 if(activePointer!==null)return msg('Avval chizishni tugating, keyin matnni taniting.')
 if($('#qualityScore'))$('#qualityScore').textContent=''
 const mode=$('#mode').value,version=revision
 const current=()=>version===revision&&mode===$('#mode').value
 const log=s=>{if(current())msg(s)}
 resetAudit()
 $('#result').value='';msg('Model tayyorlanmoqda…')
 try{
  const result=mode==='line'?await line(current,log):await ocr(paper,mode,log)
  if(!current()||result===null)return
  const s=mode==='line'?result.text:result
  if(mode==='line'){
   const warnings=[]
   if(!result.complete)warnings.push('72 token chegarasiga yetildi. Satr to‘liq o‘qilmagan bo‘lishi mumkin; qisqaroq bo‘laklarda qayta sinang.')
   if(result.repeatGuardChanged)warnings.push('Takrorlanishni cheklash qoidasida token o‘zgardi. Takroriy so‘zlarni asl rasm bilan tekshiring.')
   lineWarning.textContent=warnings.join(' ');lineWarning.hidden=!warnings.length
  }
  audit.record(s,version,mode);$('#result').value=s;msg(s?'Matnni asl rasm bilan solishtiring.':'Matn topilmadi. Yaqinroq rasm tanlang.')
 }catch(e){if(!current())return;if(e.name==='AbortError'){msg('Yuklash bekor qilindi. Qayta urinib ko‘rishingiz mumkin.');return}msg('Model ochilmadi. Bosma matn rejimini ham sinab ko‘ring.');throw e}
})
$('#download').onclick=()=>!$('#result').value.trim()?msg('Avval matnni taning yoki kiriting.'):save('matn.txt',$('#result').value)
$('#copy').onclick=action(async()=>{if(!$('#result').value.trim())return msg('Avval matnni taning yoki kiriting.');await navigator.clipboard.writeText($('#result').value);msg('Nusxalandi.')})
