import {$,html,load,action,notice,save} from './tools.js'
import {ocr} from './ocr.js'
html('#work',`<div class="split" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr))">
<div class="panel stack"><div class="between"><h2>Yozuv maydoni</h2><div class="row"><button id="demo" class="light sm">Namuna</button><button id="clear" class="light sm">Tozalash</button></div></div>
<canvas id="paper" aria-label="Barmoq yoki sichqoncha bilan yozing" width="1080" height="224" style="width:100%;touch-action:none;border:1px solid #b5c9c4;border-radius:9px;cursor:crosshair"></canvas>
<div id="paperTools"><button class="light sm" id="undo" disabled>↶ Ortga</button><label>Qalam <input aria-label="Qalam qalinligi" type="range" min="2" max="16" value="6" id="width"></label></div><small>Oq joyga barmoq yoki sichqoncha bilan yozing. Har bir so‘z orasida ozroq joy qoldiring.</small>
<label>Rasm yuklash<input id="file" type="file" accept="image/jpeg,image/png,image/webp"></label>
<div class="row"><button class="light" id="camera">Kamera</button><button class="light" id="stop" hidden>Yopish</button></div>
<video muted playsinline hidden id="cam" style="border-radius:10px"></video>
</div><div class="panel stack"><h2>Matnni tanish</h2>
<label>Model<select id="mode"><option value="line">Qo‘lyozma · TrOCR · bir satr</option><option value="uzb">Bosma · o‘zbek lotin</option><option value="uzb_cyrl">Bosma · o‘zbek kirill</option><option value="rus">Bosma · ruscha</option><option value="eng">Bosma · inglizcha</option></select></label>
<small id="size"></small><button id="read">Matnga aylantirish →</button><div id="msg" class="note" role="status"></div>
<label>Natija · tahrirlash mumkin<textarea id="result" rows="4" placeholder="Matn shu yerda ko‘rinadi"></textarea></label>
<div class="row"><button id="download" class="light">TXT yuklash</button><button class="light" id="copy">Nusxalash</button></div></div></div>`)
const paper=$('#paper'),ctx=paper.getContext('2d',{willReadFrequently:true}),msg=t=>$('#msg').textContent=t
let demo=true,pen=false,stream,model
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
 ctx.putImageData(last,0,0);undo.disabled=!strokes.length;$('#result').value='';msg('')
}
paper.tabIndex=0
paper.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo.click()}}

function blank(w=1080,h=224){
 strokes.length=0;undo.disabled=true;paper.width=w;paper.height=h;ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.lineWidth=6;ctx.strokeStyle='#18282b';ctx.lineCap='round';ctx.lineJoin='round';demo=false;$('#result').value='';msg('');notice('')
}
$('#clear').onclick=()=>blank()
$('#demo').onclick=()=>{blank(1080,150);ctx.font='italic 55px monospace';ctx.fillStyle='#121212';ctx.fillText('Bugun havo juda yaxshi',32,92);demo=true}
$('#demo').click()
function coords(e){
 const scale=Math.min(paper.clientWidth/paper.width,paper.clientHeight/paper.height)
 return [(e.offsetX-(paper.clientWidth-scale*paper.width)/2)/scale,(e.offsetY-(paper.clientHeight-scale*paper.height)/2)/scale]
}
paper.onpointerdown=e=>{if(pen||!e.isPrimary||e.button!==0)return
 if(demo)blank()
 remember();paper.focus({preventScroll:true});paper.setPointerCapture(e.pointerId);pen=true
 $('#result').value='';msg('');ctx.lineWidth=+$('#width').value
 ctx.beginPath();ctx.moveTo(...coords(e));ctx.lineTo(...coords(e));ctx.stroke()}
