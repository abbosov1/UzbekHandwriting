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
