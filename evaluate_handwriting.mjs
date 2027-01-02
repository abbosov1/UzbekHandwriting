import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {measure} from './webapp/quality.mjs'

// Identifiers are case-sensitive pseudonyms: reject rather than rewrite.
const canonicalId=s=>typeof s==='string'&&s===s.trim()&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(s)
const scripts=['latin','cyrillic','mixed','other']
const pipelineBackends=['python-pytorch','browser-onnx-local','browser-onnx-pages']
const pipelineFields=['pipeline_backend','pipeline_receipt_sha256','pipeline_receipt']
const has=(obj,key)=>obj!==null&&typeof obj==='object'&&Object.prototype.hasOwnProperty.call(obj,key)
const validReceipt=s=>typeof s==='string'&&s.length===64&&/^[a-f0-9]{64}$/.test(s)
const rejectCohortLabels=(manifest,rows)=>{
  if(has(manifest,'cohort_receipt_sha256')||rows.some(r=>has(r,'cohort_receipt_sha256')))
    throw Error('Cohort receipt labels require --external-cohort.')
}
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
  rejectCohortLabels(null,rows)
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
  rejectCohortLabels(manifest,rows)
  return externalResult(manifest,rows)
}

// The producer attests the receipt. Matching labels do not verify files or execution.
function checkedPipeline(manifest,rows){
  const backend=manifest.pipeline_backend,digest=manifest.pipeline_receipt_sha256
  if(!has(manifest,'pipeline_backend')||!has(manifest,'pipeline_receipt_sha256')||
     !pipelineBackends.includes(backend)||!validReceipt(digest)||has(manifest,'pipeline_receipt'))
    throw Error('Pipeline mode requires a supported backend and a lower-case 64-hex receipt SHA-256.')
  for(const r of rows){
    if(has(r,'pipeline_receipt')||!has(r,'pipeline_backend')||!has(r,'pipeline_receipt_sha256')||
       r.pipeline_backend!==backend||r.pipeline_receipt_sha256!==digest)
      throw Error('Every test row must declare the same pipeline backend and receipt SHA-256 as the manifest.')
  }
  return {pipeline_backend:backend,pipeline_receipt_sha256:digest,
    pipeline_provenance:'caller-attested; artifact and runtime identity not independently verified'}
}
export function evaluateExternalPipeline(manifest){
  const rows=externalRows(manifest,'external-pipeline-v1')
  rejectCohortLabels(manifest,rows)
  const provenance=checkedPipeline(manifest,rows)
  return {...externalResult(manifest,rows),...provenance}
}


const cohortPolicy='completed-only-and-missing-as-empty-v1'
const outcomes=['completed','completed-empty','partial-cap','timeout','failed','not-attempted']
const returned=new Set(outcomes.slice(0,3))
const completed=new Set(outcomes.slice(0,2))
function scoreGroup(rows){
  if(!rows.length)return null
  const per_script={}
  for(const script of scripts){
    const group=rows.filter(r=>r.script===script)
    if(group.length)per_script[script]=paired(group)
  }
  return {...paired(rows),per_script}
}

