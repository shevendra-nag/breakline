import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, Boxes,
  CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, CircleAlert,
  Clock3, Cloud, Code2, ExternalLink, FolderKanban, GitBranch,
  Globe2, HeartPulse, LayoutDashboard, LoaderCircle, LockKeyhole,
  ShieldAlert, BarChart3, ShieldEllipsis,
  LogOut, Menu, MoreHorizontal, Plus, RefreshCw, Search, Server,
  Settings2, ShieldCheck, Sparkles, TrendingUp, UsersRound, X,
} from 'lucide-react';
import { api, send } from './lib/api';
import type { Deployment, DeploymentStatus, Environment, Overview, Project, Role, User } from './lib/types';
import { canAdmin, canWrite, displayStatus, initials, longDate, relativeTime, shortId } from './lib/utils';
import { Button, DeploymentTable, EmptyState, FormField, Logo, Modal, NewButton, Notice, Pill, ProjectAvatar, StatusBadge } from './components/Elements';
import { TrendChart } from './components/TrendChart';
import { MonitoringPage } from './pages/MonitoringPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GovernancePage } from './pages/GovernancePage';

type Section = 'overview' | 'analytics' | 'governance' | 'projects' | 'deployments' | 'monitoring' | 'incidents' | 'team' | 'settings';
type ModalType = 'project' | 'environment' | 'deployment' | 'member' | null;

const navItems = [
  { id: 'overview', name: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', name: 'Analytics', icon: BarChart3 },
  { id: 'projects', name: 'Projects', icon: Boxes },
  { id: 'monitoring', name: 'Monitoring', icon: HeartPulse },
  { id: 'incidents', name: 'Incidents', icon: ShieldAlert },
  { id: 'deployments', name: 'Deployments', icon: GitBranch },
  { id: 'team', name: 'Team members', icon: UsersRound },
  { id: 'governance', name: 'Governance', icon: ShieldEllipsis },
  { id: 'settings', name: 'Settings', icon: Settings2 },
] as const;

function AuthPage({ needsSetup, onAuthenticated }: { needsSetup: boolean; onAuthenticated: (user: User) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError('');
    try {
      const user = needsSetup
        ? await send<User>('/auth/setup', 'POST', { name, email, password, setup_token: token })
        : await send<User>('/auth/login', 'POST', { email, password });
      onAuthenticated(user);
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to sign in'); }
    finally { setPending(false); }
  }
  return <div className="auth-page">
    <div className="auth-left">
      <div className="auth-left-top"><Logo inverse /><span className="auth-edition">DEPLOYMENT INTELLIGENCE</span></div>
      <div className="auth-showcase">
        <div className="auth-tag"><span className="pulse-dot"/> Built for teams that ship</div>
        <h1>Every release.<br/><span>Under control.</span></h1>
        <p>A calmer way to understand deployments, follow changes, and keep a clear picture of what’s running.</p>
        <div className="auth-illustration" aria-hidden="true">
          <div className="auth-illustration-top"><span><span className="tiny-pulse" /> Release activity</span><MoreHorizontal size={18}/></div>
          <div className="illustration-row"><span className="illus-icon mint"><Check size={17}/></span><span><strong>API gateway</strong><small>production · v2.8.1</small></span><span className="illus-success">Deployed</span></div>
          <div className="illustration-row"><span className="illus-icon violet"><GitBranch size={17}/></span><span><strong>Web platform</strong><small>staging · v1.12.0</small></span><span className="illus-working">Running</span></div>
          <div className="illus-bars">{[24,37,29,47,38,58,44,62,53,71,61,80,69,93,75,84,68,96,83,90].map((height, i) => <span key={i} style={{ height: `${height}%` }}/>)}</div>
        </div>
      </div>
      <div className="auth-left-bottom"><span>Designed for visibility, built for reliability.</span><span>BREAKLINE / 01</span></div>
    </div>
    <main className="auth-right"><div className="auth-form-wrap">
      <div className="auth-mobile-brand"><Logo /></div>
      <div className="auth-heading"><div className="auth-overline">{needsSetup ? 'LET’S GET STARTED' : 'WELCOME BACK'}</div>
        <h2>{needsSetup ? 'Create your workspace' : 'Sign in to Breakline'}</h2>
        <p>{needsSetup ? 'Set up the first workspace administrator to start tracking deployments.' : 'Enter your credentials to access your deployment workspace.'}</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {needsSetup && <FormField label="Full name"><input autoComplete="name" required minLength={2} maxLength={80} placeholder="Your full name" value={name} onChange={e => setName(e.target.value)}/></FormField>}
        <FormField label="Email address"><input type="email" autoComplete="username" required placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)}/></FormField>
        <FormField label="Password" hint={needsSetup ? 'Use at least 12 characters.' : undefined}><input type="password" autoComplete={needsSetup ? 'new-password' : 'current-password'} required minLength={needsSetup ? 12 : 1} placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)}/></FormField>
        {needsSetup && <FormField label="Bootstrap token" hint="Use the secret you configured in BOOTSTRAP_TOKEN."><input required type="password" autoComplete="off" placeholder="Workspace setup secret" value={token} onChange={e => setToken(e.target.value)}/></FormField>}
        {error && <div className="form-error"><CircleAlert size={16}/>{error}</div>}
        <Button className="full-width auth-submit" type="submit" loading={pending}>{needsSetup ? 'Create workspace' : 'Sign in'}<ArrowRight size={17}/></Button>
      </form>
      <div className="auth-foot"><LockKeyhole size={15}/> Secure, private workspace access</div>
    </div></main>
  </div>;
}

