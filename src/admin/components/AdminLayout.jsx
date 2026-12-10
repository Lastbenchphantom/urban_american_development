import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.js';
import { LoadingState } from '../../components/ui/LoadingState.jsx';

const links = [
  ['Overview', '/admin'],
  ['Projects', '/admin/projects'],
  ['Leads', '/admin/leads'],
  ['Apartment units', '/admin/units'],
  ['News', '/admin/news'],
  ['Staff', '/admin/staff'],
  ['Messages', '/admin/messages'],
  ['Landowner proposals', '/admin/landowners'],
  ['Applications', '/admin/applications'],
  ['Site visits', '/admin/visits'],
  ['Brochure requests', '/admin/brochures'],
  ['Activity log', '/admin/activity'],
];

export function AdminLayout() {
  const { user, profile, loading, signOut, configured, error } = useAuth();
  if (loading) return <main className="min-h-screen p-10"><LoadingState /></main>;
  if (!configured) return <Navigate to="/admin/login" replace />;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!profile?.is_active) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-white p-8">
          <h1 className="text-xl font-bold text-navy-950">Access not enabled</h1>
          <p className="mt-3 text-slate-600">Your staff account is not active or does not have an assigned role. Ask the system administrator to activate it.</p>
          {error && <p className="mt-2 text-sm text-rose-600">{error.message}</p>}
          <button onClick={() => signOut()} className="mt-6 rounded-lg bg-navy-900 px-4 py-2 text-white">Sign out</button>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="w-full border-b border-slate-200 bg-white p-5 lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <Link to="/" className="text-lg font-bold text-navy-950">Urban American</Link>
        <p className="mt-1 text-xs uppercase tracking-wider text-slate-500">Staff workspace</p>
        <nav className="mt-7 grid grid-cols-2 gap-1 lg:grid-cols-1">
          {links.filter(([label]) => !['Staff', 'Activity log'].includes(label) || ['super_admin', 'admin'].includes(profile.role)).map(([label, href]) => (
            <NavLink key={href} to={href} end={href === '/admin'} className={({ isActive }) =>
              'rounded-lg px-3 py-2.5 text-sm font-medium ' + (isActive ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100')
            }>{label}</NavLink>
          ))}
        </nav>
        <div className="mt-8 border-t border-slate-100 pt-5">
          <p className="text-sm font-semibold text-slate-800">{profile.full_name || profile.email}</p>
          <p className="text-xs text-slate-500">{profile.role?.replaceAll('_', ' ')}</p>
          <button onClick={() => signOut()} className="mt-4 text-sm font-semibold text-rose-700">Sign out</button>
          <Link to="/" className="ml-4 text-sm text-slate-500">View website</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 sm:p-8"><Outlet /></main>
    </div>
  );
}
