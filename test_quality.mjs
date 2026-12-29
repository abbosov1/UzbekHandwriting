import {test} from 'node:test'
import assert from 'node:assert/strict'
import {measure} from './webapp/quality.mjs'

test('Uzbek letters are distinct across equivalent apostrophe shapes',()=>{
  assert.equal(measure("O‘zbek, G‘isht!", "o'zbek gʻisht").edits,0)
  assert.equal(measure('o‘t','ot').edits,1)
  assert.equal(measure('bog‘','bog').edits,1)
  assert.equal(measure('ma’no','mano').edits,1)
  assert.equal(measure('O‘t','o‘t',false).edits,1)
})
test('Loss, extra text, replacement and empty reference',()=>{
  assert.deepEqual(measure('abc',''),{edits:3,total:3,substitutions:0,deletions:3,insertions:0})
  assert.equal(measure('abc','ac').deletions,1)
  assert.equal(measure('ac','abc').insertions,1)
  assert.equal(measure('abc','adc').substitutions,1)
  assert.throws(()=>measure('...','abc'))
  assert.throws(()=>measure('a '.repeat(3000),'b '.repeat(3000)))
})

import {createRecognitionAudit} from './webapp/quality.mjs'
import {evaluateWriterSplit} from './evaluate_handwriting.mjs'

test('CER reflects raw model output even after correcting the editable transcript',()=>{
 const audit=createRecognitionAudit(); audit.record('ot',1,'line')
 assert.equal(measure('o‘t','o‘t').edits,0)
 assert.equal(audit.score('o‘t',1,'line').edits,1)
 audit.record('',2,'line')
 assert.equal(audit.score('abc',2,'line').deletions,3)
 assert.throws(()=>audit.score('abc',3,'line'))
 assert.throws(()=>audit.score('abc',2,'uzb'))
 audit.reset()
 assert.throws(()=>audit.score('abc',2,'line'))
})
test('writer split aggregate and guards (invented metadata only, not OCR performance)',()=>{
 const tr={id:'1',writer_id:'A',split:'train'}
 const a={id:'2',writer_id:'B',split:'test',kind:'handwritten',reference_verified:true,license_or_consent:'fixture only',reference:'abcd',prediction:'abc'}
 const b={...a,id:'3',writer_id:'C',reference:'ab',prediction:'ab'}
 const result=evaluateWriterSplit([tr,a,b])
 assert.equal(result.micro_cer,1/6)
 assert.equal(result.median_writer_cer,0.125)
 assert.equal(result.upstream_training_overlap,'not established')
 assert.throws(()=>evaluateWriterSplit([tr,{...a,writer_id:'A'}]))
 assert.throws(()=>evaluateWriterSplit([tr,a,{...b,id:'2'}]))
 assert.throws(()=>evaluateWriterSplit([tr,{...a,kind:'synthetic'}]))
 assert.throws(()=>evaluateWriterSplit([tr,{...a,license_or_consent:''}]))
 assert.throws(()=>evaluateWriterSplit([a]))
})

import {decodeLine} from './webapp/decode-line.mjs'

function decoderFixture(staleAt,failAt){
 let current=true,calls=0
 const released=[],logs=[]
 class Tensor {
  constructor(type){this.type=type}
  dispose(){released.push(this.type)}
 }
 const m={
  ort:{Tensor},
  enc:{run:async()=>{if(staleAt==='encoder')current=false;return {states:{dispose(){released.push('states')}}}}},
  dec:{run:async()=>{
   calls++
   if(failAt===calls)throw Error('fixture decoder failure')
   if(staleAt==='decoder')current=false
   const data=new Float32Array(8);data[calls===3?2:3+calls]=9
   return {logits:{data,dispose(){released.push('logits')}}}
  }},
  tok:{decode:seq=>seq.slice(1).join(' ')}
 }
 const run=()=>decodeLine(m,new Float32Array(3*384*384),()=>current,s=>logs.push(s),async()=>{if(staleAt==='yield')current=false})
 return {run,released,logs,calls:()=>calls}
}

