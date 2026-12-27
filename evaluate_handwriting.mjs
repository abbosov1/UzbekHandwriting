import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {measure} from './webapp/quality.mjs'

// No raw images or transcriptions are printed. Metadata is caller-attested,
// and split disjointness does not prove absence from upstream model training.
export function evaluateWriterSplit(rows, normalize=false) {
  if (!Array.isArray(rows)||!rows.length) throw Error('Manifest must contain rows.')
  const owners=new Map(), ids=new Set(), writers=new Map()
  let total=0, edits=0, count=0, train=0
  for(const r of rows){
    if(!r||typeof r.id!=='string'||!r.id.trim()||ids.has(r.id)||
       typeof r.writer_id!=='string'||!r.writer_id.trim()||
       !['train','validation','test'].includes(r.split))
      throw Error('Missing/duplicate ID, writer or invalid split.')
    ids.add(r.id)
    const old=owners.get(r.writer_id)
    if(old&&old!==r.split)throw Error('Writer overlap between splits.')
    owners.set(r.writer_id,r.split)
    if(r.split==='train')train++
    if(r.split!=='test')continue
    if(r.kind!=='handwritten'||r.reference_verified!==true||
       typeof r.license_or_consent!=='string'||!r.license_or_consent.trim()||
       typeof r.reference!=='string'||typeof r.prediction!=='string')
      throw Error('Test requires genuine handwriting, verified reference, and rights attestation.')
    const score=measure(r.reference,r.prediction,normalize)
    total+=score.total;edits+=score.edits;count++
    const w=writers.get(r.writer_id)||{total:0,edits:0}
    w.total+=score.total;w.edits+=score.edits;writers.set(r.writer_id,w)
  }
  if(!train||!count)throw Error('Declared train and test rows required.')
  const rates=[...writers.values()].map(w=>w.edits/w.total).sort((a,b)=>a-b)
  const mid=Math.floor(rates.length/2)
  return {test_lines:count,test_writers:rates.length,reference_characters:total,edits,
    micro_cer:edits/total,median_writer_cer:rates.length%2?rates[mid]:(rates[mid-1]+rates[mid])/2,
    normalize, upstream_training_overlap:'not established', rights_and_reference:'caller-attested'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==3)throw Error('Usage: node evaluate_handwriting.mjs manifest.json')
  console.log(JSON.stringify(evaluateWriterSplit(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2))
}
