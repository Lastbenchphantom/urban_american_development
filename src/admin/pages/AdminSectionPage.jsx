import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.js';
import { createAdminNews, listAdminResource, updateAdminResource } from '../../services/admin.js';
import { LoadingState } from '../../components/ui/LoadingState.jsx';

const titles = {
  projects: 'Project catalogue',
  leads: 'Customer leads',
  units: 'Apartment units',
  news: 'News management',
  staff: 'Staff accounts',
  activity: 'Activity log',
  messages: 'Contact messages',
  landowners: 'Landowner proposals',
  applications: 'Career applications',
  visits: 'Site visit requests',
  brochures: 'Brochure requests',
};

const statusOptions = {
  projects: ['ongoing', 'upcoming', 'handover'],
  leads: ['new', 'contacted', 'qualified', 'site_visit', 'offer', 'booking', 'won', 'lost'],
  units: ['available', 'reserved', 'sold', 'allocated', 'off_market'],
  staff: ['super_admin', 'admin', 'editor', 'sales_manager', 'sales_agent', 'hr_manager', 'viewer'],
  messages: ['new', 'read', 'resolved'],
  landowners: ['new', 'reviewing', 'closed'],
  applications: ['received', 'reviewing', 'shortlisted', 'rejected', 'hired'],
  visits: ['requested', 'confirmed', 'rejected', 'completed', 'cancelled'],
};