test('current TrOCR run retains greedy output and releases all per-run tensors',async()=>{
 const f=decoderFixture()
 assert.deepEqual(await f.run(),{text:'4 5',complete:true,repeatGuardChanged:false})
 assert.equal(f.calls(),3)
 assert.deepEqual(f.logs,['O‘qilmoqda · 4','O‘qilmoqda · 4 5'])
 assert.deepEqual(f.released,['float32','logits','int64','logits','int64','logits','int64','states'])
})
test('obsolete TrOCR run stops after a yield without publishing later tokens',async()=>{
 const f=decoderFixture('yield')
 assert.equal(await f.run(),null)
 assert.equal(f.calls(),1)
 assert.deepEqual(f.logs,['O‘qilmoqda · 4'])
 assert.deepEqual(f.released,['float32','logits','int64','states'])
})
test('obsolete TrOCR run after in-flight encoder or decoder releases tensors without publishing',async()=>{
 const enc=decoderFixture('encoder')
 assert.equal(await enc.run(),null)
 assert.equal(enc.calls(),0)
 assert.deepEqual(enc.logs,[])
 assert.deepEqual(enc.released,['float32','states'])
 const dec=decoderFixture('decoder')
 assert.equal(await dec.run(),null)
 assert.equal(dec.calls(),1)
 assert.deepEqual(dec.logs,[])
 assert.deepEqual(dec.released,['float32','logits','int64','states'])
})
test('TrOCR decoder failure releases input and encoder state',async()=>{
 const f=decoderFixture(undefined,2)
 await assert.rejects(f.run(),/fixture decoder failure/)
 assert.equal(f.calls(),2)
 assert.deepEqual(f.released,['float32','logits','int64','int64','states'])
})

test('Tesseract cached worker routes progress only to the current recognition',async()=>{
 const source=await import('./webapp/ocr.js')
 const previousTesseract=globalThis.Tesseract, previousLocation=globalThis.location
 const first=[],second=[]
 let workers=0,steps=0
 try{
  globalThis.location={href:'https://example.invalid/'}
  globalThis.Tesseract={createWorker:async(_lang,_oem,opts)=>{
   workers++
   opts.logger({status:'load',progress:1})
   return {recognize:async()=>{
    opts.logger({status:'recognize',progress:++steps/2})
    return {data:{text:' synthetic '}}
   }}
  }}
  assert.equal(await source.ocr({},'uzb',s=>first.push(s)),'synthetic')
  assert.equal(await source.ocr({},'uzb',s=>second.push(s)),'synthetic')
  assert.equal(workers,1)
  assert.deepEqual(first,['load · 100%','recognize · 50%'])
  assert.deepEqual(second,['recognize · 100%'])
 }finally{
  if(previousTesseract===undefined)delete globalThis.Tesseract
  else globalThis.Tesseract=previousTesseract
  if(previousLocation===undefined)delete globalThis.location
  else globalThis.location=previousLocation
 }
})

// Scripted logits test decoding behavior, not handwritten recognition accuracy.
function scriptedDecoder(next, fallback=()=>99){
 let calls=0
 const released=[]
 class Tensor{
  constructor(type,data){this.type=type;this.data=data}
  dispose(){released.push(this.type)}
 }
 const model={
  ort:{Tensor},
  enc:{run:async()=>({states:{dispose(){released.push('states')}}})},
  dec:{run:async({tokens})=>{
   const prefix=Array.from(tokens.data,Number).slice(1),i=calls++
   const data=new Float32Array(110).fill(-10)
   data[next(prefix,i)]=10
   data[fallback(i)]=5
   return {logits:{data,dispose(){released.push('logits')}}}
  }},
  tok:{decode:seq=>seq.slice(1).join(' ')}
 }
 return {run:()=>decodeLine(model,new Float32Array(3*384*384),()=>true,()=>{},async()=>{}),calls:()=>calls,released}
}

test('finite repeated trigram: preserve previous guarded output but identify intervention',async()=>{
 const sequence=[10,11,12,13,10,11,12,2]
 const f=scriptedDecoder((_prefix,i)=>sequence[i])
 assert.deepEqual(await f.run(),{text:'10 11 12 13 10 11 99',complete:true,repeatGuardChanged:true})
 assert.equal(f.calls(),8)
})

test('unmasked EOS on the final legal step is complete; a no-EOS cap is not',async()=>{
 const complete=scriptedDecoder((_prefix,i)=>i===71?2:i+10)
 const truncated=scriptedDecoder((_prefix,i)=>i+10)
 assert.deepEqual(await complete.run(),{text:Array.from({length:71},(_,i)=>i+10).join(' '),complete:true,repeatGuardChanged:false})
 assert.deepEqual(await truncated.run(),{text:Array.from({length:72},(_,i)=>i+10).join(' '),complete:false,repeatGuardChanged:false})
 assert.equal(complete.calls(),72)
 assert.equal(truncated.calls(),72)
 assert.equal(truncated.released.filter(type=>type==='int64').length,72)
 assert.equal(truncated.released.filter(type=>type==='logits').length,72)
 assert.equal(truncated.released.at(-1),'states')
})

test('model looping gets bounded and flagged instead of a silent final result',async()=>{
 const f=scriptedDecoder((_prefix,i)=>[10,11,12][i%3],i=>i+30)
 const result=await f.run()
 assert.equal(result.complete,false)
 assert.equal(result.repeatGuardChanged,true)
 assert.equal(result.text.split(' ').length,72)
 assert.equal(f.calls(),72)
})