function Sidebar({ section, setSection, user, onLogout, onClose }: { section: Section; setSection: (s: Section) => void; user: User; onLogout: () => void; onClose: () => void }) {
  return <aside className="sidebar">
    <div className="sidebar-brand"><Logo /><button className="sidebar-mobile-close icon-btn" onClick={onClose} aria-label="Close navigation"><X size={18}/></button></div>
    <div className="workspace-picker"><span className="workspace-avatar">B</span><span className="workspace-desc"><strong>My workspace</strong><small>Personal workspace</small></span><ChevronDown size={15} color="#9ba4b5"/></div>
    <div className="sidebar-label">WORKSPACE</div>
    <nav className="nav-list" aria-label="Main navigation">{navItems.filter(item => !['team','governance'].includes(item.id) || canAdmin(user.role)).map(item => {
      const Icon = item.icon;
      return <button key={item.id} className={`nav-item ${section === item.id ? 'active' : ''}`} onClick={() => { setSection(item.id); onClose(); }}><Icon size={19} strokeWidth={1.9}/><span>{item.name}</span>{section === item.id && <span className="active-indicator"/>}</button>;
    })}</nav>
    <div className="sidebar-fill"/>
    <div className="sidebar-bottom"><div className="sidebar-note"><div className="sidebar-note-icon"><Sparkles size={17}/></div><strong>Stay ahead of every release</strong><p>Deployment visibility, all in one place.</p></div>
      <div className="sidebar-profile"><span className="user-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><small>{user.role}</small></div><button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={onLogout}><LogOut size={17}/></button></div>
    </div>
  </aside>;
}

