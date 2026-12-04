import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity, AlertCircle, ArrowRight, Bell, Check, CheckCheck, CheckCircle2,
  ChevronRight, Clock3, ClipboardCheck, GitBranch,
  HeartPulse, HelpCircle, MessageSquare, RefreshCw, Settings2, ShieldAlert,
  ShieldCheck, TrendingUp, Webhook, XCircle,
} from 'lucide-react';
import { api, send } from '../lib/api';
import type {
  AlertChannelStatus, AlertDelivery, Incident, IncidentDetail, IncidentRules,
  IncidentStatus, IncidentSummary, Project, User,
} from '../lib/types';
import { canAdmin, canWrite, longDate, relativeTime } from '../lib/utils';
import { Button, EmptyState, FormField, Modal } from '../components/Elements';

type Notify = (message: string, error?: boolean) => void;
type Tab = 'active' | 'rules' | 'alerts';
function Severity({ value }: { value: Incident['severity'] }) {
  return <span className={`i-severity i-severity-${value}`}><span className="i-severity-dot"/>{value}</span>;
}
function StateBadge({ status }: { status: IncidentStatus }) {
  return <span className={`i-state i-state-${status}`}>{status === 'open' ? 'Open' : status === 'acknowledged' ? 'Investigating' : 'Resolved'}</span>;
}
function SourceIcon({ source }: { source: Incident['source'] }) {
  return source === 'monitor' ? <HeartPulse size={17}/> : source === 'deployment' ? <GitBranch size={17}/> : <Activity size={17}/>;
}
function Ratio({ before, after, unit }: { before: number | null; after: number | null; unit: string }) {
  const max = Math.max(1, before ?? 0, after ?? 0) * 1.05;
  return <div className="i-compare-bars">
    <div><span>Before</span><div className="i-compare-track"><div className="i-compare-fill before" style={{ width: `${Math.max(0,(before ?? 0)/max*100)}%` }}/></div><strong>{before == null ? '—' : `${before.toFixed(1)}${unit}`}</strong></div>
    <div><span>After</span><div className="i-compare-track"><div className="i-compare-fill after" style={{ width: `${Math.max(0,(after ?? 0)/max*100)}%` }}/></div><strong>{after == null ? '—' : `${after.toFixed(1)}${unit}`}</strong></div>
  </div>;
}
function Evidence({ data }: { data: IncidentDetail['regression'] }) {
  const before = data.before; const after = data.after;
  const beforeRate = before.requests ? before.errors / before.requests * 100 : null;
  const afterRate = after.requests ? after.errors / after.requests * 100 : null;
  return <section className="i-evidence">
    <div className="i-section-title"><TrendingUp size={17}/><strong>Release correlation</strong></div>
    {!data.candidate ? <div className="i-evidence-muted"><HelpCircle size={18}/> No successful release was recorded in the two hours before detection for this environment.</div> : <>
      <div className="i-candidate"><div><span className="i-eyebrow">POSSIBLY RELATED RELEASE</span><strong>{data.candidate.version}</strong><small>Finished {relativeTime(data.candidate.finished_at)} · Same environment</small></div><GitBranch size={19}/></div>
      <div className="i-compare-grid"><div><span className="i-eyebrow">P95 RESPONSE TIME</span><Ratio before={before.p95_ms} after={after.p95_ms} unit=" ms"/></div>
        <div><span className="i-eyebrow">5XX ERROR RATE</span><Ratio before={beforeRate} after={afterRate} unit="%"/></div></div>
      <div className={`i-assessment i-assessment-${data.assessment}`}><span>{data.assessment === 'elevated' ? 'Elevated after release' : data.assessment === 'insufficient_data' ? 'Not enough traffic to compare' : 'No clear regression detected'}</span><span>{before.requests} before / {after.requests} after</span></div>
    </>}
    <p className="i-disclaimer"><HelpCircle size={14}/>{data.note} Comparison uses 15-minute windows; at least 20 samples per window are required.</p>
  </section>;
}
function Detail({ id, refreshKey, editable, onClose, onUpdated, notify }: {
  id: string; refreshKey: number; editable: boolean; onClose: () => void;
  onUpdated: () => Promise<void>; notify: Notify;
}) {
  const [data,setData] = useState<IncidentDetail | null>(null);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [comment,setComment] = useState('');
  const [error,setError] = useState('');
  const load = useCallback(async () => {
    const result = await api<IncidentDetail>(`/incidents/${id}`);
    setData(result);
  },[id]);
  useEffect(() => { let active=true; setLoading(true); api<IncidentDetail>(`/incidents/${id}`).then(v=>{if(active)setData(v);}).catch(err=>{if(active)setError(err instanceof Error ? err.message : 'Could not load incident');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;}; },[id,refreshKey]);
  async function transition(kind: 'acknowledge' | 'resolve') {
    setBusy(true); setError('');
    try {await send(`/incidents/${id}/${kind}`,'POST');await load();await onUpdated();notify(kind === 'resolve' ? 'Incident resolved' : 'Incident acknowledged');}
    catch (err) {setError(err instanceof Error ? err.message : 'Operation failed');}
    finally {setBusy(false);}
  }
  async function addComment(e: FormEvent) {
    e.preventDefault(); setBusy(true);setError('');
    try {await send(`/incidents/${id}/comments`,'POST',{message:comment});setComment('');await load();await onUpdated();notify('Investigation note added');}
    catch(err){setError(err instanceof Error ? err.message : 'Unable to save note');}
    finally{setBusy(false);}
  }
  return <Modal wide title="Incident investigation" subtitle="Status, related releases, and activity history" onClose={onClose}>
    {loading && !data ? <div className="i-modal-loading"><RefreshCw className="spin" size={19}/> Loading incident…</div> : !data ? <div className="form-error">{error || 'Incident not found'}</div> : <div className="i-detail">
      <div className="i-detail-heading"><span className={`i-source-mark i-${data.incident.source}`}><SourceIcon source={data.incident.source}/></span>
        <div><div className="i-chipline"><Severity value={data.incident.severity}/><StateBadge status={data.incident.status}/><span className="i-mini-meta">{data.incident.project_name} · {data.incident.environment_name}</span></div>
          <h3>{data.incident.title}</h3><p>{data.incident.summary}</p></div></div>
      <div className="i-keyfacts"><div><small>Detected</small><strong>{longDate(data.incident.detected_at)}</strong></div><div><small>Source</small><strong>{data.incident.source}</strong></div>
        <div><small>Incident ID</small><strong className="i-mono">{data.incident.id.slice(0,8)}</strong></div></div>
      {data.incident.source !== 'deployment' && <Evidence data={data.regression}/>}
      <section className="i-activity"><div className="i-section-title"><Clock3 size={17}/><strong>Investigation timeline</strong><small>{data.timeline.length} events</small></div>
        <div className="i-event-list">{data.timeline.map(item=><div className="i-event" key={item.id}><span className={`i-event-icon i-event-${item.kind}`}>{item.kind === 'resolved' ? <Check size={14}/> : item.kind === 'comment' ? <MessageSquare size={14}/> : item.kind === 'acknowledged' ? <ClipboardCheck size={14}/> : <AlertCircle size={14}/>}</span>
          <div><strong>{item.kind === 'comment' ? (item.author ?? 'Team member') : item.kind.charAt(0).toUpperCase()+item.kind.slice(1)}</strong><p>{item.message}</p><small>{longDate(item.created_at)}</small></div></div>)}</div>
      </section>
      {editable && <form className="i-comment" onSubmit={addComment}><FormField label="Add an investigation note"><textarea required minLength={2} maxLength={1000} rows={3} placeholder="What did you observe? What changed?" value={comment} onChange={e=>setComment(e.target.value)}/></FormField><div className="i-comment-submit"><Button variant="secondary" disabled={busy || comment.trim().length<2} type="submit"><MessageSquare size={15}/> Add note</Button></div></form>}
      {error && <div className="form-error"><AlertCircle size={16}/>{error}</div>}
      <div className="modal-actions i-detail-actions"><Button variant="secondary" onClick={onClose}>Close</Button>{editable && data.incident.status === 'open' && <Button variant="secondary" disabled={busy} onClick={()=>void transition('acknowledge')}><ClipboardCheck size={15}/> Acknowledge</Button>}
        {editable && data.incident.status !== 'resolved' && <Button disabled={busy} onClick={()=>void transition('resolve')}><CheckCheck size={15}/> Resolve incident</Button>}</div>
    </div>}
  </Modal>;
}
function Rules({ projects, notify }: { projects: Project[]; notify: Notify }) {
  const [projectId,setProjectId]=useState(projects[0]?.id ?? '');
  const [rules,setRules]=useState<IncidentRules | null>(null);
  const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;setRules(null);setError('');if(projectId)api<IncidentRules>(`/projects/${projectId}/incident-rules`).then(v=>{if(active)setRules(v);}).catch(e=>{if(active)setError(e instanceof Error ?e.message:'Unable to load rules');});return()=>{active=false;};},[projectId]);
  async function save(e:FormEvent){e.preventDefault();if(!rules)return;setBusy(true);setError('');try {const saved=await send<IncidentRules>(`/projects/${projectId}/incident-rules`,'PUT',rules);setRules(saved);notify('Detection rules saved');}catch(e){setError(e instanceof Error?e.message:'Unable to save rules');}finally{setBusy(false);}}
  function toggle(field: keyof IncidentRules){ if(rules && typeof rules[field]==='boolean')setRules({...rules,[field]:!rules[field]}); }
  function number(field:'failure_threshold'|'api_error_threshold'|'minimum_samples',value:number){if(rules)setRules({...rules,[field]:value});}
  return <div className="i-panel"><div className="i-panel-title"><div><h2>Detection and alert rules</h2><p>Configure thresholds separately for each project.</p></div><Settings2 size={20}/></div>
    {!projects.length?<EmptyState icon={<Settings2 size={24}/>} title="Create a project to set rules" description="Incident rules are configured per project."/>:<>
      <FormField label="Project"><select value={projectId} onChange={e=>setProjectId(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField>
      {rules && <form onSubmit={save}><div className="i-rule-grid"><div><h3>Automatic detection</h3>{([
        ['monitor_enabled','Monitor outages','Open when repeated HTTP checks fail'],
        ['deployment_enabled','Failed deployments','Open when a deployment enters failed status'],
        ['metrics_enabled','API error spikes','Open when HTTP 5xx traffic crosses the threshold'],
      ] as const).map(([key,title,hint])=><label className="i-toggle-row" key={key}><span><strong>{title}</strong><small>{hint}</small></span><input type="checkbox" checked={rules[key]} onChange={()=>toggle(key)}/></label>)}</div>
      <div><h3>Thresholds</h3><FormField label="Consecutive monitor failures (2–10)"><input type="number" min={2} max={10} required value={rules.failure_threshold} onChange={e=>number('failure_threshold',Number(e.target.value))}/></FormField>
        <FormField label="HTTP 5xx rate threshold (5–80%)"><input type="number" min={5} max={80} required value={rules.api_error_threshold} onChange={e=>number('api_error_threshold',Number(e.target.value))}/></FormField>
        <FormField label="Minimum 5-minute samples (20–1000)"><input type="number" min={20} max={1000} required value={rules.minimum_samples} onChange={e=>number('minimum_samples',Number(e.target.value))}/></FormField></div></div>
      <div className="i-rules-subtitle"><Bell size={16}/><strong>Notification preferences</strong><small>Requires server-side channel setup</small></div>
      <div className="i-rule-checks">{([
        ['notify_email','Email'],['notify_discord','Discord'],['notify_webhook','Signed webhook'],
      ] as const).map(([key,title])=><label key={key}><input type="checkbox" checked={rules[key]} onChange={()=>toggle(key)}/>{title}</label>)}</div>
      <div className="i-rule-save"><span>Changes apply to future detections and notifications.</span><Button type="submit" loading={busy}>Save rules <ArrowRight size={16}/></Button></div></form>}
      {error && <p className="form-error">{error}</p>}
    </>}</div>;
}
function Alerts({ projects, refreshKey }: { projects: Project[]; refreshKey: number }) {
  const [projectId,setProjectId]=useState(''); const [status,setStatus]=useState<AlertChannelStatus | null>(null);
  const [deliveries,setDeliveries]=useState<AlertDelivery[]>([]); const [error,setError]=useState('');
  useEffect(()=>{let active=true; Promise.all([api<AlertChannelStatus>('/alerts/channels'),api<AlertDelivery[]>(`/alerts/deliveries${projectId?`?project_id=${projectId}`:''}`)]).then(([channels,rows])=>{if(active){setStatus(channels);setDeliveries(rows);}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Could not load delivery history');});return()=>{active=false;};},[projectId,refreshKey]);
  return <div className="i-panel"><div className="i-panel-title"><div><h2>Notification delivery</h2><p>Provider configuration is stored on the server, never in the browser.</p></div><Bell size={20}/></div>
    <div className="i-channel-grid">{([
      ['email','Email via Resend',<Bell size={19}/>],['discord','Discord webhook',<MessageSquare size={19}/>],['webhook','Signed HTTPS webhook',<Webhook size={19}/>],
    ] as const).map(([key,title,icon])=><div className="i-channel" key={key}><span className="i-channel-icon">{icon}</span><strong>{title}</strong><span className={`i-channel-state ${status?.[key]?'connected':''}`}><span/>{status?.[key]?'Configured':'Not configured'}</span></div>)}</div>
    <div className="i-delivery-top"><h3>Recent deliveries</h3><select aria-label="Filter notification project" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">All projects</option>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></div>
    {!deliveries.length?<div className="i-empty-deliveries"><Bell size={21}/><strong>No alert deliveries yet</strong><span>Alerts are queued when incidents open or resolve and an outbound channel is configured.</span></div>:<div className="i-delivery-table"><table className="data-table"><thead><tr><th>Channel</th><th>Status</th><th>Attempts</th><th>Response</th><th>Created</th></tr></thead><tbody>{deliveries.map(row=><tr key={row.id}><td className="medium-text">{row.channel}</td><td><span className={`i-delivery-status i-delivery-${row.status}`}>{row.status}</span></td><td>{row.attempts}/5</td><td title={row.last_error??undefined}>{row.last_http_status??'—'}</td><td>{relativeTime(row.created_at)}</td></tr>)}</tbody></table></div>}
    {error && <p className="form-error">{error}</p>}
    <p className="i-note"><ShieldCheck size={16}/> Channels are opt-in. Failed attempts are retried with backoff and stop after five attempts. No credentials or recipients are returned by the API.</p>
  </div>;
}
export function IncidentsPage({ projects,user,refreshKey,notify }: {projects:Project[];user:User;refreshKey:number;notify:Notify}) {
  const [tab,setTab]=useState<Tab>('active'); const [projectId,setProjectId]=useState('');
  const [filter,setFilter]=useState('active'); const [incidents,setIncidents]=useState<Incident[]>([]);
  const [summary,setSummary]=useState<IncidentSummary | null>(null);
  const [loading,setLoading]=useState(true);const [error,setError]=useState(''); const [selected,setSelected]=useState<string | null>(null);
  const load=useCallback(async()=>{
    setError('');const query=projectId?`&project_id=${projectId}`:'';
    try {const [list,stats]=await Promise.all([
      api<Incident[]>(`/incidents?status=${filter}${query}`),api<IncidentSummary>(`/incidents/summary?${projectId?`project_id=${projectId}`:''}`),
    ]);setIncidents(list);setSummary(stats);}catch(err){setError(err instanceof Error?err.message:'Failed to load incidents');}
    finally{setLoading(false);}
  },[projectId,filter]);
  useEffect(()=>{void load();},[load,refreshKey]);
  const editable=canWrite(user.role);const admin=canAdmin(user.role);
  return <div className="page-stack i-page">
    <div className="page-header"><div><div className="eyebrow">INCIDENT INTELLIGENCE</div><h1>Investigate with context.</h1><p>Detect outages, connect release changes and coordinate responses in one place.</p></div>
      <div className="header-actions"><Button variant="secondary" onClick={()=>void load()}><RefreshCw size={17}/> Refresh</Button></div></div>
    <div className="i-summary-grid">
      <div className="i-summary-card"><div><span>Unacknowledged</span><AlertCircle size={18}/></div><strong>{summary?.open??'—'}</strong><small>Incidents needing attention</small></div>
      <div className="i-summary-card"><div><span>Investigating</span><ClipboardCheck size={18}/></div><strong>{summary?.acknowledged??'—'}</strong><small>Being handled by your team</small></div>
      <div className="i-summary-card"><div><span>Resolved · 7 days</span><CheckCircle2 size={18}/></div><strong>{summary?.resolved_7d??'—'}</strong><small>Recently closed incidents</small></div>
      <div className="i-summary-card"><div><span>Mean resolution · 7 days</span><Clock3 size={18}/></div><strong>{summary?.avg_resolution_minutes_7d==null?'—':`${Math.round(summary.avg_resolution_minutes_7d)}m`}</strong><small>Across recently resolved incidents</small></div>
    </div>
    <div className="i-tabs"><button className={tab==='active'?'chosen':''} onClick={()=>setTab('active')}><ShieldAlert size={16}/> Incidents</button>
      {admin && <button className={tab==='rules'?'chosen':''} onClick={()=>setTab('rules')}><Settings2 size={16}/> Detection rules</button>}
      {admin && <button className={tab==='alerts'?'chosen':''} onClick={()=>setTab('alerts')}><Bell size={16}/> Alert deliveries</button>}</div>
    {tab==='rules' && admin ? <Rules projects={projects} notify={notify}/> : tab==='alerts' && admin ? <Alerts projects={projects} refreshKey={refreshKey}/> : <div className="i-panel">
      <div className="i-list-top"><div><h2>Incident register</h2><p>Detailed history of events and team investigations.</p></div><div className="i-list-filters">
        <select aria-label="Filter incidents by project" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">All projects</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select aria-label="Filter incidents by status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="active">Active incidents</option><option value="open">Open only</option><option value="acknowledged">Investigating</option><option value="resolved">Resolved</option><option value="all">All statuses</option></select>
      </div></div>
      {error && <div className="form-error"><XCircle size={16}/>{error}</div>}
      {loading && !incidents.length ? <div className="i-modal-loading"><RefreshCw size={17} className="spin"/> Loading incidents…</div>:
        !incidents.length ? <EmptyState icon={<ShieldCheck size={27}/>} title="Nothing to investigate" description="When monitoring checks, failed deployments, or API error spikes trigger an incident, it will appear here."/> :
        <div className="i-incidents">{incidents.map(item=><button type="button" onClick={()=>setSelected(item.id)} className="i-incident-row" key={item.id}>
          <span className={`i-source-mark i-${item.source}`}><SourceIcon source={item.source}/></span>
          <span className="i-incident-body"><span className="i-incident-main"><strong>{item.title}</strong><Severity value={item.severity}/></span><span className="i-incident-secondary">{item.project_name} <span>·</span> {item.environment_name} <span>·</span> {relativeTime(item.detected_at)}</span><span className="i-incident-summary">{item.summary}</span></span>
          <span className="i-incident-end"><StateBadge status={item.status}/><ChevronRight size={17}/></span>
        </button>)}</div>}
      {incidents.length===100&&<div className="i-table-foot">Showing the latest 100 incidents. Use project and status filters to narrow results.</div>}
    </div>}
    {selected && <Detail id={selected} refreshKey={refreshKey} editable={editable} notify={notify} onClose={()=>setSelected(null)} onUpdated={load}/>}
    <div className="i-footer-info"><ShieldCheck size={15}/> Alerts are designed to support investigation, not to prove that a release caused an outage.</div>
  </div>;
}
