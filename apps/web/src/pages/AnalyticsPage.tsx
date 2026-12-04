import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowUpRight, BarChart3, CheckCircle2, Clock3, GitBranch, HeartPulse, ShieldAlert, TrendingUp, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import type { AnalyticsReport, Project } from '../lib/types';
import { Button, EmptyState } from '../components/Elements';

import type { ReactNode } from 'react';

type Notify = (message: string, error?: boolean) => void;
const integer = (n:number) => new Intl.NumberFormat('en-US').format(n);
function duration(n:number|null) {
  if(n===null)return '—';
  if(n>=1440)return `${(n/1440).toFixed(1)}d`;
  if(n>=60)return `${(n/60).toFixed(1)}h`;
  return `${Math.round(n)}m`;
}
function DayBars({report}:{report:AnalyticsReport}){
  const max=Math.max(1,...report.daily.map(p=>p.opened+p.resolved+p.failed_deployments));
  const stride=report.days===90?10:report.days===30?5:1;
  return <div className="f-chart-scroll"><div className="f-chart" role="img" aria-label={`Daily incident and deployment statistics across ${report.days} days`}>
    {report.daily.map((p,i)=><div className="f-chart-day" key={p.day} title={`${p.day}: ${p.opened} opened, ${p.resolved} resolved, ${p.deployments} releases`}>
      <div className="f-bars"><div className="f-bar f-bar-open" style={{height:`${Math.max(p.opened?4:0,p.opened/max*100)}%`}}/><div className="f-bar f-bar-resolved" style={{height:`${Math.max(p.resolved?4:0,p.resolved/max*100)}%`}}/><div className="f-bar f-bar-failed" style={{height:`${Math.max(p.failed_deployments?4:0,p.failed_deployments/max*100)}%`}}/></div>
      <span>{i%stride===0 ? p.day.slice(5):''}</span>
    </div>)}
  </div></div>;
}
function Stat({label,value,note,icon}:{label:string;value:string;note:string;icon:ReactNode}){
  return <div className="f-stat"><div className="f-stat-top"><span>{label}</span>{icon}</div><strong>{value}</strong><small>{note}</small></div>;
}
export function AnalyticsPage({projects,refreshKey,notify}:{projects:Project[];refreshKey:number;notify:Notify}){
  const [days,setDays]=useState<7|30|90>(30);
  const [projectId,setProjectId]=useState('');
  const [data,setData]=useState<AnalyticsReport|null>(null);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const load=useCallback(async()=>{
    setBusy(true);setError('');
    try{const params=new URLSearchParams({days:String(days)});if(projectId)params.set('project_id',projectId);
      setData(await api<AnalyticsReport>(`/analytics?${params.toString()}`));
    }catch(e){setError(e instanceof Error?e.message:'Unable to load analytics');}
    finally{setBusy(false);}
  },[days,projectId]);
  useEffect(()=>{void load();},[load,refreshKey]);
  const m=data?.scorecard;
  const success=m && m.deployments ? m.successful_deployments/m.deployments*100:null;
  const totalAlerts=m?(m.alert_delivered+m.alert_failed):0;
  const alerts=m&&totalAlerts? m.alert_delivered/totalAlerts*100:null;
  const csv=useMemo(()=>data ? ['day,incidents_opened,incidents_resolved,deployments,failed_deployments',...data.daily.map(x=>[x.day,x.opened,x.resolved,x.deployments,x.failed_deployments].join(','))].join('\r\n') : '',[data]);
  function exportCsv(){if(!data)return;const blob=new Blob([csv+'\r\n'],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');anchor.href=url;anchor.download=`breakline-analytics-${days}d.csv`;anchor.click();URL.revokeObjectURL(url);
    notify('Analytics CSV exported');}
  return <div className="page-stack f-page">
    <div className="page-header"><div><div className="eyebrow">RELIABILITY & RELEASES</div><h1>Analytics</h1><p>Measured signals from your deployments, incidents, probes, and alert deliveries.</p></div>
      <div className="header-actions"><Button variant="secondary" disabled={!data} onClick={exportCsv}><ArrowDownToLine size={16}/> Export CSV</Button><Button variant="secondary" disabled={busy} onClick={()=>void load()}><RefreshCw size={16} className={busy?'spin':''}/> Refresh</Button></div></div>
    <div className="f-filters"><label>Project <select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">All projects</option>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <div className="f-range" role="group" aria-label="Analytics time window">{([7,30,90] as const).map(d=><button key={d} className={days===d?'selected':''} onClick={()=>setDays(d)}>{d} days</button>)}</div>
      <span className="f-filters-caption">UTC calendar days · real data only</span></div>
    {error&&<div className="form-error">{error}</div>}
    {!data ? <div className="f-loading"><RefreshCw size={18} className="spin"/> Loading analytics…</div> : <>
      <div className="f-stats">
        <Stat label="Incidents detected" value={integer(m!.incidents)} note={`${integer(m!.active)} still active in this period`} icon={<ShieldAlert size={19}/>}/>
        <Stat label="Mean time to acknowledge" value={duration(m!.mean_acknowledgement_minutes)} note="Among acknowledged incidents" icon={<Clock3 size={19}/>}/>
        <Stat label="Mean time to resolve" value={duration(m!.mean_resolution_minutes)} note={`${integer(m!.resolved)} resolved incidents`} icon={<CheckCircle2 size={19}/>}/>
        <Stat label="Release success rate" value={success===null?'—':`${success.toFixed(1)}%`} note={`${integer(m!.successful_deployments)} of ${integer(m!.deployments)} deployments`} icon={<GitBranch size={19}/>}/>
      </div>
      <div className="f-grid-main"><section className="f-panel f-chart-panel"><div className="f-panel-heading"><div><span className="f-kicker">INCIDENT ACTIVITY</span><h2>Changes over time</h2><p>Daily incidents opened and resolved, alongside failed deployments.</p></div><TrendingUp size={21}/></div>
          <div className="f-legend"><span><i className="f-key f-key-open"/> Opened</span><span><i className="f-key f-key-resolved"/> Resolved</span><span><i className="f-key f-key-failed"/> Failed releases</span></div>
          <DayBars report={data}/></section>
        <section className="f-panel f-health-panel"><div className="f-panel-heading"><div><span className="f-kicker">SERVICE CONFIDENCE</span><h2>Delivery & uptime</h2></div><HeartPulse size={21}/></div>
          <div className="f-health-row"><div><small>Observed probe uptime</small><strong>{m!.uptime_percent===null?'—':`${m!.uptime_percent.toFixed(2)}%`}</strong><span>{integer(m!.checked_samples)} completed checks</span></div><Activity size={22}/></div>
          <div className="f-progress"><span style={{width:`${Math.max(0,Math.min(100,m!.uptime_percent??0))}%`}}/></div>
          <div className="f-health-row"><div><small>Alert delivery success</small><strong>{alerts===null?'—':`${alerts.toFixed(1)}%`}</strong><span>{integer(m!.alert_delivered)} delivered · {integer(m!.alert_failed)} failed</span></div><BarChart3 size={22}/></div>
          <div className="f-progress"><span style={{width:`${Math.max(0,Math.min(100,alerts??0))}%`}}/></div>
          <p className="f-health-foot">Uptime is calculated from stored check outcomes, not time-weighted availability. Failed alert attempts are final failed deliveries, not retries.</p></section></div>
      <section className="f-panel"><div className="f-panel-heading"><div><span className="f-kicker">PROJECT RISK</span><h2>Most affected projects</h2><p>Incident volume for the selected period, sorted by count.</p></div><ArrowUpRight size={21}/></div>
        {!data.impacted_projects.length?<EmptyState icon={<CheckCircle2 size={24}/>} title="No incident history in this window" description="Project comparisons appear as incidents are recorded."/>:
        <div className="f-impact-table"><div className="f-impact-row f-impact-head"><span>Project</span><span>Incidents</span><span>Critical</span><span>Avg. resolution</span></div>{data.impacted_projects.map(p=><div className="f-impact-row" key={p.id}><strong>{p.name}</strong><span>{integer(p.incidents)}</span><span>{integer(p.critical)}</span><span>{duration(p.avg_resolution_minutes)}</span></div>)}</div>}</section>
    </>}
  </div>;
}