function StatCard({ label, value, icon, secondary, accent }: { label: string; value: string | number; icon: ReactNode; secondary: string; accent: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={`stat-icon ${accent}`}>{icon}</div></div>
    <div className="stat-value">{value}</div><div className="stat-foot">{secondary}</div></div>;
}

function OverviewPage({ overview, projects, onNewProject, onNewDeployment, onOpenDeployment, onProject, editable }: {
  overview: Overview | null; projects: Project[]; onNewProject: () => void; onNewDeployment: () => void;
  onOpenDeployment: (d: Deployment) => void; onProject: (p: Project) => void; editable: boolean;
}) {
  const m = overview?.metrics;
  const successRate = m && m.succeeded + m.failed > 0 ? Math.round(m.succeeded / (m.succeeded + m.failed) * 100) : null;
  return <div className="page-stack">
    <div className="page-header"><div><div className="eyebrow">WORKSPACE OVERVIEW</div><h1>Good to see you <span className="wave">✳</span></h1><p>Here’s what’s happening across your deployments.</p></div>
      <div className="header-actions">{editable && projects.length > 0 && <Button variant="secondary" onClick={onNewDeployment}><GitBranch size={17}/> New deployment</Button>}{editable && <NewButton onClick={onNewProject}>New project</NewButton>}</div></div>
    <div className="hero-banner"><div className="hero-copy"><div className="hero-kicker"><span className="hero-kicker-dot"/> RELEASE OPERATIONS</div><h2>Confidence in every<br/>deployment.</h2><p>One clear view of your releases, environments and everything that matters in between.</p>{editable && <button onClick={onNewProject}>Create a project <ArrowRight size={16}/></button>}</div><div className="hero-graphic" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-signal"><span className="hs-tiny">RELEASE TRACKING</span><div className="hs-line"><CheckCircle2 size={22}/> History organized</div><div className="hs-track"><span/></div><small>Manual releases enabled</small></div><div className="hero-floating"><Code2 size={15}/> Release pipeline</div></div></div>
    <div className="stats-grid"><StatCard label="Total projects" value={m?.projects ?? '—'} icon={<FolderKanban size={19}/>} secondary="Across your workspace" accent="blue"/>
      <StatCard label="Deployments" value={m?.deployments ?? '—'} icon={<GitBranch size={19}/>} secondary="All-time releases" accent="purple"/>
      <StatCard label="In progress" value={m?.running ?? '—'} icon={<Activity size={19}/>} secondary="Currently running" accent="orange"/>
      <StatCard label="Success rate" value={successRate === null ? '—' : `${successRate}%`} icon={<TrendingUp size={19}/>} secondary="Completed deployments" accent="green"/></div>
    <div className="overview-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><h2>Deployment activity</h2><p>Performance over the last 7 days</p></div><span className="tiny-selector"><CalendarDays size={15}/> Last 7 days <ChevronDown size={13}/></span></div>
        <div className="legend"><span><i className="legend-dot blue"/>Total</span><span><i className="legend-dot green"/>Successful</span></div><TrendChart data={overview?.trend ?? []}/></section>
      <section className="panel activity-panel"><div className="panel-head"><div><h2>Recent activity</h2><p>What’s been happening</p></div><span className="circle-subtle"><Activity size={18}/></span></div>
        {overview?.activities.length ? <div className="activity-list">{overview.activities.map(a => <div key={a.id} className="activity-item"><span className="activity-marker"><GitBranch size={14}/></span><div><strong>{a.detail}</strong><small>{relativeTime(a.created_at)}</small></div></div>)}</div> : <div className="activity-empty"><span className="empty-icon-small"><Activity size={19}/></span><strong>Everything starts here</strong><p>Your workspace activity will show up as you work.</p></div>}</section>
    </div>
    <section className="panel"><div className="panel-head"><div><h2>Latest deployments</h2><p>Recent releases across all projects</p></div>{editable && <button className="text-link" onClick={onNewDeployment}>Add deployment <ArrowUpRight size={16}/></button>}</div>
      <DeploymentTable deployments={overview?.recent_deployments ?? []} onOpen={onOpenDeployment} empty="No deployments recorded yet"/></section>
    {projects.length > 0 && <section className="panel"><div className="panel-head"><div><h2>Your projects</h2><p>Quick access to your applications</p></div><Pill>{projects.length} projects</Pill></div><div className="quick-projects">{projects.slice(0, 4).map(p => <button key={p.id} className="quick-project" onClick={() => onProject(p)}><ProjectAvatar project={p}/><span><strong>{p.name}</strong><small>{p.slug}</small></span><ArrowUpRight size={17}/></button>)}</div></section>}
  </div>;
}

function ProjectsPage({ projects, onCreate, onOpen, onDelete, canEdit }: { projects: Project[]; onCreate: () => void; onOpen: (p: Project) => void; onDelete: (p: Project) => void; canEdit: boolean }) {
  const [filter, setFilter] = useState('');
  const visible = projects.filter(p => `${p.name} ${p.description} ${p.slug}`.toLowerCase().includes(filter.toLowerCase()));
  return <div className="page-stack"><div className="page-header"><div><div className="eyebrow">WORKSPACE / PROJECTS</div><h1>Projects</h1><p>Organize your applications, services and environments.</p></div>{canEdit && <NewButton onClick={onCreate}>New project</NewButton>}</div>
    <div className="toolbar"><div className="search-box"><Search size={17}/><input aria-label="Search projects" placeholder="Search projects..." value={filter} onChange={e => setFilter(e.target.value)}/></div><span className="toolbar-count">{visible.length} projects</span></div>
    {visible.length === 0 ? <section className="panel"><EmptyState icon={<FolderKanban size={25}/>} title={filter ? 'No matching projects' : 'Create your first project'} description={filter ? 'Try a different search.' : 'Projects are the home for your environments and deployment history.'} action={!filter && canEdit ? <NewButton onClick={onCreate}>Create project</NewButton> : undefined}/></section> :
      <div className="project-grid">{visible.map(p => <div key={p.id} className="project-card"><div className="project-card-top"><ProjectAvatar project={p} size="large"/><button className="icon-btn" aria-label={`View ${p.name}`} onClick={() => onOpen(p)}><MoreHorizontal size={19}/></button></div>
        <h3>{p.name}</h3><p>{p.description || 'A monitored application in your workspace.'}</p>
        <div className="project-card-meta"><span><Globe2 size={14}/> {p.slug}</span><span><Clock3 size={14}/> {relativeTime(p.created_at)}</span></div>
        <div className="project-card-bottom"><button onClick={() => onOpen(p)}>View project <ArrowRight size={16}/></button>{canEdit && <button onClick={() => onDelete(p)} className="quiet-danger">Delete</button>}</div>
      </div>)}</div>}
  </div>;
}

function DeploymentsPage({ deployments, onCreate, onOpen, canEdit }: { deployments: Deployment[]; onCreate: () => void; onOpen: (d: Deployment) => void; canEdit: boolean }) {
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const visible = deployments.filter(d => (statusFilter === 'all' || d.status === statusFilter) && `${d.version} ${d.project_name} ${d.environment_name} ${d.branch || ''}`.toLowerCase().includes(filter.toLowerCase()));
  return <div className="page-stack"><div className="page-header"><div><div className="eyebrow">RELEASE OPERATIONS</div><h1>Deployments</h1><p>Follow every release from start to finish.</p></div>{canEdit && <NewButton onClick={onCreate}>New deployment</NewButton>}</div>
    <div className="filter-stats"><div className="filter-stat"><span>All deployments</span><strong>{deployments.length}</strong></div><div className="filter-stat"><span>Successful</span><strong>{deployments.filter(d => d.status === 'succeeded').length}</strong></div><div className="filter-stat"><span>Failed</span><strong>{deployments.filter(d => d.status === 'failed').length}</strong></div><div className="filter-stat"><span>In progress</span><strong>{deployments.filter(d => d.status === 'running').length}</strong></div></div>
    <section className="panel"><div className="list-tools"><div className="search-box"><Search size={17}/><input aria-label="Search releases" placeholder="Search releases, projects..." value={filter} onChange={e => setFilter(e.target.value)}/></div><div className="status-filters">{['all', 'running', 'succeeded', 'failed'].map(key => <button key={key} onClick={() => setStatusFilter(key)} className={statusFilter === key ? 'selected' : ''}>{key === 'all' ? 'All' : key === 'succeeded' ? 'Successful' : key === 'running' ? 'In progress' : 'Failed'}</button>)}</div></div>
      <DeploymentTable deployments={visible} onOpen={onOpen} empty={filter || statusFilter !== 'all' ? 'No matching deployments' : 'No deployments recorded yet'}/>
    </section>
  </div>;
}

function ProjectDetail({ project, onBack, onNewDeployment, onOpenDeployment, onNewEnvironment, refreshKey, editable }: { project: Project; onBack: () => void; onNewDeployment: () => void; onOpenDeployment: (d: Deployment) => void; onNewEnvironment: () => void; refreshKey: number; editable: boolean }) {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api<Environment[]>(`/projects/${project.id}/environments`), api<Deployment[]>(`/projects/${project.id}/deployments?limit=100`)]).then(([envs, releases]) => {
      if (active) { setEnvironments(envs); setDeployments(releases); }
    }).catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [project.id, refreshKey]);
  return <div className="page-stack"><button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Back to projects</button>
    <div className="project-detail-head"><ProjectAvatar project={project} size="large"/><div><div className="eyebrow">PROJECT DETAILS</div><h1>{project.name}</h1><p>{project.description || 'Deployment monitoring for this project.'}</p></div><div className="grow"/>{editable && <><Button variant="secondary" onClick={onNewEnvironment}><Plus size={17}/> Add environment</Button><NewButton onClick={onNewDeployment}>New deployment</NewButton></>}</div>
    <div className="project-detail-grid"><section className="panel"><div className="panel-head"><div><h2>Environments</h2><p>Targets configured for this project</p></div><span className="circle-subtle"><Server size={18}/></span></div>{loading ? <div className="loader-mini"><LoaderCircle className="spin"/></div> : <div className="environment-list">{environments.map(env => <div className="environment-row" key={env.id}><span className="environment-icon"><Cloud size={18}/></span><div><strong>{env.name}</strong><small>{env.slug}</small></div>{env.is_production && <Pill>Production</Pill>}<CheckCircle2 size={17} color="#b5bfcc"/></div>)}</div>}</section>
      <section className="panel"><div className="panel-head"><div><h2>Project details</h2><p>Repository and metadata</p></div><span className="circle-subtle"><Code2 size={18}/></span></div><div className="property-list"><div><span>Slug</span><strong>{project.slug}</strong></div><div><span>Created</span><strong>{longDate(project.created_at)}</strong></div><div><span>Repository</span>{project.repository_url ? <a href={project.repository_url} target="_blank" rel="noopener noreferrer">Open repository <ExternalLink size={14}/></a> : <strong>Not linked</strong>}</div><div><span>Environments</span><strong>{environments.length}</strong></div></div></section></div>
    <section className="panel"><div className="panel-head"><div><h2>Deployment history</h2><p>Releases associated with {project.name}</p></div><Pill>{deployments.length} recent</Pill></div><DeploymentTable showProject={false} deployments={deployments} onOpen={onOpenDeployment}/></section>
  </div>;
}