paper.onpointermove=e=>{if(pen){ctx.lineTo(...coords(e));ctx.stroke()}}
paper.onlostpointercapture=paper.onpointercancel=paper.onpointerup=()=>pen=false
function draw(im,w,h){
 const s=Math.min(1,1900/Math.max(w,h))
 blank(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));ctx.drawImage(im,0,0,paper.width,paper.height)
}
$('#file').onchange=action(async e=>{let f=e.target.files[0];if(!f)return;if(f.size>12e6)throw Error('12 MB gacha rasm tanlang');const im=await createImageBitmap(f);draw(im,im.width,im.height);im.close();e.target.value=''})
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('#camera').textContent='Kamera';$('#stop').hidden=$('#cam').hidden=true}
addEventListener('pagehide',stop);$('#stop').onclick=stop
$('#camera').onclick=action(async()=>{const v=$('#cam');if(stream){draw(v,v.videoWidth,v.videoHeight);stop();return}
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});v.srcObject=stream;await v.play();v.hidden=$('#stop').hidden=false;$('#camera').textContent='Surat olish'})
$('#mode').onchange=()=>$('#size').textContent=$('#mode').value==='line'?'TrOCR · ilk yuklash 393 MB atrofida. Kompyuter tavsiya etiladi. Faqat bitta satrni yaqinroq oling.':'Tesseract · til va brauzerga qarab 5–8 MB.'
$('#mode').onchange()
async function start(){
 const ort=await import('./ort.wasm.min.mjs'),{Tokenizer}=await import('./tokenizers.min.mjs')
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./',location.href).href
 const create=async name=>ort.InferenceSession.create('./'+name+'.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'basic'})
 msg('Tasvir modeli yuklanmoqda · 90 MB')
 const enc=await create('encoder')
 msg('Matn modeli yuklanmoqda · 300 MB')
 const dec=await create('decoder')
 return {ort,enc,dec,tok:new Tokenizer(await load('text.json'),{})}
}
async function line(){
 const w=paper.width,h=paper.height,px=ctx.getImageData(0,0,w,h).data
 let a=w,b=h,c=0,d=0
 for(let i=0;i<w*h;i++)if(px[4*i]+px[4*i+1]+px[4*i+2]<495){let x=i%w,y=Math.floor(i/w);a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
 if(c<=a||d<=b)throw Error('Avval bir satr yozing.')
 const cv=document.createElement('canvas');cv.width=cv.height=384;const g=cv.getContext('2d');g.fillStyle='white';g.fillRect(0,0,384,384)
 g.imageSmoothingQuality='high';g.drawImage(paper,a,b,c-a+1,d-b+1,12,94,360,196)
 const z=g.getImageData(0,0,384,384).data,L=384*384,arr=new Float32Array(3*L)
 for(let i=0;i<L;i++)for(let j=0;j<3;j++)arr[j*L+i]=z[4*i+j]/127.5-1
 const {ort,enc,dec,tok}=await (model??=start().catch(e=>{model=null;throw e}))
 const {states}=await enc.run({pixels:new ort.Tensor('float32',arr,[1,3,384,384])})
 const seq=[2]
 for(let i=0;i<72;i++){
  const {logits}=await dec.run({states,tokens:new ort.Tensor('int64',BigInt64Array.from(seq,BigInt),[1,seq.length])})
  let best=0,v=logits.data
  for(let t=2;t<seq.length;t++)if(seq[t-2]===seq.at(-2)&&seq[t-1]===seq.at(-1))v[seq[t]]=-Infinity
  for(let j=1;j<v.length;j++)if(v[j]>v[best])best=j
  if(best===2)break
  seq.push(best);msg('O‘qilmoqda · '+tok.decode(seq,{skip_special_tokens:true}))
  await new Promise(resolve=>setTimeout(resolve,0))
 }
 return tok.decode(seq,{skip_special_tokens:true}).trim()
}
$('#read').onclick=action(async()=>{
 let mode=$('#mode').value
 $('#result').value='';msg('Model tayyorlanmoqda…')
 try{
  let s=mode==='line'?await line():await ocr(paper,mode,msg)
  $('#result').value=s;msg(s?'Matnni asl rasm bilan solishtiring.':'Matn topilmadi. Yaqinroq rasm tanlang.')
 }catch(e){msg('Model ochilmadi. Bosma matn rejimini ham sinab ko‘ring.');throw e}
})
$('#download').onclick=()=>!$('#result').value.trim()?msg('Avval matnni taning yoki kiriting.'):save('matn.txt',$('#result').value)
$('#copy').onclick=action(async()=>{if(!$('#result').value.trim())return msg('Avval matnni taning yoki kiriting.');await navigator.clipboard.writeText($('#result').value);msg('Nusxalandi.')})
