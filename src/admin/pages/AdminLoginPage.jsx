import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.js';

export function AdminLoginPage() {
  const { signIn, user, profile, loading, configured } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user && profile?.is_active) return <Navigate to="/admin" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const result = await signIn(email.trim(), password);
    if (result.error) setError(result.error.message);
    else navigate('/admin', { replace: true });
    setSubmitting(false);
  };

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/" className="text-sm font-semibold text-navy-900">← Back to website</Link>
        <h1 className="mt-6 text-2xl font-bold text-navy-950">Staff sign in</h1>
        <p className="mt-2 text-sm text-slate-600">Authorized Urban American Development staff only.</p>
        {!configured && <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Supabase is not configured. Add the public Supabase URL and publishable key to enable sign in.</p>}
        {error && <p role="alert" className="mt-5 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Email
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <button disabled={!configured || submitting || loading} className="w-full rounded-lg bg-navy-900 px-4 py-3 font-semibold text-white disabled:opacity-50">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-5 text-xs text-slate-500">Staff accounts must be created by an administrator. Public registration is disabled.</p>
      </div>
    </main>
  );
}