export function AdminSectionPage({ resource }) {
  const { profile } = useAuth();
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingId, setSavingId] = useState('');
  const [newsDraft, setNewsDraft] = useState({ title: '', slug: '', excerpt: '', content: '', category: 'Company' });
  const canManageStaff = ['super_admin', 'admin'].includes(profile?.role);
  const canSeeSection = resource !== 'staff' || canManageStaff;

  const reload = () => {
    setLoading(true);
    listAdminResource(resource).then((result) => {
      if (result.error) setError(result.error.message);
      else {
        setRows(result.data || []);
        setError('');
      }
      setLoading(false);
    }).catch((loadError) => {
      setError(loadError.message);
      setLoading(false);
    });
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) reload();
    });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);

  const setField = (id, field, value) => {
    setDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] || {}), [field]: value },
    }));
  };

  const save = async (row) => {
    const changes = drafts[row.id];
    if (!changes || Object.keys(changes).length === 0) return;
    setSavingId(row.id);
    setNotice('');
    const result = await updateAdminResource(resource, row.id, changes);
    if (result.error) setError(result.error.message);
    else {
      setError('');
      setNotice('Changes saved.');
      setDrafts((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      reload();
    }
    setSavingId('');
  };

  const createNews = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const result = await createAdminNews(newsDraft);
    if (result.error) setError(result.error.message);
    else {
      setNotice('Draft news article created. Review it before publishing.');
      setNewsDraft({ title: '', slug: '', excerpt: '', content: '', category: 'Company' });
      reload();
    }
  };

  if (!canSeeSection) {
    return <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-6 text-rose-700">Only administrators can manage staff accounts.</div>;
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{titles[resource]}</h1>
          <p className="mt-1 text-sm text-slate-500">Role-based access is enforced by Supabase row-level security.</p>
        </div>
        <button onClick={reload} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Refresh</button>
      </div>

      {resource === 'news' && (
        <form onSubmit={createNews} className="mt-7 grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
          <h2 className="font-semibold text-navy-950 md:col-span-2">Create a news draft</h2>
          <input required placeholder="Article title" value={newsDraft.title} onChange={(e) => setNewsDraft({ ...newsDraft, title: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
          <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="url-slug" value={newsDraft.slug} onChange={(e) => setNewsDraft({ ...newsDraft, slug: e.target.value.toLowerCase() })} className="rounded-lg border border-slate-300 px-3 py-2" />
          <input placeholder="Category" value={newsDraft.category} onChange={(e) => setNewsDraft({ ...newsDraft, category: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
          <input placeholder="Short excerpt" value={newsDraft.excerpt} onChange={(e) => setNewsDraft({ ...newsDraft, excerpt: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2" />
          <textarea placeholder="Article content" rows={4} value={newsDraft.content} onChange={(e) => setNewsDraft({ ...newsDraft, content: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 md:col-span-2" />
          <button className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white md:col-span-2">Save as draft</button>
        </form>
      )}

      {error && <div role="alert" className="mt-5 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      {notice && <div role="status" className="mt-5 rounded-lg bg-green-50 p-4 text-sm text-green-800">{notice}</div>}
      {loading ? <div className="mt-8"><LoadingState /></div> : (
        <div className="mt-7 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Record</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const draft = drafts[row.id] || {};
                const statusField = resource === 'projects' ? 'project_status'
                  : resource === 'leads' ? 'lead_status'
                    : resource === 'units' ? 'availability_status'
                      : resource === 'staff' ? 'role'
                        : resource === 'messages' || resource === 'landowners' || resource === 'visits' ? 'status'
                          : resource === 'applications' ? 'application_status' : null;
                const currentStatus = statusField ? (draft[statusField] ?? row[statusField]) : undefined;
                const title = row.name || row.full_name || row.title || row.unit_number || row.action || row.email || row.id;
                const detail = resource === 'projects' ? row.location
                  : resource === 'leads' ? row.email + ' · ' + row.lead_type
                    : resource === 'units' ? 'Project: ' + (row.project_id || 'Not assigned') + ' · Floor ' + (row.floor ?? '—')
                      : resource === 'staff' ? row.email
                      : resource === 'messages' ? row.subject || 'Contact enquiry'
                        : resource === 'landowners' ? (row.land_location || 'Location not supplied') + ' · ' + (row.land_area || 'Area not supplied')
                          : resource === 'applications' ? 'Position reference: ' + (row.position_id || 'General interest')
                            : resource === 'visits' ? (row.preferred_date || 'Date flexible') + ' · ' + (row.preferred_time || 'Time flexible')
                              : resource === 'brochures' ? 'Project reference: ' + (row.project_id || '—')
                                : resource === 'activity' ? row.entity_type + ' · ' + (row.entity_id || '—')
                                  : row.slug;
                return (
                  <tr key={row.id}>
                    <td className="px-4 py-4 font-medium text-slate-900">{title}</td>
                    <td className="px-4 py-4 text-slate-500">{detail}</td>
                    <td className="px-4 py-4">
                      {statusField ? (
                        <select value={currentStatus || ''} onChange={(e) => setField(row.id, statusField, e.target.value)} className="max-w-48 rounded-md border border-slate-300 px-2 py-1.5">
                          {(resource === 'staff' && profile?.role === 'admin'
                            ? statusOptions.staff.filter((option) => !['admin', 'super_admin'].includes(option))
                            : statusOptions[resource] || []).map((option) => <option key={option} value={option}>{option.replaceAll('_', ' ')}</option>)}
                        </select>
                      ) : resource === 'news' ? (
                        <span className="text-slate-600">{row.is_published ? 'Published' : 'Draft'}</span>
                      ) : resource === 'activity' ? (
                        <span className="text-slate-600">{JSON.stringify(row.metadata || {})}</span>
                      ) : null}
                      {['projects', 'units', 'staff', 'news'].includes(resource) && (
                        <label className="ml-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <input type="checkbox" checked={Boolean(draft[resource === 'staff' ? 'is_active' : 'is_published'] ?? (resource === 'staff' ? row.is_active : row.is_published))} onChange={(e) => setField(row.id, resource === 'staff' ? 'is_active' : 'is_published', e.target.checked)} />
                          {resource === 'staff' ? 'Active' : 'Published'}
                        </label>
                      )}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500">{row.updated_at || row.created_at ? new Date(row.updated_at || row.created_at).toLocaleString() : '—'}</td>
                    <td className="px-4 py-4">
                      {!['activity', 'brochures'].includes(resource) && (
                        <button disabled={!drafts[row.id] || savingId === row.id} onClick={() => save(row)} className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
                          {savingId === row.id ? 'Saving…' : 'Save'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No records found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