test('a previously seen pair with different next token is not falsely flagged',async()=>{
 const sequence=[10,11,12,13,10,11,14,2]
 const f=scriptedDecoder((_prefix,i)=>sequence[i])
 assert.deepEqual(await f.run(),{text:'10 11 12 13 10 11 14',complete:true,repeatGuardChanged:false})
})

test('early EOS with empty output is complete without a repeat warning',async()=>{
 const f=scriptedDecoder(()=>2)
 assert.deepEqual(await f.run(),{text:'',complete:true,repeatGuardChanged:false})
 assert.equal(f.calls(),1)
})

import {evaluateExternal} from './evaluate_handwriting.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

const extRow={id:'B',writer_id:'w1',split:'test',kind:'handwritten',reference_verified:true,
 license_or_consent:'invented fixture',reference:'o‘t',prediction:"o't",prediction_unedited:true,script:'latin'}
const external=rows=>({mode:'external',source_record:'fictional collection record',
 model_revision:'a'.repeat(40),collection_independence_attested:true,rows})

test('manifest fails closed for whitespace, control characters and duplicate pseudonyms',()=>{
 const train={id:'A',writer_id:'w1',split:'train'}
 assert.throws(()=>evaluateWriterSplit([train,{...extRow,writer_id:'w1 '}]),/noncanonical/)
 assert.throws(()=>evaluateWriterSplit([{...train,writer_id:'w2'},extRow,{...extRow,id:'B '}]),/noncanonical/)
 for(const writer_id of [' w1','w1\n','w1\u200B','w1 w2',''])assert.throws(()=>evaluateWriterSplit([train,{...extRow,writer_id}]),/noncanonical/)
 assert.throws(()=>evaluateWriterSplit([train,extRow]),/overlap/)
})

test('external-only mode scores identical raw inputs in both named protocols',()=>{
 const blank={...extRow,id:'C',writer_id:'w2',script:'cyrillic',reference:'абв',prediction:''}
 const rows=[extRow,blank], before=JSON.stringify(rows)
 const result=evaluateExternal(external(rows))
 assert.equal(JSON.stringify(rows),before)
 assert.equal(result.strict.micro_cer,4/6)
 assert.equal(result.strict.median_writer_cer,4/6)
 assert.equal(result.browser_normalized.micro_cer,3/6)
 assert.equal(result.browser_normalized.median_writer_cer,0.5)
 assert.equal(result.per_script.latin.strict.micro_cer,1/3)
 assert.equal(result.per_script.latin.browser_normalized.micro_cer,0)
 assert.equal(result.per_script.cyrillic.strict.micro_cer,1)
 assert.equal(result.per_script.cyrillic.browser_normalized.micro_cer,1)
 assert.equal(result.strict.test_writers,2)
 assert.equal(result.upstream_training_overlap,'unknown')
 assert.equal(result.collection_independence,'caller-attested separate from local model development')
 assert.equal(evaluateExternal({...external([extRow]),collection_independence_attested:false}).collection_independence,'not established')
 assert.equal(evaluateExternal(external([{...extRow,prediction:'ot'}])).browser_normalized.edits,1)
 assert.throws(()=>evaluateWriterSplit([extRow]),/Declared train and test/)
})

test('external mode rejects fabricated split, malformed provenance and non-genuine rows',()=>{
 for(const patch of [{mode:'split'},{source_record:' '},{model_revision:'main'},{model_revision:'a'.repeat(40)+'\n'},{collection_independence_attested:undefined}])
  assert.throws(()=>evaluateExternal({...external([extRow]),...patch}),/External manifest requires/)
 for(const patch of [{split:'train'},{kind:'synthetic'},{reference_verified:false},{prediction_unedited:false},{license_or_consent:''},{script:'unknown'},{prediction:null}])
  assert.throws(()=>evaluateExternal(external([{...extRow,...patch}])))
 assert.throws(()=>evaluateExternal(external([extRow,{...extRow,id:'B '}])))
})

test('actual CLI explicit external switch preserves strict legacy behavior and aggregate privacy',()=>{
 const dir=mkdtempSync(join(tmpdir(),'uzbek-cer-fixture-'))
 try{
  const path=join(dir,'manifest.json'),cli=fileURLToPath(new URL('./evaluate_handwriting.mjs',import.meta.url))
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'})
  writeFileSync(path,JSON.stringify([{id:'A',writer_id:'w2',split:'train'},extRow]))
  const legacy=run(path);assert.equal(legacy.status,0,legacy.stderr)
  assert.equal(JSON.parse(legacy.stdout).micro_cer,1/3)
  writeFileSync(path,JSON.stringify(external([extRow])))
  assert.notEqual(run(path).status,0)
  const report=run('--external',path);assert.equal(report.status,0,report.stderr)
  assert.equal(JSON.parse(report.stdout).browser_normalized.edits,0)
  for(const secret of ['fictional collection record','invented fixture','w1','o‘t',"o't"])
   assert.equal(report.stdout.includes(secret),false)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