function TeamPage({ users, onAdd, currentUser }: { users: User[]; onAdd: () => void; currentUser: User }) {
  return <div className="page-stack"><div className="page-header"><div><div className="eyebrow">ACCESS & PERMISSIONS</div><h1>Team members</h1><p>Manage who has access to your deployment workspace.</p></div><NewButton onClick={onAdd}>Add member</NewButton></div>
    <div className="panel team-panel"><div className="panel-head"><div><h2>Workspace members</h2><p>{users.length} people with access</p></div><span className="team-active"><span/> All accounts active</span></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Member</th><th>Role</th><th>Joined</th><th>Status</th></tr></thead><tbody>{users.map(u => <tr key={u.id}><td><div className="member-cell"><span className="user-avatar member-avatar">{initials(u.name)}</span><div><div className="cell-title">{u.name}{currentUser.id === u.id && <span className="you-label">you</span>}</div><span className="cell-caption">{u.email}</span></div></div></td><td><Pill>{u.role}</Pill></td><td>{relativeTime(u.created_at)}</td><td><span className="member-active"><span/> Active</span></td></tr>)}</tbody></table></div>
    </div><div className="role-info"><ShieldCheck size={23}/><div><strong>Permission-aware by design</strong><p>Owners and admins can manage members. Operators manage releases and projects. Viewers have read-only access. New members receive their login credentials securely from an administrator.</p></div></div>
  </div>;
}

