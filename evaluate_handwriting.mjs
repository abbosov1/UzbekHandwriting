import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {measure} from './webapp/quality.mjs'

// Identifiers are case-sensitive pseudonyms: reject rather than rewrite.
const canonicalId=s=>typeof s==='string'&&s===s.trim()&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(s)
const scripts=['latin','cyrillic','mixed','other']
const pipelineBackends=['python-pytorch','browser-onnx-local','browser-onnx-pages']
const pipelineFields=['pipeline_backend','pipeline_receipt_sha256','pipeline_receipt']
const has=(obj,key)=>obj!==null&&typeof obj==='object'&&Object.prototype.hasOwnProperty.call(obj,key)
const validReceipt=s=>typeof s==='string'&&s.length===64&&/^[a-f0-9]{64}$/.test(s)
const legacyWarning='Pipeline identity not established; legacy results may mix runtimes. Use --external-pipeline for caller-attested pipeline provenance.'

function rejectLegacyPipelineLabels(manifest,rows){
  const labeled=r=>pipelineFields.some(k=>has(r,k))
  if(labeled(manifest)||rows.some(labeled))
    throw Error('Pipeline receipt labels require the versioned --external-pipeline mode; legacy scoring cannot attest a pipeline.')
}
function validate(rows,external=false){
  if(!Array.isArray(rows)||!rows.length)throw Error('Manifest must contain rows.')
  const owners=new Map(),ids=new Set(),tests=[]
  let train=0
  for(const r of rows){
    if(!r||!canonicalId(r.id)||ids.has(r.id)||!canonicalId(r.writer_id)||
       !['train','validation','test'].includes(r.split))
      throw Error('Missing/duplicate or noncanonical ID, writer or invalid split.')
    if(external&&r.split!=='test')throw Error('External evaluation requires test-only rows.')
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
    if(external&&(r.prediction_unedited!==true||!scripts.includes(r.script)))
      throw Error('External test requires an unedited prediction attestation and declared script.')
    tests.push(r)
  }
  if(!tests.length||(!external&&!train))throw Error(external?'External test rows required.':'Declared train and test rows required.')
  return tests
}
function aggregate(rows,normalize){
  const writers=new Map()
  let total=0,edits=0
  for(const r of rows){
    const score=measure(r.reference,r.prediction,normalize)
    total+=score.total;edits+=score.edits
    const w=writers.get(r.writer_id)||{total:0,edits:0}
    w.total+=score.total;w.edits+=score.edits;writers.set(r.writer_id,w)
  }
  const rates=[...writers.values()].map(w=>w.edits/w.total).sort((a,b)=>a-b)
  const mid=Math.floor(rates.length/2)
  return {test_lines:rows.length,test_writers:rates.length,reference_characters:total,edits,
    micro_cer:edits/total,median_writer_cer:rates.length%2?rates[mid]:(rates[mid-1]+rates[mid])/2,normalize}
}

// Preserve legacy declared writer-split API and strict CLI default.
export function evaluateWriterSplit(rows,normalize=false){
  const tests=validate(rows)
  rejectLegacyPipelineLabels(null,rows)
  return {...aggregate(tests,normalize),
    upstream_training_overlap:'not established',rights_and_reference:'caller-attested'}
}
function paired(rows){
  return {strict:aggregate(rows,false),browser_normalized:aggregate(rows,true)}
}

// External evaluation cannot establish upstream training overlap.
// Source records and predictions stay private; only aggregate scores are printed.
function externalRows(manifest,mode){
  if(!manifest||Array.isArray(manifest)||manifest.mode!==mode||
     typeof manifest.source_record!=='string'||!manifest.source_record.trim()||
     typeof manifest.model_revision!=='string'||manifest.model_revision!==manifest.model_revision.trim()||!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(manifest.model_revision)||
     typeof manifest.collection_independence_attested!=='boolean')
    throw Error('External manifest requires mode, source record, pinned model revision and collection-independence attestation.')
  return validate(manifest.rows,true)
}
function externalResult(manifest,rows){
  const per_script={}
  for(const script of scripts){
    const group=rows.filter(r=>r.script===script)
    if(group.length)per_script[script]=paired(group)
  }
  return {mode:manifest.mode,model_revision:manifest.model_revision,
    collection_source:'caller-attested record',
    collection_independence:manifest.collection_independence_attested?'caller-attested separate from local model development':'not established',
    upstream_training_overlap:'unknown',rights_and_reference:'caller-attested',script_assignment:'caller-attested',
    prediction:'caller-attested unedited',...paired(rows),per_script}
}
// Legacy API keeps the existing result schema; it does not establish pipeline identity.
export function evaluateExternal(manifest){
  const rows=externalRows(manifest,'external')
  rejectLegacyPipelineLabels(manifest,rows)
  return externalResult(manifest,rows)
}

// The producer attests the receipt. Matching labels do not verify files or execution.
export function evaluateExternalPipeline(manifest){
  const rows=externalRows(manifest,'external-pipeline-v1')
  const backend=manifest.pipeline_backend,digest=manifest.pipeline_receipt_sha256
  if(!has(manifest,'pipeline_backend')||!has(manifest,'pipeline_receipt_sha256')||
     !pipelineBackends.includes(backend)||!validReceipt(digest)||has(manifest,'pipeline_receipt'))
    throw Error('Pipeline mode requires a supported backend and a lower-case 64-hex receipt SHA-256.')
  for(const r of rows){
    if(has(r,'pipeline_receipt')||!has(r,'pipeline_backend')||!has(r,'pipeline_receipt_sha256')||
       r.pipeline_backend!==backend||r.pipeline_receipt_sha256!==digest)
      throw Error('Every test row must declare the same pipeline backend and receipt SHA-256 as the manifest.')
  }
  return {...externalResult(manifest,rows),pipeline_backend:backend,pipeline_receipt_sha256:digest,
    pipeline_provenance:'caller-attested; artifact and runtime identity not independently verified'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),external=args.length===2&&args[0]==='--external',
    pipeline=args.length===2&&args[0]==='--external-pipeline'
  if(!(args.length===1||external||pipeline))throw Error('Usage: node evaluate_handwriting.mjs [--external|--external-pipeline] manifest.json')
  let manifest
  try{manifest=JSON.parse(readFileSync(args.at(-1),'utf8'))}
  catch{throw Error('Unable to read valid JSON manifest.')}
  const result=pipeline?evaluateExternalPipeline(manifest):external?evaluateExternal(manifest):evaluateWriterSplit(manifest)
  if(!pipeline)console.error(legacyWarning)
  console.log(JSON.stringify(result,null,2))
}
