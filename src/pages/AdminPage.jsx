import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowLeft, Building2, CalendarDays, Check, ChevronDown, CircleAlert,
  ClipboardList, DoorOpen, FileText, LayoutDashboard, LogOut, Plus, RefreshCw,
  Search, Settings2, ShieldCheck, Trash2, Users, X,
} from "lucide-react";
import { getSupabase, getSupabaseConfigError } from "../lib/supabase";

const CONTENT_ROLES = ["super_admin", "admin", "editor"];
const SALES_ROLES = ["super_admin", "admin", "sales_manager", "sales_agent"];
const STATUS_LABELS = {
  upcoming: "Upcoming", ongoing: "Ongoing", handover: "Handover", completed: "Completed",
};
const EMPTY_PROJECT = {
  name: "", slug: "", short_description: "", description: "", project_type: "residential",
  project_status: "upcoming", location: "", land_area: "", total_floors: "",
  total_apartments: "", cover_image_path: "", featured: false, is_published: false,
};
const EMPTY_UNIT = {
  project_id: "", unit_number: "", block: "", floor: "", bedrooms: "", bathrooms: "",
  area_sqft: "", orientation: "", price: "", availability_status: "available",
  description: "", is_published: false,
};

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function dateLabel(value) {
  return value ? new Date(value).toLocaleDateString() : "—";
}
function StatCard({ label, value, icon: Icon, detail }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-slate-500">{label}</span>
      <span className="rounded-xl bg-slate-100 p-2 text-slate-700"><Icon size={18}/></span>
    </div>
    <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{value ?? "—"}</div>
    {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
  </div>;
}
function Field({ label, children, hint }) {
  return <label className="grid gap-1.5 text-sm font-medium text-slate-700">
    {label}{children}{hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}
  </label>;
}
function Input({ className = "", ...props }) {
  return <input {...props} className={`w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-700 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100 ${className}`}/>;
}
function Select({ children, ...props }) {
  return <select {...props} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-700 focus:ring-2 focus:ring-slate-200">{children}</select>;
}
function Textarea(props) {
  return <textarea {...props} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-700 focus:ring-2 focus:ring-slate-200"/>;
}
function Button({ children, variant = "primary", ...props }) {
  const styles = variant === "danger" ? "border-red-200 text-red-700 hover:bg-red-50" :
    variant === "secondary" ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50" :
    "border-slate-900 bg-slate-900 text-white hover:bg-slate-700";
  return <button {...props} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${props.className || ""}`}>{children}</button>;
}
function Empty({ title, text }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
    <Building2 className="mx-auto mb-3 text-slate-300" size={32}/>
    <h3 className="font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-500">{text}</p>
  </div>;
}

export function AdminPage() {
  const supabase = getSupabase();
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState("overview");
  const [projects, setProjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [leads, setLeads] = useState([]);
  const [visits, setVisits] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [projectForm, setProjectForm] = useState(null);
  const [unitForm, setUnitForm] = useState(null);
  const [amenityProject, setAmenityProject] = useState("");
  const [amenityName, setAmenityName] = useState("");

  const role = profile?.role;
  const canEditContent = CONTENT_ROLES.includes(role);
  const canManageSales = SALES_ROLES.includes(role);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return undefined; }
    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSession(data?.session || null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setProfile(null);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !session?.user?.id) { setProfile(null); return; }
    let active = true;
    supabase.from("profiles").select("id,full_name,email,role,department,is_active")
      .eq("id", session.user.id).maybeSingle()
      .then(({ data, error: profileError }) => {
        if (!active) return;
        if (profileError) setError(profileError.message);
        setProfile(data || null);
      });
    return () => { active = false; };
  }, [supabase, session]);

  const loadData = useCallback(async () => {
    if (!supabase || !profile?.is_active) return;
    setLoading(true); setError("");
    const requests = await Promise.all([
      supabase.from("projects").select("*").order("updated_at", { ascending: false }),
      supabase.from("units").select("*,projects(name,slug)").order("created_at", { ascending: false }),
      supabase.from("project_amenities").select("*,projects(name)").order("display_order"),
      canManageSales ? supabase.from("leads").select("id,full_name,email,phone,lead_type,lead_status,created_at,projects(name)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      canManageSales ? supabase.from("site_visit_requests").select("id,full_name,email,phone,status,preferred_date,preferred_time,created_at,projects(name)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      supabase.rpc("dashboard_stats"),
    ]);
    const firstError = requests.find((result) => result.error)?.error;
    if (firstError) setError(firstError.message);
    setProjects(requests[0].data || []);
    setUnits(requests[1].data || []);
    setAmenities(requests[2].data || []);
    setLeads(requests[3].data || []);
    setVisits(requests[4].data || []);
    setStats(requests[5].data || null);
    setLoading(false);
  }, [supabase, profile, canManageSales]);

  useEffect(() => { loadData(); }, [loadData]);

  async function signIn(event) {
    event.preventDefault(); setError(""); setSaving(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) setError(signInError.message);
    else setSession(data.session);
    setSaving(false);
  }
  async function signOut() {
    await supabase.auth.signOut();
    setSession(null); setProfile(null);
  }
  async function saveProject(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = {
      ...projectForm,
      slug: slugify(projectForm.slug || projectForm.name),
      total_floors: projectForm.total_floors === "" ? null : Number(projectForm.total_floors),
      total_apartments: projectForm.total_apartments === "" ? null : Number(projectForm.total_apartments),
      updated_by: session.user.id,
    };
    delete payload.id; delete payload.created_at; delete payload.updated_at;
    const query = projectForm.id
      ? supabase.from("projects").update(payload).eq("id", projectForm.id)
      : supabase.from("projects").insert({ ...payload, created_by: session.user.id });
    const { error: saveError } = await query;
    if (saveError) setError(saveError.message);
    else { setNotice(projectForm.id ? "Project updated." : "Project created."); setProjectForm(null); await loadData(); }
    setSaving(false);
  }
  async function deleteProject(project) {
    if (!window.confirm(`Delete "${project.name}"? Projects with apartments or documents may be protected by database constraints.`)) return;
    const { error: deleteError } = await supabase.from("projects").delete().eq("id", project.id);
    if (deleteError) setError(deleteError.message); else { setNotice("Project deleted."); await loadData(); }
  }
  async function saveUnit(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = {
      ...unitForm,
      floor: unitForm.floor === "" ? null : Number(unitForm.floor),
      bedrooms: unitForm.bedrooms === "" ? null : Number(unitForm.bedrooms),
      bathrooms: unitForm.bathrooms === "" ? null : Number(unitForm.bathrooms),
      area_sqft: unitForm.area_sqft === "" ? null : Number(unitForm.area_sqft),
      price: unitForm.price === "" ? null : Number(unitForm.price),
    };
    delete payload.id; delete payload.created_at; delete payload.updated_at; delete payload.projects;
    const query = unitForm.id
      ? supabase.from("units").update(payload).eq("id", unitForm.id)
      : supabase.from("units").insert(payload);
    const { error: saveError } = await query;
    if (saveError) setError(saveError.message);
    else { setNotice(unitForm.id ? "Apartment updated." : "Apartment added."); setUnitForm(null); await loadData(); }
    setSaving(false);
  }
  async function deleteUnit(unit) {
    if (!window.confirm(`Delete apartment ${unit.unit_number}?`)) return;
    const { error: deleteError } = await supabase.from("units").delete().eq("id", unit.id);
    if (deleteError) setError(deleteError.message); else { setNotice("Apartment deleted."); await loadData(); }
  }
  async function addAmenity(event) {
    event.preventDefault(); if (!amenityProject || !amenityName.trim()) return;
    setSaving(true); setError("");
    const { error: addError } = await supabase.from("project_amenities").insert({ project_id: amenityProject, name: amenityName.trim() });
    if (addError) setError(addError.message); else { setAmenityName(""); setNotice("Amenity added."); await loadData(); }
    setSaving(false);
  }
  async function removeAmenity(id) {
    const { error: removeError } = await supabase.from("project_amenities").delete().eq("id", id);
    if (removeError) setError(removeError.message); else { setNotice("Amenity removed."); await loadData(); }
  }
  async function updateVisitStatus(id, status) {
    const { error: updateError } = await supabase.from("site_visit_requests").update({ status }).eq("id", id);
    if (updateError) setError(updateError.message); else { setNotice("Site visit status updated."); await loadData(); }
  }

  const filteredProjects = useMemo(() => projects.filter((p) =>
    `${p.name} ${p.location || ""} ${p.project_status}`.toLowerCase().includes(search.toLowerCase())
  ), [projects, search]);
  const filteredUnits = useMemo(() => units.filter((u) =>
    `${u.unit_number} ${u.block} ${u.projects?.name || ""}`.toLowerCase().includes(search.toLowerCase())
  ), [units, search]);

  if (!supabase) return <div className="min-h-screen bg-slate-50 p-6"><div className="mx-auto max-w-xl rounded-2xl border bg-white p-8"><CircleAlert className="mb-3 text-amber-600"/><h1 className="text-xl font-bold">Admin setup required</h1><p className="mt-2 text-sm text-slate-600">{getSupabaseConfigError()}</p></div></div>;
  if (authLoading) return <div className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Checking administrator session…</div>;
  if (!session) return <div className="grid min-h-screen place-items-center bg-slate-50 px-4 py-12">
    <form onSubmit={signIn} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
      <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft size={16}/> Back to website</Link>
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white"><ShieldCheck/></div>
      <p className="text-xs font-bold uppercase tracking-[.2em] text-slate-500">Urban American</p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-950">Administration</h1>
      <p className="mt-2 text-sm text-slate-500">Sign in with your authorised staff account.</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 grid gap-4">
        <Field label="Email"><Input type="email" autoComplete="username" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="name@company.com"/></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="Your password"/></Field>
        <Button type="submit" disabled={saving} className="mt-2 w-full">{saving ? "Signing in…" : "Sign in"} <ChevronDown size={16}/></Button>
      </div>
      <p className="mt-6 text-xs leading-5 text-slate-400">Access is restricted to staff accounts provisioned by the system administrator. Public registration is disabled.</p>
    </form>
  </div>;
  if (!profile) return <div className="grid min-h-screen place-items-center bg-slate-50 px-5"><div className="max-w-md rounded-2xl border bg-white p-7 text-center"><ShieldCheck className="mx-auto mb-3 text-amber-600" size={34}/><h1 className="text-xl font-semibold">Staff access not enabled</h1><p className="mt-2 text-sm text-slate-600">Your login is valid, but no active staff profile is linked to this account. Ask a super administrator to provision your profile.</p><Button className="mt-5" onClick={signOut}>Sign out</Button></div></div>;

  const nav = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "projects", label: "Projects", icon: Building2 },
    { id: "apartments", label: "Apartments", icon: DoorOpen },
    { id: "amenities", label: "Amenities", icon: Settings2 },
    ...(canManageSales ? [{ id: "leads", label: "Enquiries", icon: Users }, { id: "visits", label: "Site visits", icon: CalendarDays }] : []),
  ];
  const title = nav.find((item)=>item.id===tab)?.label || "Overview";

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="border-b border-slate-100 px-6 py-6"><Link to="/" className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Urban American</Link><p className="mt-1 text-lg font-semibold">Admin Console</p></div>
      <nav className="flex-1 space-y-1 px-3 py-5">{nav.map(({id,label,icon:Icon})=><button key={id} onClick={()=>{setTab(id);setSearch("");}} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${tab===id?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100"}`}><Icon size={18}/>{label}</button>)}</nav>
      <div className="border-t border-slate-100 p-4"><div className="mb-3 truncate text-sm font-semibold">{profile.full_name || profile.email}</div><div className="mb-3 text-xs capitalize text-slate-500">{role?.replaceAll("_"," ")}</div><button onClick={signOut} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"><LogOut size={16}/> Sign out</button></div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-slate-400">Management workspace</p><h1 className="mt-1 text-xl font-semibold">{title}</h1></div>
          <div className="flex items-center gap-2"><span className="hidden text-sm text-slate-500 sm:block">{profile.full_name || profile.email}</span><Button variant="secondary" onClick={loadData} disabled={loading}><RefreshCw size={15} className={loading?"animate-spin":""}/> Refresh</Button><button onClick={signOut} className="rounded-xl border border-slate-200 p-2.5 text-slate-600 lg:hidden" aria-label="Sign out"><LogOut size={17}/></button></div>
        </div>
        <div className="mt-4 flex gap-1 overflow-x-auto lg:hidden">{nav.map(({id,label})=><button key={id} onClick={()=>setTab(id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${tab===id?"bg-slate-900 text-white":"bg-slate-100 text-slate-600"}`}>{label}</button>)}</div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8">
        {error && <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><CircleAlert size={17} className="mt-0.5 shrink-0"/><span>{error}</span><button className="ml-auto" onClick={()=>setError("")} aria-label="Dismiss"><X size={16}/></button></div>}
        {notice && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"><Check size={17}/>{notice}<button className="ml-auto" onClick={()=>setNotice("")} aria-label="Dismiss"><X size={16}/></button></div>}

        {tab==="overview" && <section>
          <div className="mb-6"><h2 className="text-2xl font-semibold tracking-tight">Good day, {profile.full_name?.split(" ")[0] || "there"}.</h2><p className="mt-1 text-sm text-slate-500">Here's the current snapshot of your property catalogue and incoming activity.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total projects" value={stats?.projects_total ?? projects.length} icon={Building2} detail={`${stats?.projects_published ?? 0} published on website`}/>
            <StatCard label="Apartments" value={stats?.units_total ?? units.length} icon={DoorOpen} detail={`${stats?.units_available ?? 0} marked available`}/>
            <StatCard label="New enquiries" value={stats?.leads_new ?? leads.filter(x=>x.lead_status==="new").length} icon={Users} detail="Awaiting sales follow-up"/>
            <StatCard label="Site visit requests" value={stats?.site_visits_pending ?? visits.filter(x=>x.status==="requested").length} icon={CalendarDays} detail="Awaiting confirmation"/>
          </div>
          <div className="mt-7 grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Recent projects</h3><button onClick={()=>setTab("projects")} className="text-sm font-semibold text-slate-600 hover:text-slate-950">Manage projects →</button></div>{projects.slice(0,5).map(p=><div key={p.id} className="flex items-center justify-between border-t border-slate-100 py-3"><div><p className="text-sm font-medium">{p.name}</p><p className="text-xs text-slate-500">{p.location || "Location not set"}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{STATUS_LABELS[p.project_status] || p.project_status}</span></div>)}{!projects.length&&<p className="text-sm text-slate-500">No projects in the database yet.</p>}</div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Quick actions</h3><Activity size={18} className="text-slate-400"/></div><div className="grid gap-3 sm:grid-cols-2"><button onClick={()=>{setProjectForm({...EMPTY_PROJECT});setTab("projects");}} disabled={!canEditContent} className="rounded-xl border border-slate-200 p-4 text-left hover:border-slate-400 disabled:opacity-40"><Plus size={18}/><p className="mt-3 text-sm font-semibold">Add a project</p><p className="mt-1 text-xs text-slate-500">Create a new development listing.</p></button><button onClick={()=>{setUnitForm({...EMPTY_UNIT,project_id:projects[0]?.id||""});setTab("apartments");}} disabled={!canEditContent} className="rounded-xl border border-slate-200 p-4 text-left hover:border-slate-400 disabled:opacity-40"><Plus size={18}/><p className="mt-3 text-sm font-semibold">Add an apartment</p><p className="mt-1 text-xs text-slate-500">Add a unit to an existing project.</p></button></div>{!canEditContent&&<p className="mt-3 text-xs text-amber-700">Your current role has read-only content access.</p>}</div>
          </div>
        </section>}

        {tab==="projects" && <section>
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-2xl font-semibold">Projects</h2><p className="mt-1 text-sm text-slate-500">Create and maintain the developments shown in the catalogue.</p></div><Button disabled={!canEditContent} onClick={()=>setProjectForm({...EMPTY_PROJECT})}><Plus size={16}/> Add project</Button></div>
          <div className="mb-4 flex max-w-md items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={17} className="text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search projects…" className="w-full py-2.5 text-sm outline-none"/></div>
          {projectForm && <form onSubmit={saveProject} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-semibold">{projectForm.id?"Edit project":"Create project"}</h3><button type="button" onClick={()=>setProjectForm(null)}><X size={19}/></button></div><div className="grid gap-4 md:grid-cols-2">
            <Field label="Project name *"><Input required value={projectForm.name} onChange={e=>setProjectForm({...projectForm,name:e.target.value,slug:projectForm.id?projectForm.slug:slugify(e.target.value)})} placeholder="e.g. Skyline Residence"/></Field>
            <Field label="URL slug *"><Input required value={projectForm.slug} onChange={e=>setProjectForm({...projectForm,slug:slugify(e.target.value)})} placeholder="skyline-residence"/></Field>
            <Field label="Project type"><Select value={projectForm.project_type} onChange={e=>setProjectForm({...projectForm,project_type:e.target.value})}><option value="residential">Residential</option><option value="mixed_use">Mixed use</option><option value="commercial">Commercial</option><option value="other">Other</option></Select></Field>
            <Field label="Project status"><Select value={projectForm.project_status} onChange={e=>setProjectForm({...projectForm,project_status:e.target.value})}>{Object.entries(STATUS_LABELS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Location / address"><Input value={projectForm.location||""} onChange={e=>setProjectForm({...projectForm,location:e.target.value})} placeholder="Area, city"/></Field>
            <Field label="Land area"><Input value={projectForm.land_area||""} onChange={e=>setProjectForm({...projectForm,land_area:e.target.value})} placeholder="e.g. 8 Katha"/></Field>
            <Field label="Total floors"><Input type="number" min="0" value={projectForm.total_floors??""} onChange={e=>setProjectForm({...projectForm,total_floors:e.target.value})}/></Field>
            <Field label="Total apartments"><Input type="number" min="0" value={projectForm.total_apartments??""} onChange={e=>setProjectForm({...projectForm,total_apartments:e.target.value})}/></Field>
            <div className="md:col-span-2"><Field label="Cover image URL"><Input type="url" value={projectForm.cover_image_path||""} onChange={e=>setProjectForm({...projectForm,cover_image_path:e.target.value})} placeholder="https://…"/></Field></div>
            <div className="md:col-span-2"><Field label="Short description"><Input value={projectForm.short_description||""} onChange={e=>setProjectForm({...projectForm,short_description:e.target.value})}/></Field></div>
            <div className="md:col-span-2"><Field label="Full description"><Textarea rows={4} value={projectForm.description||""} onChange={e=>setProjectForm({...projectForm,description:e.target.value})}/></Field></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={projectForm.featured} onChange={e=>setProjectForm({...projectForm,featured:e.target.checked})}/> Featured project</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={projectForm.is_published} onChange={e=>setProjectForm({...projectForm,is_published:e.target.checked})}/> Publish on public website</label>
          </div><div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={()=>setProjectForm(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving?"Saving…":"Save project"}</Button></div></form>}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{filteredProjects.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Project</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Apartments</th><th className="px-5 py-3">Visibility</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredProjects.map(p=><tr key={p.id}><td className="px-5 py-4"><p className="font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.location||p.slug}</p></td><td className="px-5 py-4 capitalize">{STATUS_LABELS[p.project_status]||p.project_status}</td><td className="px-5 py-4">{units.filter(u=>u.project_id===p.id).length} units</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs ${p.is_published?"bg-green-50 text-green-700":"bg-amber-50 text-amber-700"}`}>{p.is_published?"Published":"Draft"}</span></td><td className="px-5 py-4"><div className="flex justify-end gap-2"><button disabled={!canEditContent} onClick={()=>setProjectForm({...p})} className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Edit</button><button disabled={!canEditContent} onClick={()=>deleteProject(p)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Delete project"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>:<div className="p-6"><Empty title="No projects found" text="Create your first project or adjust your search."/></div>}</div>
        </section>}

        {tab==="apartments" && <section>
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-2xl font-semibold">Apartments & units</h2><p className="mt-1 text-sm text-slate-500">Manage apartment inventory for each development.</p></div><Button disabled={!canEditContent||!projects.length} onClick={()=>setUnitForm({...EMPTY_UNIT,project_id:projects[0]?.id||""})}><Plus size={16}/> Add apartment</Button></div>
          <div className="mb-4 flex max-w-md items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={17} className="text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search unit or project…" className="w-full py-2.5 text-sm outline-none"/></div>
          {unitForm && <form onSubmit={saveUnit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-semibold">{unitForm.id?"Edit apartment":"Add apartment"}</h3><button type="button" onClick={()=>setUnitForm(null)}><X size={19}/></button></div><div className="grid gap-4 md:grid-cols-3">
            <Field label="Project *"><Select required value={unitForm.project_id} onChange={e=>setUnitForm({...unitForm,project_id:e.target.value})}><option value="">Select a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
            <Field label="Apartment / unit number *"><Input required value={unitForm.unit_number} onChange={e=>setUnitForm({...unitForm,unit_number:e.target.value})} placeholder="A-101"/></Field>
            <Field label="Block / tower"><Input value={unitForm.block||""} onChange={e=>setUnitForm({...unitForm,block:e.target.value})} placeholder="A"/></Field>
            <Field label="Floor"><Input type="number" min="0" value={unitForm.floor??""} onChange={e=>setUnitForm({...unitForm,floor:e.target.value})}/></Field>
            <Field label="Bedrooms"><Input type="number" min="0" value={unitForm.bedrooms??""} onChange={e=>setUnitForm({...unitForm,bedrooms:e.target.value})}/></Field>
            <Field label="Bathrooms"><Input type="number" min="0" value={unitForm.bathrooms??""} onChange={e=>setUnitForm({...unitForm,bathrooms:e.target.value})}/></Field>
            <Field label="Area (sq ft)"><Input type="number" min="0" step="0.01" value={unitForm.area_sqft??""} onChange={e=>setUnitForm({...unitForm,area_sqft:e.target.value})}/></Field>
            <Field label="Price (BDT)"><Input type="number" min="0" step="0.01" value={unitForm.price??""} onChange={e=>setUnitForm({...unitForm,price:e.target.value})} placeholder="Leave blank if confidential"/></Field>
            <Field label="Orientation"><Input value={unitForm.orientation||""} onChange={e=>setUnitForm({...unitForm,orientation:e.target.value})} placeholder="South facing"/></Field>
            <Field label="Availability"><Select value={unitForm.availability_status} onChange={e=>setUnitForm({...unitForm,availability_status:e.target.value})}><option value="available">Available</option><option value="reserved">Reserved</option><option value="sold">Sold</option><option value="allocated">Allocated</option><option value="off_market">Off market</option></Select></Field>
            <div className="md:col-span-2"><Field label="Description"><Input value={unitForm.description||""} onChange={e=>setUnitForm({...unitForm,description:e.target.value})}/></Field></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={unitForm.is_published} onChange={e=>setUnitForm({...unitForm,is_published:e.target.checked})}/> Show on public apartment finder</label>
          </div><div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={()=>setUnitForm(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving?"Saving…":"Save apartment"}</Button></div></form>}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{filteredUnits.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Unit</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Floor / area</th><th className="px-5 py-3">Availability</th><th className="px-5 py-3">Visibility</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredUnits.map(u=><tr key={u.id}><td className="px-5 py-4 font-semibold">{u.block?u.block+" / ":""}{u.unit_number}</td><td className="px-5 py-4">{u.projects?.name||"—"}</td><td className="px-5 py-4">{u.floor??"—"} / {u.area_sqft?Number(u.area_sqft).toLocaleString()+" sqft":"—"}</td><td className="px-5 py-4 capitalize">{u.availability_status.replace("_"," ")}</td><td className="px-5 py-4">{u.is_published?"Published":"Draft"}</td><td className="px-5 py-4"><div className="flex justify-end gap-2"><button disabled={!canEditContent} onClick={()=>setUnitForm({...u})} className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">Edit</button><button disabled={!canEditContent} onClick={()=>deleteUnit(u)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Delete apartment"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>:<div className="p-6"><Empty title="No apartments yet" text="Choose a project and add its first apartment unit."/></div>}</div>
        </section>}

        {tab==="amenities" && <section><div className="mb-5"><h2 className="text-2xl font-semibold">Project amenities</h2><p className="mt-1 text-sm text-slate-500">Maintain the facilities and features associated with each project.</p></div><form onSubmit={addAmenity} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto]"><Field label="Project"><Select required value={amenityProject} onChange={e=>setAmenityProject(e.target.value)}><option value="">Select project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field><Field label="Amenity name"><Input required value={amenityName} onChange={e=>setAmenityName(e.target.value)} placeholder="e.g. Rooftop garden"/></Field><div className="flex items-end"><Button type="submit" disabled={saving||!canEditContent}><Plus size={16}/> Add amenity</Button></div></form><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{amenities.map(a=><div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"><div><p className="font-semibold">{a.name}</p><p className="text-xs text-slate-500">{a.projects?.name||"Project"}</p></div><button disabled={!canEditContent} onClick={()=>removeAmenity(a.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Remove amenity"><Trash2 size={16}/></button></div>)}</div>{!amenities.length&&<Empty title="No amenities added" text="Add facilities such as parking, lifts, gardens and security."/>}</section>}

        {tab==="leads" && <section><div className="mb-5"><h2 className="text-2xl font-semibold">Customer enquiries</h2><p className="mt-1 text-sm text-slate-500">Recent enquiries submitted through public website forms.</p></div><div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{leads.length?<div className="overflow-x-auto"><table className="w-full min-w-[750px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Received</th></tr></thead><tbody className="divide-y divide-slate-100">{leads.map(l=><tr key={l.id}><td className="px-5 py-4"><p className="font-semibold">{l.full_name}</p><p className="text-xs text-slate-500">{l.phone} · {l.email}</p></td><td className="px-5 py-4">{l.projects?.name||"General enquiry"}</td><td className="px-5 py-4 capitalize">{l.lead_type.replaceAll("_"," ")}</td><td className="px-5 py-4 capitalize">{l.lead_status}</td><td className="px-5 py-4">{dateLabel(l.created_at)}</td></tr>)}</tbody></table></div>:<div className="p-6"><Empty title="No enquiries yet" text="New website enquiries will appear here when the form APIs are connected."/></div>}</div></section>}

        {tab==="visits" && <section><div className="mb-5"><h2 className="text-2xl font-semibold">Site visit requests</h2><p className="mt-1 text-sm text-slate-500">Review customer requests and confirm or update appointment status.</p></div><div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{visits.length?<div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Preferred date</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Update</th></tr></thead><tbody className="divide-y divide-slate-100">{visits.map(v=><tr key={v.id}><td className="px-5 py-4"><p className="font-semibold">{v.full_name}</p><p className="text-xs text-slate-500">{v.phone} · {v.email}</p></td><td className="px-5 py-4">{v.projects?.name||"—"}</td><td className="px-5 py-4">{dateLabel(v.preferred_date)} {v.preferred_time||""}</td><td className="px-5 py-4 capitalize">{v.status}</td><td className="px-5 py-4"><Select value={v.status} onChange={e=>updateVisitStatus(v.id,e.target.value)}><option value="requested">Requested</option><option value="confirmed">Confirmed</option><option value="rejected">Rejected</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></Select></td></tr>)}</tbody></table></div>:<div className="p-6"><Empty title="No site visit requests" text="New visit requests will appear here after the public form integration is enabled."/></div>}</div></section>}
        <p className="mt-8 text-center text-xs text-slate-400">Urban American Development · Staff workspace · {role?.replaceAll("_"," ")}</p>
      </main>
    </div>
  </div>;
}