function SettingsPage({ user }: { user: User }) {
  return <div className="page-stack"><div className="page-header"><div><div className="eyebrow">WORKSPACE PREFERENCES</div><h1>Settings</h1><p>Account information and deployment configuration.</p></div></div>
    <section className="panel settings-panel"><div className="panel-head"><div><h2>Account details</h2><p>Your current workspace identity</p></div><span className="circle-subtle"><UsersRound size={18}/></span></div><div className="settings-user"><span className="user-avatar settings-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><p>{user.email}</p></div><span className="neutral-pill">{user.role}</span></div></section>
    <section className="panel settings-panel"><div className="panel-head"><div><h2>Platform configuration</h2><p>Connection and security settings</p></div><span className="circle-subtle"><Settings2 size={18}/></span></div><div className="property-list"><div><span>API namespace</span><strong><code>/api/v1</code></strong></div><div><span>Data storage</span><strong>PostgreSQL</strong></div><div><span>Authentication</span><strong>Secure server-side sessions</strong></div><div><span>Application version</span><strong>0.1.0</strong></div></div></section>
    <div className="role-info"><LockKeyhole size={22}/><div><strong>About your data</strong><p>Your projects and deployment records are stored on your PostgreSQL instance. Passwords are protected with Argon2, and session cookies are HTTP-only. Enable HTTPS and secure cookies in production.</p></div></div>
  </div>;
}

function ProjectForm({ onClose, onSave }: { onClose: () => void; onSave: (data: { name: string; description: string; repository_url: string }) => Promise<void> }) {
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [repository, setRepository] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, description, repository_url: repository }); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create project'); } finally { setBusy(false); } }
  return <Modal title="Create a new project" subtitle="A home for your app’s releases and environments." onClose={onClose}><form onSubmit={submit} className="modal-form"><FormField label="Project name"><input required minLength={2} maxLength={100} autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. API gateway"/></FormField><FormField label="Description (optional)"><textarea maxLength={500} rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="What does this service do?"/></FormField><FormField label="Repository URL (optional)"><input type="url" value={repository} onChange={e => setRepository(e.target.value)} placeholder="https://github.com/..."/></FormField><div className="form-hint"><CheckCircle2 size={16}/> Production and Staging environments are created automatically.</div>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} type="submit">Create project <ArrowRight size={16}/></Button></div></form></Modal>;
}

function EnvironmentForm({ project, onClose, onSave }: { project: Project; onClose: () => void; onSave: (data: { name: string; is_production: boolean }) => Promise<void> }) {
  const [name, setName] = useState(''); const [production, setProduction] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, is_production: production }); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create environment'); } finally { setBusy(false); } }
  return <Modal title="Add environment" subtitle={`Create a release target for ${project.name}.`} onClose={onClose}><form onSubmit={submit} className="modal-form"><FormField label="Environment name"><input autoFocus minLength={2} maxLength={70} required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Preview"/></FormField><label className="check-row"><input type="checkbox" checked={production} onChange={e => setProduction(e.target.checked)}/><span>Mark as a production environment</span></label>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} type="submit">Create environment</Button></div></form></Modal>;
}

