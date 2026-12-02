import type { DeploymentStatus } from './types';

export function relativeTime(input: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(input).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(input));
}
export function longDate(input: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(input));
}
export function shortId(id: string) { return id.slice(0, 8); }
export function displayStatus(status: DeploymentStatus) {
  return status === 'succeeded' ? 'Successful' : status === 'running' ? 'In progress' : status[0].toUpperCase() + status.slice(1);
}
export function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
export function canWrite(role: string) { return role !== 'viewer'; }
export function canAdmin(role: string) { return role === 'owner' || role === 'admin'; }
