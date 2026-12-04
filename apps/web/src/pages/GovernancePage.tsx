import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, BellOff, CheckCircle2, Clock3, History, LockKeyhole, RefreshCw, RotateCcw, ShieldCheck, ShieldEllipsis } from 'lucide-react';
import { api, send } from '../lib/api';
import type { AlertDelivery, AlertSilence, AuditEntry, Project } from '../lib/types';
import { Button, EmptyState } from '../components/Elements';
import { longDate, relativeTime } from '../lib/utils';

type Notify=(message:string,error?:boolean)=>void;
export function GovernancePage({projects,refreshKey,notify}:{projects:Project[];refreshKey:number;notify:Notify}){
  const [tab,setTab]=useState<'audit'|'alerts'>('audit');
  const [projectId,setProjectId]=useState('');
  const [entries,setEntries]=useState<AuditEntry[]>([]);
  const [silences,setSilences]=useState<AlertSilence[]>([]);
  const [deliveries,setDeliveries]=useState<AlertDelivery[]>([]);
  const [channel,setChannel]=useState('all');
  const [duration,setDuration]=useState(4);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [more,setMore]=useState(true);
  const load=useCallback(async()=>{
    setError('');
    try{
      const query=projectId?`?project_id=${projectId}`:'';
      const [audit,muted,queued]=await Promise.all([
        api<AuditEntry[]>(`/audit${query?query+'&':'?'}limit=50`),
        api<AlertSilence[]>(`/alerts/silences${query}`),
        api<AlertDelivery[]>(`/alerts/deliveries${query}`),
      ]);
      setEntries(audit);setMore(audit.length===50);setSilences(muted);setDeliveries(queued);
    }catch(e){setError(e instanceof Error?e.message:'Unable to load administrative data');}
  },[projectId]);
  useEffect(()=>{void load();},[load,refreshKey]);
  async function older(){if(!entries.length||busy)return;setBusy(true);try{const query=new URLSearchParams({limit:'50',before_id:String(entries.at(-1)!.id)});if(projectId)query.set('project_id',projectId);
    const rows=await api<AuditEntry[]>(`/audit?${query.toString()}`);setEntries(p=>[...p,...rows]);setMore(rows.length===50);
  }catch(e){setError(e instanceof Error?e.message:'Unable to fetch older entries');}finally{setBusy(false);}}
  async function create(e:FormEvent){e.preventDefault();if(!projectId)return;setBusy(true);setError('');try{
    await send('/alerts/silences','POST',{project_id:projectId,channel,hours:duration,reason});setReason('');notify('Alert silence created');await load();
  }catch(e){setError(e instanceof Error?e.message:'Unable to create silence');}finally{setBusy(false);}}
  async function revoke(id:string){setBusy(true);setError('');try{await send(`/alerts/silences/${id}/revoke`,'POST');notify('Silence ended');await load();}catch(e){setError(e instanceof Error?e.message:'Unable to revoke silence');}finally{setBusy(false);}}
  async function retry(id:number){setBusy(true);setError('');try{await send(`/alerts/deliveries/${id}/retry`,'POST');notify('Alert queued for retry');await load();}catch(e){setError(e instanceof Error?e.message:'Unable to retry delivery');}finally{setBusy(false);}}
  return <div className="page-stack f-page"><div className="page-header"><div><div className="eyebrow">WORKSPACE GOVERNANCE</div><h1>Security & operations</h1><p>Review administrative changes and manage notification delivery safely.</p></div><div className="header-actions"><Button variant="secondary" onClick={()=>void load()}><RefreshCw size={16}/> Refresh</Button></div></div>
    <div className="f-governance-banner"><ShieldCheck size={22}/><div><strong>Administrative controls</strong><span>These records and controls are accessible only to workspace owners and administrators. Credentials are never included in audit details.</span></div></div>
    <div className="f-filters"><label>Project <select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">All projects</option>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label></div>
    <div className="f-tabs"><button className={tab==='audit'?'active':''} onClick={()=>setTab('audit')}><History size={17}/> Audit trail</button><button className={tab==='alerts'?'active':''} onClick={()=>setTab('alerts')}><BellOff size={17}/> Alert controls</button></div>
    {error&&<div className="form-error"><AlertCircle size={16}/>{error}</div>}
    {tab==='audit'? <section className="f-panel"><div className="f-panel-heading"><div><span className="f-kicker">ACTIVITY HISTORY</span><h2>Security & change log</h2><p>Chronological records of workspace, release, and incident actions.</p></div><LockKeyhole size={21}/></div>
      {!entries.length?<EmptyState icon={<History size={24}/>} title="No audit records" description="Actions appear here as members use the workspace."/>:<div className="f-audit-list">{entries.map(row=><div className="f-audit-item" key={row.id}>
        <div className="f-audit-icon"><ShieldEllipsis size={17}/></div><div className="f-audit-main"><strong>{row.action.replaceAll('.',' · ').replaceAll('_',' ')}</strong><p>{row.detail}</p><span>{row.actor_name ?? 'System'} · {row.resource_type}{row.resource_id ? ` · ${row.resource_id.slice(0,8)}` : ''}</span></div><time title={longDate(row.created_at)}>{relativeTime(row.created_at)}</time>
      </div>)}</div>}
      {more&&entries.length>0&&<div className="f-list-footer"><Button variant="secondary" loading={busy} onClick={()=>void older()}>Load older records</Button></div>}
    </section>:<div className="f-alert-columns"><section className="f-panel"><div className="f-panel-heading"><div><span className="f-kicker">MAINTENANCE WINDOWS</span><h2>Alert silences</h2><p>Pause outbound alerts for a specific project and channel.</p></div><Clock3 size={21}/></div>
      <form className="f-silence-form" onSubmit={create}><label>Project <select required value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="" disabled>Select a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <div className="f-form-row"><label>Channel <select value={channel} onChange={e=>setChannel(e.target.value)}><option value="all">All channels</option><option value="email">Email</option><option value="discord">Discord</option><option value="webhook">Webhook</option></select></label><label>Duration <select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[1,2,4,8,12,24,48,72,168].map(n=><option value={n} key={n}>{n} hour{n>1?'s':''}</option>)}</select></label></div>
        <label>Reason <input required minLength={5} maxLength={250} placeholder="Planned maintenance or investigation" value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <Button type="submit" disabled={!projectId||busy||reason.trim().length<5}><BellOff size={16}/> Silence alerts</Button></form>
      <div className="f-subheading">Recent silences</div>{!silences.length?<p className="f-no-records">No alert silences created.</p>:<div className="f-silences">{silences.map(s=><div key={s.id} className="f-silence"><div><strong>{s.project_name} <span className={s.active?'f-active-tag':'f-inactive-tag'}>{s.active?'Active':'Ended'}</span></strong><p>{s.reason}</p><small>{s.channel} · Ends {longDate(s.ends_at)}</small></div>{s.active&&<button disabled={busy} onClick={()=>void revoke(s.id)}>End now</button>}</div>)}</div>}
    </section><section className="f-panel"><div className="f-panel-heading"><div><span className="f-kicker">MESSAGE OPERATIONS</span><h2>Notification deliveries</h2><p>Inspect recent outcomes and retry terminal failures.</p></div><RotateCcw size={21}/></div>
      {!deliveries.length?<EmptyState icon={<CheckCircle2 size={24}/>} title="No alert deliveries yet" description="Configured notifications appear after incident events."/>:<div className="f-deliveries">{deliveries.map(d=><div className="f-delivery" key={d.id}><div><div className="f-delivery-label"><strong>{d.channel}</strong><span className={`f-delivery-status f-delivery-${d.status}`}>{d.status}</span></div><small>#{d.id} · {relativeTime(d.created_at)} · {d.attempts} attempts</small>{d.last_error&&<p>{d.last_error}</p>}</div>{(d.status==='failed'||d.status==='suppressed')&&<button disabled={busy} onClick={()=>void retry(d.id)}>Retry</button>}</div>)}</div>}
      <p className="f-health-foot">Silenced notifications are not sent automatically later. End the silence, then explicitly retry any suppressed delivery you want sent.</p></section></div>}
  </div>;
}
