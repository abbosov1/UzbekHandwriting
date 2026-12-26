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
