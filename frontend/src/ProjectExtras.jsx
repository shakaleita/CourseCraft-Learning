import React, {useEffect, useState} from 'react';

const CONFIG = {
  "title": "Course completion report",
  "description": "View enrolment counts, completed learners and average course progress.",
  "endpoint": "/api/courses/{course_id}/report",
  "auto": false,
  "fields": [
    [
      "course_id",
      "Course ID",
      "number"
    ]
  ],
  "action": {
    "title": "Remove an enrolment",
    "endpoint": "/api/enrolments/{enrolment_id}",
    "method": "DELETE",
    "fields": [
      [
        "enrolment_id",
        "Enrolment ID",
        "number"
      ]
    ],
    "body": []
  }
};
const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

function describe(key) {
  return key.replaceAll('_',' ').replace(/\b\w/g, c => c.toUpperCase());
}
function createPath(pattern, fields, allowedQuery) {
  const path = pattern.replace(/\{(\w+)\}/g, (_, key) => {
    if (!String(fields[key] ?? '').trim()) throw new Error(`Please provide ${describe(key)}`);
    return encodeURIComponent(fields[key]);
  });
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (allowedQuery.includes(key) && String(value ?? '').trim()) params.set(key, String(value));
  }
  return path + (params.size ? `?${params}` : '');
}
function Value({value}) {
  if (value === null) return '—';
  if (Array.isArray(value)) return value.length ? <ul className="insight-list">{value.map((item,i)=><li key={i}><Value value={item}/></li>)}</ul> : '—';
  if (typeof value === 'object') return Object.entries(value).map(([key,item],i)=><React.Fragment key={key}>{i ? ' · ' : ''}{describe(key)}: <Value value={item}/></React.Fragment>);
  return String(value);
}
function DataCard({item}) {
  const pairs = Object.entries(item).filter(([key])=>key !== 'body').slice(0, 9);
  return <article className="insight-card"><dl>
    {pairs.map(([key,value])=><React.Fragment key={key}><dt>{describe(key)}</dt><dd><Value value={value}/></dd></React.Fragment>)}
  </dl></article>;
}
function Result({data}) {
  if (data === null) return null;
  if (Array.isArray(data)) return <div className="insight-results">{data.length ? data.slice(0,30).map((item,i)=><DataCard key={item.id??i} item={item}/>) : <p className="insight-empty">No matching records yet.</p>}</div>;
  return <div className="insight-results"><DataCard item={data}/></div>;
}
function FieldSet({fields, values, update}) {
  return fields.map(([key,label,type])=><label key={key} className="insight-field">{label}
    {type==='textarea' ? <textarea rows="3" value={values[key]||''} onChange={e=>update(key,e.target.value)} /> :
     <input type={type} value={values[key]??''} onChange={e=>update(key,e.target.value)} />}
  </label>);
}
export default function ProjectExtras({request,refresh}) {
  const [filters,setFilters]=useState({});
  const [actionFields,setActionFields]=useState({});
  const [data,setData]=useState(null);
  const [result,setResult]=useState(null);
  const [status,setStatus]=useState('');
  const [loading,setLoading]=useState(false);
  const update=(setter)=>(key,value)=>setter(previous=>({...previous,[key]:value}));
  async function load(e){
    e?.preventDefault(); setLoading(true);setStatus('');
    try {
      const path=createPath(CONFIG.endpoint,filters,CONFIG.fields.map(([key])=>key));
      setData(await request(path));
    } catch(err) {setStatus(`Unable to load: ${err.message}`);} finally {setLoading(false);}
  }
  async function perform(e) {
    e.preventDefault(); setLoading(true);setStatus('');
    try {
      const action=CONFIG.action;
      const body=Object.fromEntries((action.body||[]).map(key=>[key,actionFields[key]]));
      const url=createPath(action.endpoint,actionFields,action.method==='GET'?action.fields.map(([key])=>key):[]);
      const options=action.method==='GET'?{}:{method:action.method,...(action.body.length?{body:JSON.stringify(body)}:{})};
      const response=await request(url,options);
      setResult(response || {status:'Completed'});setStatus('Operation completed.');
      await refresh();
      if (CONFIG.auto) await load();
    } catch(err) {setStatus(`Action failed: ${err.message}`);} finally {setLoading(false);}
  }
  useEffect(()=>{if(CONFIG.auto){load();}},[]);
  return <><section className="panel enhancements" id="insights" aria-label="Advanced project tools">
    <div className="panelhead"><div><span className="eyebrow">ADVANCED TOOLS / VERSION 0.3</span><h2>{CONFIG.title}</h2><p className="insight-description">{CONFIG.description}</p></div><span className="chip">Live API</span></div>
    <form className="insight-form" onSubmit={load}>
      <div className="insight-inputs"><FieldSet fields={CONFIG.fields} values={filters} update={update(setFilters)}/></div>
      <button className="secondary" type="submit" disabled={loading}>{loading?'Loading…':'View report'}</button>
      {CONFIG.export&&<a className="insight-export" href={API+CONFIG.export} download>Download CSV</a>}
    </form>
    <Result data={data}/>
    {CONFIG.action&&<div className="insight-action"><h3>{CONFIG.action.title}</h3><form onSubmit={perform} className="insight-form"><div className="insight-inputs"><FieldSet fields={CONFIG.action.fields} values={actionFields} update={update(setActionFields)}/></div><button className="secondary" disabled={loading} type="submit">{loading?'Working…':'Run action'}</button></form><Result data={result}/></div>}
    {status&&<p role="status" className="insight-status">{status}</p>}
  </section><ReviewedWorkflow request={request} refresh={refresh}/></>;
}
function ReviewedWorkflow({request,refresh}){
 const [rows,setRows]=useState([]),[plan,setPlan]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[course,setCourse]=useState('');
 const update=(id,key,value)=>{setPlan(null);setRows(previous=>previous.map(x=>x.id===id?{...x,[key]:value}:x));};
 async function load(){setBusy(true);setPlan(null);setRows([]);try{if(!Number.isSafeInteger(Number(course))||Number(course)<1)throw Error('Enter a valid course ID');const records=await request('/api/enrolments');const eligible=records.filter(r=>r.course_id===Number(course));setRows(eligible.slice(0,100).map(r=>({...{id:r.id,enrolment_id:r.id,expected_completed:r.completed,completed:r.completed,maximum:r.lessons},label:String(r.student+' · '+r.completed+'/'+r.lessons)})));setStatus('Loaded '+Math.min(eligible.length,100)+' records.');}catch(e){setStatus(e.message)}finally{setBusy(false)}}
 function review(){const changes=rows.filter(x=>x.completed!==x.expected_completed);if(!changes.length){setStatus('Select at least one change.');setPlan(null);return;} if(changes.some(x=>!Number.isSafeInteger(x.completed)||x.completed<x.expected_completed||x.completed>x.maximum)){setStatus('Progress must be within the course limits.');return;}setPlan(changes.map(x=>({...x})));setStatus('Review '+changes.length+' changes. Nothing has been committed.');}
 async function commit(){if(!plan)return;setBusy(true);try{const result=await request('/api/courses/'+Number(course)+'/batch-progress',{method:'POST',body:JSON.stringify(({changes:plan.map(({enrolment_id,expected_completed,completed})=>({enrolment_id,expected_completed,completed}))}))});setStatus('Committed '+result.changed+' changes. Reload before starting another batch.');await refresh();}catch(e){setStatus('Commit not confirmed: '+e.message);}finally{setPlan(null);setRows([]);setBusy(false)}}
 return <section className="panel" aria-label="Cohort progress review"><div className="panelhead"><div><span className="eyebrow">REVIEW / COMMIT</span><h2>Cohort progress review</h2><p>Review a batch before sending it. The server rejects conflicting operations together.</p></div><span className="chip">Atomic update</span></div><label>Course ID<input type="number" min="1" disabled={busy} value={course} onChange={e=>{setCourse(e.target.value);setRows([]);setPlan(null)}}/></label><button type="button" disabled={busy} onClick={load}>Load records</button><div style={{maxHeight:440,overflow:'auto'}}>{rows.map(x=><div key={x.id} className="result" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:10,alignItems:'center'}}><b>#{x.id} {x.label}</b><label>completed<input type="number" min={x.expected_completed} max={x.maximum} value={x.completed} disabled={busy} onChange={e=>update(x.id,'completed',e.target.value===''?'':Number(e.target.value))}/></label></div>)}</div><button type="button" disabled={busy||!rows.length} onClick={review}>Review selected changes</button>{plan&&<div className="insight-action"><h3>Confirm {plan.length} changes</h3>{plan.map(x=><p key={x.id}>#{x.id} · {String(x.expected_completed)} → {String(x.completed)}</p>)}<button type="button" className="primary" disabled={busy} onClick={commit}>Commit reviewed batch</button></div>}<p role="status">{status}</p></section>;
}
