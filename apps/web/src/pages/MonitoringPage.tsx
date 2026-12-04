import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, ArrowUpRight, Check, CircleAlert, Clock3, Code2, Copy, Gauge, Globe2, HeartPulse, KeyRound, Pause, Play, Plus, RefreshCw, Server, ShieldCheck, Trash2 } from 'lucide-react';
import { api, send } from '../lib/api';
import type { Environment, IngestToken, Monitor, MonitorCheck, MonitorSummary, Performance, Project, User } from '../lib/types';
import { canAdmin, canWrite, longDate, relativeTime } from '../lib/utils';
import { Button, EmptyState, FormField, Modal, NewButton, Pill } from '../components/Elements';

type Tab = 'checks' | 'performance' | 'integrations';
type Notify = (message: string, error?: boolean) => void;
const number = (value: number | null | undefined, suffix = '') => value == null ? '—' : `${Math.round(value).toLocaleString()}${suffix}`;

function MonitorBadge({ monitor }: { monitor: Monitor }) {
  const kind = !monitor.enabled ? 'paused' : monitor.last_status;
  const text = kind === 'up' ? 'Operational' : kind === 'down' ? 'Degraded' : kind === 'paused' ? 'Paused' : 'Awaiting check';
  return <span className={`m-badge m-${kind}`}><span className="m-status-dot"/>{text}</span>;
}

function VerticalBars({ values, errors = [] }: { values: number[]; errors?: number[] }) {
  const max = Math.max(1, ...values);
  return <div className="m-bars" role="img" aria-label="Request traffic chart">
    {values.map((value, index) => <div className="m-bar-track" key={index} title={`${value} requests${errors[index] ? `, ${errors[index]} errors` : ''}`}>
      <span className="m-bar-fill" style={{ height: `${Math.max(value ? 3 : 0, value / max * 100)}%` }} />
      {errors[index] > 0 && <span className="m-bar-error" style={{ height: `${Math.max(2, errors[index] / max * 100)}%` }} />}
    </div>)}
  </div>;
}

