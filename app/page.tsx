'use client';
import {useEffect,useState} from 'react';
type Workspace={id:string;slug:string;name:string};
type Row=Record<string,string|number|null>;
type Group={rows:Row[];total:number|null};
type Data={email:string;workspaces:Workspace[];collections:Record<string,Group>;membershipRequired:boolean};
const modules=['Overview','Market intelligence','Competitor intelligence','Ad intelligence','SEO','Lead radar','Audiences','Google Ads','Meta Ads','Revenue analytics','Agent headquarters','Integrations'];
export default function Home(){
  const [tab,setTab]=useState('Overview'),[workspace,setWorkspace]=useState('all'),[data,setData]=useState<Data|null>(null),[state,setState]=useState('loading'),[error,setError]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false);
  async function load(slug:string){
    setState('loading');setError('');
    try{
      const r=await fetch('/api/dashboard?workspace='+encodeURIComponent(slug),{cache:'no-store'});
      const d=await r.json();
      if(r.status===401){setState('login');setData(null);return;}
      if(!r.ok){setError(d.error||'Unable to load dashboard');setState('error');setData(null);return;}
      setData(d);setState('ready');
    }catch{setData(null);setError('Unable to connect to SIGNAL.');setState('error');}
  }
  useEffect(()=>{void load('all');},[]);
  async function signIn(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{const r=await fetch('/api/dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signin',email,password})});
      const d=await r.json();if(!r.ok){setError(d.error||'Sign-in failed');return;}setPassword('');setWorkspace('all');await load('all');
    }catch{setError('Unable to connect.');}finally{setBusy(false);}
  }
  async function signOut(){setBusy(true);try{const r=await fetch('/api/dashboard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signout'})});if(!r.ok)throw Error();setData(null);setState('login');setPassword('');setEmail('');setError('');}catch{setError('Unable to sign out. Please retry.');}finally{setBusy(false);}}
  if(state==='loading')return <div className="gate"><h1>SIGNAL</h1><p>Loading secure workspace…</p></div>;
  if(state==='error')return <div className="gate"><h1>SIGNAL</h1><article><h2>Connection unavailable</h2><p role="alert">{error}</p><button onClick={()=>load('all')}>Retry</button></article></div>;
  if(state==='login'||!data)return <div className="gate"><h1>SIGNAL</h1><article><h2>Sign in</h2><p>Use your authorized SIGNAL account.</p><form onSubmit={signIn}><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form></article></div>;
  const groups=data.collections;
  const names=Object.fromEntries(data.workspaces.map(w=>[w.id,w.name]));
  const rows=(key:string)=>groups[key]?.rows||[];
  const total=(key:string)=>groups[key]?.total??'—';
  function safeURL(v:unknown){if(typeof v!=='string')return null;try{const url=new URL(v);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
  function table(title:string,items:Row[],columns:[string,string][],empty:string){
    return <article><h3>{title}</h3>{!items.length?<p>{empty}</p>:<div className="tableWrap"><table><thead><tr>{columns.map(([k,label])=><th key={k}>{label}</th>)}</tr></thead><tbody>{items.map((r,i)=><tr key={String(r.id||i)}>{columns.map(([k])=><td key={k}>{k==='business_id'?names[String(r[k])]||'Workspace':k==='source_url'||k==='website'?(safeURL(r[k])?<a href={safeURL(r[k])!} target="_blank" rel="noopener noreferrer">Source ↗</a>:'—'):r[k]??'—'}</td>)}</tr>)}</tbody></table></div>}{items.length===50&&<p>Showing the latest 50 records.</p>}</article>
  }
  const signalTable=(category?:string)=>table(category?tab:'Market signals',rows('signals').filter(r=>!category||r.category===category),[['business_id','Workspace'],['title','Signal'],['summary','Details'],['source_name','Source'],['source_url','Link'],['observed_at','Observed']],'No matching signals in the latest records.');
  return <div className="shell"><aside><h1>SIGNAL</h1><small>INTELLIGENCE & ADS</small>{modules.map(m=><button key={m} className={tab===m?'active':''} onClick={()=>setTab(m)}>{m}</button>)}</aside><main><header><div><small>COMMAND CENTER / {tab.toUpperCase()}</small><h2>{tab}</h2></div><div className="controls"><select aria-label="Business workspace" value={workspace} onChange={e=>{setWorkspace(e.target.value);void load(e.target.value)}}><option value="all">All authorized businesses</option>{data.workspaces.map(w=><option key={w.id} value={w.slug}>{w.name}</option>)}</select><button onClick={()=>load(workspace)}>Refresh</button><button onClick={signOut} disabled={busy}>Sign out</button></div></header><p className="notice">{data.email} · Live SIGNAL database · Read-only dashboard</p>{error&&<p role="alert">{error}</p>}{data.membershipRequired?<article><h3>Workspace access pending</h3><p>Your account is authenticated. An administrator must grant a workspace membership to view data.</p></article>:tab==='Overview'?<><section className="metrics">{[['Market signals',total('signals')],['Business leads',total('leads')],['Campaign proposals',total('proposals')],['Workflow runs',total('jobs')],['Integration records',total('integrations')],['Authorized workspaces',data.workspaces.length]].map(([label,value])=><article key={label}><small>{label}</small><h2>{value}</h2></article>)}</section>{signalTable()}</>:tab==='Market intelligence'?signalTable():tab==='Competitor intelligence'?signalTable('competitor'):tab==='Ad intelligence'?signalTable('advertising'):tab==='SEO'?signalTable('seo'):tab==='Lead radar'?table('Business leads',rows('leads'),[['business_id','Workspace'],['company_name','Company'],['website','Website'],['business_email','Email'],['qualification_score','Score'],['state','State'],['source_url','Source']],'No leads ingested yet.'):tab==='Google Ads'||tab==='Meta Ads'?table('Campaign proposals',rows('proposals').filter(r=>r.platform===(tab==='Google Ads'?'google':'meta')),[['business_id','Workspace'],['title','Proposal'],['budget_cents','Budget (cents)'],['currency','Currency'],['state','Approval state']],'No proposals yet. Live campaign execution is not enabled.'):tab==='Agent headquarters'?table('Workflow runs',rows('jobs'),[['business_id','Workspace'],['workflow_name','Workflow'],['state','State'],['started_at','Started'],['records_processed','Records']],'No audited workflow runs yet.'):tab==='Integrations'?table('Integration states',rows('integrations'),[['business_id','Workspace'],['provider','Provider'],['state','State'],['last_checked_at','Last checked'],['status_message','Details']],'No provider records yet.'): <article><h3>{tab}</h3><p>No connected data source for this module. No audience or revenue metrics are inferred.</p></article>}</main></div>
}