function DeploymentForm({ projects, initialProjectId, onClose, onSave }: { projects: Project[]; initialProjectId?: string; onClose: () => void; onSave: (projectId: string, input: { environment_id: string; version: string; commit_sha: string; branch: string; description: string }) => Promise<void> }) {
  const [projectId, setProjectId] = useState(initialProjectId || projects[0]?.id || '');
  const [envId, setEnvId] = useState(''); const [envs, setEnvs] = useState<Environment[]>([]);
  const [version, setVersion] = useState(''); const [branch, setBranch] = useState(''); const [sha, setSha] = useState(''); const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { let active = true; setEnvId(''); if (projectId) api<Environment[]>(`/projects/${projectId}/environments`).then(list => { if (active) { setEnvs(list); setEnvId(list[0]?.id ?? ''); } }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load environments'); }); return () => { active = false; }; }, [projectId]);
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave(projectId, { environment_id: envId, version, commit_sha: sha, branch, description }); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create deployment'); } finally { setBusy(false); } }
  return <Modal title="New deployment" subtitle="Record a release and track its outcome." onClose={onClose}><form onSubmit={submit} className="modal-form"><FormField label="Project"><select required value={projectId} onChange={e => setProjectId(e.target.value)}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField><FormField label="Environment"><select required value={envId} onChange={e => setEnvId(e.target.value)}><option value="" disabled>Select an environment</option>{envs.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></FormField><div className="form-row"><FormField label="Release version"><input autoFocus required maxLength={100} value={version} onChange={e => setVersion(e.target.value)} placeholder="v1.4.0"/></FormField><FormField label="Git branch (optional)"><input maxLength={150} value={branch} onChange={e => setBranch(e.target.value)} placeholder="main"/></FormField></div><FormField label="Commit SHA (optional)"><input maxLength={64} value={sha} onChange={e => setSha(e.target.value)} placeholder="e.g. 8c4c31f"/></FormField><FormField label="Release notes (optional)"><textarea rows={2} maxLength={500} value={description} onChange={e => setDescription(e.target.value)} placeholder="What changed in this release?"/></FormField><div className="form-hint"><Activity size={16}/> New deployments start with an In progress status.</div>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy} disabled={!envId}>Start deployment <ArrowRight size={16}/></Button></div></form></Modal>;
}

function MemberForm({ currentUser, onClose, onSave }: { currentUser: User; onClose: () => void; onSave: (input: { name: string; email: string; password: string; role: Role }) => Promise<void> }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [role, setRole] = useState<Role>('operator');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, email, password, role }); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create member'); } finally { setBusy(false); } }
  return <Modal title="Add a team member" subtitle="Create a workspace account with defined permissions." onClose={onClose}><form onSubmit={submit} className="modal-form"><FormField label="Full name"><input autoFocus required minLength={2} maxLength={80} placeholder="Full name" value={name} onChange={e => setName(e.target.value)}/></FormField><FormField label="Email"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="teammate@company.com"/></FormField><FormField label="Initial password" hint="At least 12 characters. Share it with the member over a trusted channel."><input type="password" required minLength={12} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}/></FormField><FormField label="Role"><select value={role} onChange={e => setRole(e.target.value as Role)}><option value="operator">Operator — manage projects and deployments</option><option value="viewer">Viewer — read only</option>{currentUser.role === 'owner' && <option value="admin">Admin — manage team and projects</option>}</select></FormField>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Create account</Button></div></form></Modal>;
}