function AddMonitor({ projects, onClose, onSave }: {
  projects: Project[]; onClose: () => void;
  onSave: (input: { project_id: string; environment_id: string; name: string; url: string; method: string; interval_seconds: number; timeout_seconds: number; expected_status: number }) => Promise<void>;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [environmentId, setEnvironmentId] = useState('');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [method, setMethod] = useState('GET');
  const [intervalSeconds, setIntervalSeconds] = useState(60);
  const [timeoutSeconds, setTimeoutSeconds] = useState(10);
  const [expectedStatus, setExpectedStatus] = useState(200);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setEnvironmentId('');
    if (projectId) api<Environment[]>(`/projects/${projectId}/environments`).then(result => {
      if (active) { setEnvironments(result); setEnvironmentId(result.find(item => item.is_production)?.id || result[0]?.id || ''); }
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load environments'); });
    return () => { active = false; };
  }, [projectId]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await onSave({ project_id: projectId, environment_id: environmentId, name, url, method, expected_status: expectedStatus, interval_seconds: intervalSeconds, timeout_seconds: timeoutSeconds });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create monitor'); }
    finally { setBusy(false); }
  }
  return <Modal title="Add a health check" subtitle="Verify a public HTTPS endpoint on a recurring schedule." onClose={onClose}>
    <form className="modal-form" onSubmit={submit}>
      <div className="form-row"><FormField label="Project"><select required value={projectId} onChange={e => setProjectId(e.target.value)}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField>
        <FormField label="Environment"><select required value={environmentId} onChange={e => setEnvironmentId(e.target.value)}><option value="" disabled>Select target</option>{environments.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></FormField></div>
      <FormField label="Monitor name"><input required minLength={2} maxLength={100} autoFocus placeholder="Public API health" value={name} onChange={e => setName(e.target.value)}/></FormField>
      <FormField label="HTTPS endpoint" hint="Public HTTPS on port 443 only. Local/private hosts, query strings and redirects are blocked."><input required type="url" maxLength={1024} placeholder="https://service.example.com/health" value={url} onChange={e => setUrl(e.target.value)}/></FormField>
      <div className="form-row"><FormField label="Method"><select value={method} onChange={e => setMethod(e.target.value)}><option>GET</option><option>HEAD</option></select></FormField>
        <FormField label="Expected HTTP status"><input type="number" min={100} max={599} required value={expectedStatus} onChange={e => setExpectedStatus(Number(e.target.value))}/></FormField></div>
      <div className="form-row"><FormField label="Check interval"><select value={intervalSeconds} onChange={e => setIntervalSeconds(Number(e.target.value))}><option value={60}>Every minute</option><option value={300}>Every 5 minutes</option><option value={600}>Every 10 minutes</option><option value={1800}>Every 30 minutes</option><option value={3600}>Every hour</option></select></FormField>
        <FormField label="Request timeout"><select value={timeoutSeconds} onChange={e => setTimeoutSeconds(Number(e.target.value))}><option value={5}>5 seconds</option><option value={10}>10 seconds</option><option value={15}>15 seconds</option><option value={20}>20 seconds</option></select></FormField></div>
      {error && <p className="form-error"><CircleAlert size={16}/>{error}</p>}
      <div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!environmentId} type="submit">Create monitor <ArrowRight size={16}/></Button></div>
    </form>
  </Modal>;
}

function MonitorDetails({ monitor, editable, admin, onClose, onChange, onDelete }: {
  monitor: Monitor; editable: boolean; admin: boolean; onClose: () => void;
  onChange: (id: string, action: 'run' | 'toggle') => Promise<void>;
  onDelete: (monitor: Monitor) => Promise<void>;
}) {
  const [checks, setChecks] = useState<MonitorCheck[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; api<MonitorCheck[]>(`/monitors/${monitor.id}/checks?limit=80`).then(data => { if (active) setChecks(data); }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load history'); }); return () => { active = false; }; }, [monitor.id]);
  async function action(kind: 'run' | 'toggle') {
    setBusy(true); setError(''); try { await onChange(monitor.id, kind); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update monitor'); }
    finally { setBusy(false); }
  }
  const sorted = [...checks].reverse();
  return <Modal wide title={monitor.name} subtitle={`${monitor.project_name} / ${monitor.environment_name}`} onClose={onClose}>
    <div className="m-detail">
      <div className="m-detail-header"><MonitorBadge monitor={monitor}/><span className="m-details-url" title={monitor.url}>{monitor.url}</span><a href={monitor.url} target="_blank" rel="noopener noreferrer" aria-label="Open monitored URL"><ArrowUpRight size={18}/></a></div>
      <div className="m-detail-summary"><span><strong>{number(monitor.uptime_24h, '%')}</strong><small>24h uptime</small></span><span><strong>{number(monitor.last_latency_ms, ' ms')}</strong><small>Last latency</small></span><span><strong>{monitor.last_http_status ?? '—'}</strong><small>HTTP status</small></span><span><strong>{monitor.consecutive_failures}</strong><small>Failed in a row</small></span></div>
      <div className="m-section-subhead"><strong>Recent checks</strong><span>{checks.length} latest results · newest on right</span></div>
      <div className="m-timeline" role="img" aria-label="Recent check results"><div className="m-timeline-bars">{sorted.length ? sorted.map(check => <span key={check.id} title={`${longDate(check.checked_at)} · ${check.status} · ${check.latency_ms ?? '—'}ms`} className={`m-check-mark m-${check.status}`}/>) : <div className="m-check-empty">No checks recorded yet. The scheduler runs approximately every 10 seconds.</div>}</div></div>
      {checks.length > 0 && <div className="m-history"><div className="m-history-head"><span>Time</span><span>Result</span><span>HTTP</span><span>Latency</span></div>{checks.slice(0, 8).map(check => <div className="m-history-line" key={check.id}><span title={check.error_message || undefined}>{relativeTime(check.checked_at)}</span><strong className={`m-check-text m-${check.status}`}>{check.status === 'up' ? 'Healthy' : 'Failed'}</strong><span>{check.http_status ?? '—'}</span><span>{number(check.latency_ms, ' ms')}</span></div>)}</div>}
      {error && <p className="form-error">{error}</p>}
      <div className="m-detail-actions"><span className="m-hint">{monitor.enabled ? `Automatic checks every ${monitor.interval_seconds / 60} min` : 'Automatic checks paused'}</span>
        {admin && <Button variant="danger" type="button" disabled={busy} onClick={() => void onDelete(monitor)}><Trash2 size={15}/> Delete</Button>}
        {editable && <Button variant="secondary" type="button" disabled={busy} onClick={() => void action('toggle')}>{monitor.enabled ? <Pause size={15}/> : <Play size={15}/>} {monitor.enabled ? 'Pause' : 'Resume'}</Button>}
        {editable && monitor.enabled && <Button type="button" loading={busy} onClick={() => void action('run')}><RefreshCw size={15}/> Check now</Button>}
      </div>
    </div>
  </Modal>;
}

function TokenPanel({ project, notify }: { project: Project; notify: Notify }) {
  const [tokens, setTokens] = useState<IngestToken[]>([]);
  const [label, setLabel] = useState('Production pipeline');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => api<IngestToken[]>(`/projects/${project.id}/ingest-tokens`).then(setTokens).catch(err => setError(err instanceof Error ? err.message : 'Failed to load tokens')), [project.id]);
  useEffect(() => { setSecret(''); void load(); }, [load]);
  async function generate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { const issued = await send<{ token: string; credential: IngestToken }>(`/projects/${project.id}/ingest-tokens`, 'POST', { label }); setSecret(issued.token); await load(); notify('Ingestion token created'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to issue token'); }
    finally { setBusy(false); }
  }
  async function revoke(item: IngestToken) {
    if (!window.confirm(`Revoke ${item.label}? Pipelines using this token will stop reporting immediately.`)) return;
    try { await send<null>(`/projects/${project.id}/ingest-tokens/${item.id}`, 'DELETE'); setSecret(''); await load(); notify('Token revoked'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to revoke token'); }
  }
  return <div className="m-token-body"><div className="m-token-intro"><span className="m-iconbox purple"><KeyRound size={20}/></span><div><h3>Connect your deployment pipeline</h3><p>Project-scoped bearer tokens let CI tools report releases and API telemetry without sharing a user session.</p></div></div>
    <form onSubmit={generate} className="m-token-form"><FormField label="Token label"><input required minLength={2} maxLength={80} value={label} onChange={e => setLabel(e.target.value)}/></FormField><Button loading={busy} type="submit"><Plus size={16}/> Generate token</Button></form>
    {secret && <div className="m-secret"><div><Check size={16}/><strong>Copy this token now</strong><span>It will not be shown again.</span></div><div className="m-secret-line"><code>{secret}</code><button type="button" aria-label="Copy token" onClick={() => { void navigator.clipboard.writeText(secret).then(() => notify('Token copied')).catch(() => notify('Copy failed', true)); }}><Copy size={16}/></button></div></div>}
    {error && <p className="form-error">{error}</p>}
    <div className="m-section-subhead"><strong>Access tokens</strong><span>{tokens.filter(t => !t.revoked_at).length} active</span></div>
    {tokens.length ? <div className="m-token-list">{tokens.map(token => <div className="m-token-row" key={token.id}><div className="m-iconbox"><KeyRound size={17}/></div><div className="m-token-label"><strong>{token.label}</strong><small>{token.token_prefix}… · Created {relativeTime(token.created_at)} · {token.last_used_at ? `Last used ${relativeTime(token.last_used_at)}` : 'Never used'}</small></div>{token.revoked_at ? <span className="m-muted">Revoked</span> : <button className="m-quiet-danger" onClick={() => void revoke(token)}>Revoke</button>}</div>)}</div> : <p className="m-muted m-padding">No API tokens created yet.</p>}
    <div className="m-api-tip"><ShieldCheck size={18}/><span>Use a unique token per CI pipeline. Keep the token in your CI secret store, never in source code or browser JavaScript. See the README for request examples.</span></div>
  </div>;
}

export function MonitoringPage({ projects, user, refreshKey, notify }: { projects: Project[]; user: User; refreshKey: number; notify: Notify }) {
  const [tab, setTab] = useState<Tab>('checks');
  const [projectId, setProjectId] = useState('all');
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [summary, setSummary] = useState<MonitorSummary | null>(null);
  const [performance, setPerformance] = useState<Performance | null>(null);
  const [selected, setSelected] = useState<Monitor | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const editable = canWrite(user.role);
  const admin = canAdmin(user.role);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const projectFilter = projectId === 'all' ? '' : `?project_id=${projectId}`;
      const [list, stats, metrics] = await Promise.all([
        api<Monitor[]>(`/monitors${projectFilter}`),
        api<MonitorSummary>(`/monitors/summary${projectFilter}`),
        api<Performance>(`/performance?hours=24${projectId === 'all' ? '' : `&project_id=${projectId}`}`),
      ]);
      setMonitors(list); setSummary(stats); setPerformance(metrics); setError('');
      setSelected(current => current ? list.find(item => item.id === current.id) || null : null);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load monitoring data'); }
    finally { setLoading(false); }
  }, [projectId]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  const projectForTokens = projects.find(project => project.id === projectId) || projects[0];
  async function saveMonitor(input: { project_id: string; environment_id: string; name: string; url: string; method: string; interval_seconds: number; timeout_seconds: number; expected_status: number }) {
    await send<Monitor>('/monitors', 'POST', input);
    setShowForm(false); notify('Health check created'); await load();
  }
  async function changeMonitor(id: string, action: 'run' | 'toggle') {
    const current = monitors.find(m => m.id === id);
    if (!current) return;
    if (action === 'run') { await send<null>(`/monitors/${id}/run`, 'POST'); notify('Check queued'); }
    else { await send<Monitor>(`/monitors/${id}`, 'PATCH', { enabled: !current.enabled }); notify(current.enabled ? 'Monitoring paused' : 'Monitoring resumed'); }
    await load();
  }
  async function deleteMonitor(monitor: Monitor) {
    if (!window.confirm(`Delete ${monitor.name} and its entire check history?`)) return;
    try { await send<null>(`/monitors/${monitor.id}`, 'DELETE'); setSelected(null); notify('Monitor removed'); await load(); }
    catch (err) { notify(err instanceof Error ? err.message : 'Unable to delete monitor', true); }
  }
  const canCreate = editable && projects.length > 0;
  const errorRate = performance?.metrics.requests ? performance.metrics.errors / performance.metrics.requests * 100 : null;
  return <div className="page-stack">
    <div className="page-header"><div><div className="eyebrow">OBSERVABILITY / MONITORING</div><h1>Service health</h1><p>Know when an application is slow, unavailable, or recovering.</p></div>
      <div className="header-actions"><Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''}/> Refresh</Button>{canCreate && <NewButton onClick={() => setShowForm(true)}>Add monitor</NewButton>}</div></div>
    <div className="m-tabs-row"><div className="m-tabs" role="tablist" aria-label="Monitoring sections"><button role="tab" aria-selected={tab === 'checks'} className={tab === 'checks' ? 'active' : ''} onClick={() => setTab('checks')}><HeartPulse size={16}/> Health checks</button><button role="tab" aria-selected={tab === 'performance'} className={tab === 'performance' ? 'active' : ''} onClick={() => setTab('performance')}><Gauge size={16}/> API performance</button>{admin && <button role="tab" aria-selected={tab === 'integrations'} className={tab === 'integrations' ? 'active' : ''} onClick={() => setTab('integrations')}><KeyRound size={16}/> Integrations</button>}</div>
      <label className="m-project-filter"><span>Project</span><select aria-label="Filter by project" value={projectId} onChange={e => setProjectId(e.target.value)}><option value="all">All projects</option>{projects.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label></div>
    {error && <div className="m-error"><CircleAlert size={18}/>{error}</div>}
    {tab === 'checks' && <>
      <div className="m-stat-grid"><div className="m-stat"><span className="m-iconbox blue"><Server size={19}/></span><p>Active checks</p><strong>{summary?.active ?? '—'}</strong><small>{summary?.total ?? '—'} configured</small></div>
        <div className="m-stat"><span className="m-iconbox mint"><Check size={19}/></span><p>Operational</p><strong>{summary?.up ?? '—'}</strong><small>Last recorded probe succeeded</small></div>
        <div className="m-stat"><span className="m-iconbox red"><CircleAlert size={19}/></span><p>Degraded</p><strong>{summary?.down ?? '—'}</strong><small>Last probe did not match</small></div>
        <div className="m-stat"><span className="m-iconbox purple"><Activity size={19}/></span><p>Uptime · 24h</p><strong>{number(summary?.uptime_24h, '%')}</strong><small>{number(summary?.checks_24h)} probes observed</small></div></div>
      <section className="panel m-monitor-panel"><div className="panel-head"><div><h2>All health checks</h2><p>Live availability and response times across monitored services</p></div><Pill>{monitors.length} monitors</Pill></div>
        {monitors.length ? <div className="m-monitor-list">{monitors.map(monitor => <button key={monitor.id} onClick={() => setSelected(monitor)} className="m-monitor-row"><div className={`m-monitor-icon ${monitor.last_status === 'down' ? 'down' : ''}`}><Globe2 size={20}/></div><div className="m-monitor-title"><strong>{monitor.name}</strong><span>{monitor.project_name} <i/> {monitor.environment_name} <i/> {monitor.url}</span></div><div className="m-monitor-value"><strong>{number(monitor.last_latency_ms, ' ms')}</strong><small>Response time</small></div><div className="m-monitor-value"><strong>{number(monitor.uptime_24h, '%')}</strong><small>Uptime / 24h</small></div><MonitorBadge monitor={monitor}/><ArrowUpRight size={17} color="#98a7b8"/></button>)}</div> : <EmptyState title="No monitors yet" description="Create your first public HTTPS check to see availability, latency and outage history." icon={<HeartPulse size={26}/>} action={canCreate ? <NewButton onClick={() => setShowForm(true)}>Create a monitor</NewButton> : undefined}/>}
      </section>
      <div className="m-info-band"><ShieldCheck size={19}/><div><strong>Safe monitoring by default</strong><p>Only public HTTPS endpoints on port 443 are allowed. DNS addresses are validated and pinned; redirects and proxy use are disabled. Private network targets require a future dedicated agent.</p></div></div>
    </>}
    {tab === 'performance' && <>
      <div className="m-stat-grid"><div className="m-stat"><span className="m-iconbox blue"><Activity size={19}/></span><p>Requests · 24h</p><strong>{number(performance?.metrics.requests)}</strong><small>Ingested HTTP samples</small></div>
        <div className="m-stat"><span className="m-iconbox purple"><Clock3 size={19}/></span><p>Average latency</p><strong>{number(performance?.metrics.avg_latency_ms, ' ms')}</strong><small>Mean request time</small></div>
        <div className="m-stat"><span className="m-iconbox orange"><Gauge size={19}/></span><p>P95 latency</p><strong>{number(performance?.metrics.p95_latency_ms, ' ms')}</strong><small>95th percentile</small></div>
        <div className="m-stat"><span className="m-iconbox red"><CircleAlert size={19}/></span><p>Server error rate</p><strong>{errorRate == null ? '—' : `${errorRate.toFixed(1)}%`}</strong><small>HTTP 5xx responses</small></div></div>
      <section className="panel"><div className="panel-head"><div><h2>Request volume</h2><p>Ingested traffic from the last 24 hours</p></div><div className="m-legend"><span><i className="m-legend-blue"/> Requests</span><span><i className="m-legend-red"/> Errors</span></div></div>
        <div className="m-chart-wrap">{performance?.trend.length ? <VerticalBars values={performance.trend.map(p => p.requests)} errors={performance.trend.map(p => p.errors)} /> : <div className="m-chart-empty"><Code2 size={24}/><strong>No telemetry reported yet</strong><p>Connect an ingestion token and send HTTP samples to populate this chart.</p></div>}</div>
        {performance?.trend.length ? <div className="m-chart-labels"><span>{new Date(performance.trend[0].bucket).toLocaleString(undefined, {month:'short',day:'numeric',hour:'numeric'})}</span><span>Now</span></div> : null}</section>
      <section className="panel"><div className="panel-head"><div><h2>Endpoint performance</h2><p>Most-requested routes and average response times</p></div></div><div className="table-scroll"><table className="data-table m-perf-table"><thead><tr><th>Endpoint</th><th>Requests</th><th>Errors (5xx)</th><th>Avg latency</th></tr></thead><tbody>{performance?.routes.map(row => <tr key={`${row.method}:${row.route}`}><td><span className="m-http-method">{row.method}</span><strong className="m-route">{row.route}</strong></td><td>{row.requests.toLocaleString()}</td><td>{row.errors.toLocaleString()}</td><td>{number(row.avg_latency_ms, ' ms')}</td></tr>)}</tbody></table>{!performance?.routes.length && <div className="m-inline-empty">Route metrics will appear after applications submit telemetry.</div>}</div></section>
    </>}
    {tab === 'integrations' && admin && <section className="panel"><div className="panel-head"><div><h2>Pipeline ingestion</h2><p>Generate scoped credentials for deployment and API metric events</p></div></div>{projectForTokens ? <><div className="m-integration-project"><span>Selected project</span><strong>{projectForTokens.name}</strong><Pill>{projectForTokens.slug}</Pill></div><TokenPanel key={projectForTokens.id} project={projectForTokens} notify={notify}/></> : <EmptyState icon={<KeyRound size={25}/>} title="Create a project first" description="Each ingestion token belongs to a project."/>}</section>}
    {showForm && <AddMonitor projects={projects} onClose={() => setShowForm(false)} onSave={saveMonitor}/>}
    {selected && <MonitorDetails monitor={selected} editable={editable} admin={admin} onClose={() => setSelected(null)} onChange={changeMonitor} onDelete={deleteMonitor}/>}
  </div>;
}