// The separate receipt must be frozen before inference. Its exact bytes bind
// IDs, references, writers, scripts and the scoring policy, not actual execution.
export function evaluateExternalCohort(manifest,receiptText){
  if(typeof receiptText!=='string')throw Error('Cohort receipt text required.')
  const digest=createHash('sha256').update(receiptText,'utf8').digest('hex')
  let receipt
  try{receipt=JSON.parse(receiptText)}catch{throw Error('Invalid cohort receipt JSON.')}
  if(!manifest||manifest.mode!=='external-cohort-v1'||!has(manifest,'cohort_receipt_sha256')||
     manifest.cohort_receipt_sha256!==digest||!receipt||receipt.mode!=='cohort-v1'||
     receipt.scoring_policy!==cohortPolicy||!validReceipt(receipt.private_nonce)||
     !Array.isArray(receipt.lines)||!receipt.lines.length||!Array.isArray(manifest.rows))
    throw Error('Cohort mode requires matching receipt SHA-256, private nonce, policy and expected lines.')
  const expected=new Map()
  for(const row of receipt.lines){
    if(!row||!canonicalId(row.id)||!canonicalId(row.writer_id)||expected.has(row.id)||
       !scripts.includes(row.script)||typeof row.reference!=='string')
      throw Error('Invalid or duplicate expected cohort line.')
    // Reject empty references even if the eventual outcome never completed.
    measure(row.reference,'',false);measure(row.reference,'',true)
    expected.set(row.id,row)
  }
  const seen=new Set(),counts=Object.fromEntries(outcomes.map(k=>[k,0]))
  const prepared=[]
  for(const row of manifest.rows){
    if(!row||!expected.has(row.id)||seen.has(row.id))throw Error('Foreign or duplicate cohort outcome.')
    const frozen=expected.get(row.id),status=row.attempt_status
    if(row.writer_id!==frozen.writer_id||row.reference!==frozen.reference||row.script!==frozen.script||
       !outcomes.includes(status)||row.cohort_receipt_sha256!==digest)
      throw Error('Cohort line or terminal outcome mismatch.')
    if(returned.has(status)){
      if(!has(row,'prediction')||typeof row.prediction!=='string'||row.prediction_unedited!==true||
         (status==='completed'&&!row.prediction.trim())||(status==='completed-empty'&&row.prediction.trim()))
        throw Error('Returned prediction and terminal outcome mismatch.')
    }else if(has(row,'prediction')||has(row,'prediction_unedited')){
      throw Error('Non-returned outcome cannot carry a prediction.')
    }
    seen.add(row.id);counts[status]++
    prepared.push({...row,prediction:returned.has(status)?row.prediction:'',prediction_unedited:true})
  }
  if(seen.size!==expected.size)throw Error('Missing expected cohort outcome.')
  // Reuse all existing external validation and pipeline consistency checks.
  const rows=externalRows({...manifest,rows:prepared},'external-cohort-v1')
  const provenance=checkedPipeline(manifest,rows)
  const done=rows.filter(r=>completed.has(r.attempt_status))
  return {mode:manifest.mode,model_revision:manifest.model_revision,...provenance,
    cohort_receipt_sha256:digest,scoring_policy:cohortPolicy,
    cohort_provenance:'caller-supplied frozen receipt; preregistration and execution not independently verified',
    collection_independence:manifest.collection_independence_attested?'caller-attested separate from local model development':'not established',
    upstream_training_overlap:'unknown',rights_and_reference:'caller-attested',
    expected_lines:expected.size,attempted_lines:expected.size-counts['not-attempted'],
    returned_prediction_lines:rows.filter(r=>returned.has(r.attempt_status)).length,
    nonempty_returned_lines:rows.filter(r=>returned.has(r.attempt_status)&&r.prediction.trim()).length,
    completed_lines:done.length,completed_coverage:done.length/expected.size,outcomes:counts,
    completed_only:scoreGroup(done),
    end_to_end_missing_as_empty:scoreGroup(rows)}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),external=args.length===2&&args[0]==='--external',
    pipeline=args.length===2&&args[0]==='--external-pipeline',
    cohort=args.length===3&&args[0]==='--external-cohort'
  if(!(args.length===1||external||pipeline||cohort))throw Error('Usage: node evaluate_handwriting.mjs [--external|--external-pipeline] manifest.json OR --external-cohort cohort.json manifest.json')
  let manifest
  try{manifest=JSON.parse(readFileSync(args.at(-1),'utf8'))}
  catch{throw Error('Unable to read valid JSON manifest.')}
  let receipt
  if(cohort){try{receipt=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(args[1]))}catch{throw Error('Unable to read cohort receipt.')}}
  const result=cohort?evaluateExternalCohort(manifest,receipt):pipeline?evaluateExternalPipeline(manifest):external?evaluateExternal(manifest):evaluateWriterSplit(manifest)
  if(!pipeline&&!cohort)console.error(legacyWarning)
  console.log(JSON.stringify(result,null,2))
}