function DeploymentDetail({ deployment, editable, onClose, onUpdate }: { deployment: Deployment; editable: boolean; onClose: () => void; onUpdate: (id: string, status: DeploymentStatus) => Promise<void> }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function change(status: DeploymentStatus) { setBusy(true); setError(''); try { await onUpdate(deployment.id, status); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update release'); } finally { setBusy(false); } }
  const active = editable && (deployment.status === 'running' || deployment.status === 'pending');
  return <Modal title={`Release ${deployment.version}`} subtitle={`${deployment.project_name} · ${deployment.environment_name}`} onClose={onClose}><div className="detail-body"><div className="detail-status"><span>Status</span><StatusBadge status={deployment.status}/></div><div className="property-list"><div><span>Project</span><strong>{deployment.project_name}</strong></div><div><span>Environment</span><strong>{deployment.environment_name}</strong></div><div><span>Branch</span><strong>{deployment.branch || 'Not specified'}</strong></div><div><span>Commit</span><strong><code>{deployment.commit_sha || shortId(deployment.id)}</code></strong></div><div><span>Triggered by</span><strong>{deployment.triggered_by}</strong></div><div><span>Started</span><strong>{longDate(deployment.started_at)}</strong></div>{deployment.finished_at && <div><span>Finished</span><strong>{longDate(deployment.finished_at)}</strong></div>}</div>{deployment.description && <div className="detail-notes"><strong>Release notes</strong><p>{deployment.description}</p></div>}
    {error && <p className="form-error">{error}</p>}{active && <div className="detail-footer"><p>Update the outcome of this deployment.</p>{deployment.status === 'pending' && <Button loading={busy} variant="secondary" onClick={() => change('running')}>Start</Button>}<Button loading={busy} variant="secondary" onClick={() => change('failed')}><X size={16}/> Mark failed</Button><Button loading={busy} onClick={() => change('succeeded')}><Check size={16}/> Mark successful</Button></div>}</div></Modal>;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<Section>('overview');
  const [mobileNav, setMobileNav] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedDeployment, setSelectedDeployment] = useState<Deployment | null>(null);
  const [modal, setModal] = useState<ModalType>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null);
  const [fatalError, setFatalError] = useState('');
  const notify = (message: string, error = false) => setNotice({ message, error });

  useEffect(() => {
    let active = true;
    api<User>('/auth/me').then(current => { if (active) setUser(current); })
      .catch(async () => {
        try { const status = await api<{ needs_setup: boolean }>('/auth/status'); if (active) setNeedsSetup(status.needs_setup); }
        catch { if (active) setFatalError('Unable to connect to the API. Ensure the Rust server and PostgreSQL are running.'); }
      }).finally(() => { if (active) setBooting(false); });
    return () => { active = false; };
  }, []);

  const reload = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [nextOverview, nextProjects, nextDeployments, nextUsers] = await Promise.all([
        api<Overview>('/overview'), api<Project[]>('/projects'), api<Deployment[]>('/deployments?limit=100'),
        canAdmin(user.role) ? api<User[]>('/users') : Promise.resolve([]),
      ]);
      setOverview(nextOverview); setProjects(nextProjects); setDeployments(nextDeployments); setUsers(nextUsers);
      setRefreshKey(k => k + 1);
    } catch (error) { notify(error instanceof Error ? error.message : 'Unable to load workspace', true); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (!user) return;
    const stream = new EventSource('/api/v1/events', { withCredentials: true });
    let pending: number | undefined;
    stream.onopen = () => setLive(true);
    stream.onerror = () => setLive(false);
    stream.onmessage = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => { void reload(); }, 1000);
    };
    const fallback = window.setInterval(() => { void reload(); }, 60_000);
    return () => { stream.close(); window.clearTimeout(pending); window.clearInterval(fallback); setLive(false); };
  }, [user, reload]);

  async function logout() {
    try { await send<null>('/auth/logout', 'POST'); } finally {
      setUser(null); setOverview(null); setProjects([]); setDeployments([]); setUsers([]); setSelectedProject(null); setSection('overview'); setModal(null); setNeedsSetup(false);
    }
  }
  async function saveProject(data: { name: string; description: string; repository_url: string }) {
    const created = await send<Project>('/projects', 'POST', data);
    setModal(null); notify('Project created successfully'); await reload();
    setSelectedProject(created); setSection('projects');
  }
  async function saveEnvironment(data: { name: string; is_production: boolean }) {
    if (!selectedProject) return;
    await send<Environment>(`/projects/${selectedProject.id}/environments`, 'POST', data);
    setModal(null); notify('Environment added'); await reload();
  }
  async function saveDeployment(projectId: string, input: { environment_id: string; version: string; commit_sha: string; branch: string; description: string }) {
    await send<Deployment>(`/projects/${projectId}/deployments`, 'POST', { ...input, commit_sha: input.commit_sha || null, branch: input.branch || null });
    setModal(null); notify('Deployment started'); await reload();
  }
  async function saveMember(input: { name: string; email: string; password: string; role: Role }) {
    await send<User>('/users', 'POST', input);
    setModal(null); notify('Team member created'); await reload();
  }
  async function changeDeploymentStatus(id: string, status: DeploymentStatus) {
    await send<Deployment>(`/deployments/${id}/status`, 'PATCH', { status });
    setSelectedDeployment(null); notify(`Deployment marked ${displayStatus(status).toLowerCase()}`); await reload();
  }
  async function removeProject(project: Project) {
    if (!window.confirm(`Delete ${project.name} and all its deployment history? This cannot be undone.`)) return;
    try { await send<null>(`/projects/${project.id}`, 'DELETE'); if (selectedProject?.id === project.id) setSelectedProject(null); notify('Project deleted'); await reload(); }
    catch (error) { notify(error instanceof Error ? error.message : 'Unable to delete project', true); }
  }
  function openProject(project: Project) { setSection('projects'); setSelectedProject(project); }
  function goTo(section: Section) { setSection(section); setSelectedProject(null); }
  function openDeploymentForm() { if (projects.length === 0) { setModal('project'); return; } setModal('deployment'); }

  if (booting) return <div className="boot-screen"><div className="boot-logo"><Logo /></div><LoaderCircle className="spin" color="#4567f1" size={25}/><span>Loading workspace...</span></div>;
  if (fatalError) return <div className="boot-screen"><Logo/><CircleAlert color="#ea6666" size={28}/><p>{fatalError}</p><Button onClick={() => window.location.reload()}>Try again</Button></div>;
  if (!user) return <AuthPage needsSetup={needsSetup} onAuthenticated={setUser}/>;

  const title = navItems.find(item => item.id === section)?.name || 'Overview';
  const edit = canWrite(user.role);
  return <div className="app-layout">
    <div className={`sidebar-cover ${mobileNav ? 'show' : ''}`} onClick={() => setMobileNav(false)}/>
    <div className={`sidebar-shell ${mobileNav ? 'mobile-open' : ''}`}><Sidebar section={section} setSection={goTo} user={user} onLogout={() => void logout()} onClose={() => setMobileNav(false)}/></div>
    <div className="main-shell"><header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-btn" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={21}/></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={15}/><strong>{selectedProject ? selectedProject.name : title}</strong></div></div>
      <div className="topbar-right"><span className={`api-online ${live ? "" : "m-offline"}`}><span/> {live ? "Live updates" : "Workspace"}</span><button title="Refresh data" aria-label="Refresh data" className="icon-btn topbar-icon" onClick={() => void reload()}><RefreshCw size={18} className={loading ? 'spin' : ''}/></button><span className="topbar-separator"/><span className="topbar-avatar">{initials(user.name)}</span></div>
    </header>
    <main className="main-content">
      {selectedProject && section === 'projects' ? <ProjectDetail key={selectedProject.id} project={selectedProject} editable={edit} refreshKey={refreshKey} onBack={() => setSelectedProject(null)} onNewDeployment={openDeploymentForm} onNewEnvironment={() => setModal('environment')} onOpenDeployment={setSelectedDeployment}/> :
        section === 'overview' ? <OverviewPage overview={overview} projects={projects} editable={edit} onNewProject={() => setModal('project')} onNewDeployment={openDeploymentForm} onOpenDeployment={setSelectedDeployment} onProject={openProject}/> :
        section === 'projects' ? <ProjectsPage projects={projects} canEdit={edit} onCreate={() => setModal('project')} onOpen={openProject} onDelete={p => void removeProject(p)}/> :
        section === 'deployments' ? <DeploymentsPage deployments={deployments} canEdit={edit} onCreate={openDeploymentForm} onOpen={setSelectedDeployment}/> :
        section === 'analytics' ? <AnalyticsPage projects={projects} refreshKey={refreshKey} notify={notify}/> :
        section === 'governance' && canAdmin(user.role) ? <GovernancePage projects={projects} refreshKey={refreshKey} notify={notify}/> :
        section === 'monitoring' ? <MonitoringPage projects={projects} user={user} refreshKey={refreshKey} notify={notify}/> :
        section === 'incidents' ? <IncidentsPage projects={projects} user={user} refreshKey={refreshKey} notify={notify}/> :
        section === 'team' && canAdmin(user.role) ? <TeamPage users={users} onAdd={() => setModal('member')} currentUser={user}/> :
        <SettingsPage user={user}/>}
    </main>
    <footer className="app-footer"><span>© 2026 Breakline · Deployment intelligence</span><span><span className="tiny-pulse"/> Your self-hosted workspace</span></footer></div>
    {modal === 'project' && <ProjectForm onClose={() => setModal(null)} onSave={saveProject}/>}
    {modal === 'environment' && selectedProject && <EnvironmentForm project={selectedProject} onClose={() => setModal(null)} onSave={saveEnvironment}/>}
    {modal === 'deployment' && <DeploymentForm projects={projects} initialProjectId={selectedProject?.id} onClose={() => setModal(null)} onSave={saveDeployment}/>}
    {modal === 'member' && <MemberForm currentUser={user} onClose={() => setModal(null)} onSave={saveMember}/>}
    {selectedDeployment && <DeploymentDetail deployment={selectedDeployment} editable={edit} onClose={() => setSelectedDeployment(null)} onUpdate={changeDeploymentStatus}/>}
    {notice && <Notice message={notice.message} error={notice.error} onClose={() => setNotice(null)}/>}
  </div>;
}
