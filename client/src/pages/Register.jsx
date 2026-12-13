import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { errMsg } from '../api.js';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('join');
  const [form, setForm] = useState({ name: '', email: '', password: '', societyName: '', inviteCode: '', flat: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const payload = { name: form.name, email: form.email, password: form.password, mode };
    if (mode === 'create') payload.societyName = form.societyName;
    else Object.assign(payload, { inviteCode: form.inviteCode, flat: form.flat });
    try {
      await register(payload);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel narrow">
      <h2>Create your account</h2>
      <div className="tabs">
        <button type="button" className={mode === 'join' ? 'tab on' : 'tab'} onClick={() => setMode('join')}>Join my society</button>
        <button type="button" className={mode === 'create' ? 'tab on' : 'tab'} onClick={() => setMode('create')}>Set up a society</button>
      </div>
      <form onSubmit={submit}>
        <label>Full name<input required value={form.name} onChange={set('name')} /></label>
        <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
        <label>Password (6+ characters)<input type="password" required minLength={6} value={form.password} onChange={set('password')} /></label>
        {mode === 'create' ? (
          <label>Society name<input required value={form.societyName} onChange={set('societyName')} placeholder="Green Heights" /></label>
        ) : (
          <>
            <label>Invite code (ask your admin)<input required value={form.inviteCode} onChange={set('inviteCode')} placeholder="A1B2C3" /></label>
            <label>Flat number<input required value={form.flat} onChange={set('flat')} placeholder="B-402" /></label>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : mode === 'create' ? 'Create society' : 'Request to join'}</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </div>
  );
}
