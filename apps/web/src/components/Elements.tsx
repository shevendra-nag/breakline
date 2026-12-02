import { useEffect, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { ArrowUpRight, Check, X, LoaderCircle, AlertCircle, FolderKanban, Plus, GitBranch, Clock3 } from 'lucide-react';
import { displayStatus, relativeTime, shortId } from '../lib/utils';
import type { Deployment, DeploymentStatus, Project } from '../lib/types';

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return <div className={`logo-wrap ${inverse ? 'logo-inverse' : ''}`}>
    <div className="brand-mark"><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M5 23h9l5-13 6 22 5-12h6" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
    <span>breakline<span className="brand-dot">.</span></span>
  </div>;
}

export function Button({ children, variant = 'primary', loading = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean }) {
  return <button {...props} disabled={loading || props.disabled} className={`btn btn-${variant} ${props.className || ''}`}>
    {loading ? <LoaderCircle size={16} className="spin" /> : null}{children}
  </button>;
}

export function StatusBadge({ status }: { status: DeploymentStatus }) {
  return <span className={`status-badge status-${status}`}><span className="status-dot" />{displayStatus(status)}</span>;
}

export function Pill({ children }: { children: ReactNode }) { return <span className="neutral-pill">{children}</span>; }

export function ProjectAvatar({ project, size = 'normal' }: { project: Pick<Project, 'name' | 'slug'>; size?: 'normal' | 'large' }) {
  const colors = ['avatar-violet', 'avatar-orange', 'avatar-blue', 'avatar-mint', 'avatar-pink'];
  const index = [...project.slug].reduce((sum, x) => sum + x.charCodeAt(0), 0) % colors.length;
  return <div className={`project-avatar ${size === 'large' ? 'avatar-large' : ''} ${colors[index]}`}><FolderKanban size={size === 'large' ? 25 : 19} strokeWidth={1.9} /></div>;
}

export function DeploymentTable({ deployments, onOpen, empty = 'No deployments yet.', showProject = true }: { deployments: Deployment[]; onOpen: (deployment: Deployment) => void; empty?: string; showProject?: boolean }) {
  if (deployments.length === 0) return <EmptyState title={empty} description="When releases are recorded, they will appear here." icon={<GitBranch size={26} />} />;
  return <div className="table-scroll"><table className="data-table">
    <thead><tr><th>Release</th>{showProject && <th>Project</th>}<th>Environment</th><th>Status</th><th>Started</th><th aria-label="Actions" /></tr></thead>
    <tbody>{deployments.map(deployment => <tr key={deployment.id} onClick={() => onOpen(deployment)} className="clickable-row">
      <td><div className="cell-title">{deployment.version}</div><div className="cell-caption"><GitBranch size={12} /> {deployment.branch || 'unknown branch'} · {deployment.commit_sha?.slice(0, 7) || shortId(deployment.id)}</div></td>
      {showProject && <td><span className="medium-text">{deployment.project_name}</span></td>}
      <td><Pill>{deployment.environment_name}</Pill></td>
      <td><StatusBadge status={deployment.status} /></td>
      <td><span className="cell-caption"><Clock3 size={13} /> {relativeTime(deployment.created_at)}</span></td>
      <td><ArrowUpRight size={16} color="#9AA4B4" /></td>
    </tr>)}</tbody>
  </table></div>;
}

export function EmptyState({ title, description, icon, action }: { title: string; description: string; icon: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><div className="empty-title">{title}</div><p>{description}</p>{action}</div>;
}

export function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); }; document.addEventListener('keydown', handler); return () => document.removeEventListener('keydown', handler); }, [onClose]);
  return <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-head"><div><h2 id="modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-btn" aria-label="Close" onClick={onClose}><X size={20}/></button></div>
      {children}
    </section>
  </div>;
}

export function Notice({ message, onClose, error = false }: { message: string; onClose: () => void; error?: boolean }) {
  return <div role="status" className={`toast ${error ? 'toast-error' : ''}`}>
    {error ? <AlertCircle size={18} /> : <Check size={18} />}
    <span>{message}</span><button aria-label="Dismiss" onClick={onClose}><X size={16}/></button>
  </div>;
}
export function FormField({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="form-field"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}
export function NewButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return <Button {...props}><Plus size={17} />{children}</Button>;
}
