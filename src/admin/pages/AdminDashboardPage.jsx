import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardStats } from '../../services/admin.js';
import { LoadingState } from '../../components/ui/LoadingState.jsx';

const cards = [
  ['projects_total', 'Projects'],
  ['units_available', 'Available units'],
  ['units_reserved', 'Reserved units'],
  ['units_sold', 'Sold units'],
  ['leads_new', 'New leads'],
  ['leads_follow_up', 'Follow-ups due'],
  ['site_visits_pending', 'Site visits pending'],
  ['messages_unread', 'Unread messages'],
  ['applications_pending', 'Applications pending'],
];

export function AdminDashboardPage() {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let active = true;
    getDashboardStats().then((result) => {
      if (active) setState({ data: result.data, error: result.error, loading: false });
    }).catch((error) => {
      if (active) setState({ data: null, error, loading: false });
    });
    return () => { active = false; };
  }, []);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Overview</h1>
          <p className="mt-1 text-sm text-slate-500">Live operational summary from your Supabase workspace.</p>
        </div>
        <Link to="/" className="text-sm font-semibold text-navy-900 underline">Open public website</Link>
      </div>
      {state.loading ? <div className="mt-8"><LoadingState /></div> : state.error ? (
        <div role="alert" className="mt-8 rounded-xl border border-rose-100 bg-rose-50 p-5 text-rose-700">{state.error.message}</div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(([key, label]) => (
            <div key={key} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-navy-950">{Number(state.data?.[key] || 0).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
