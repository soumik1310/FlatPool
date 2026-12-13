import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function NewRequest() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ service: '', notes: '', preferredDate: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const payload = { service: form.service };
    if (form.notes) payload.notes = form.notes;
    if (form.preferredDate) payload.preferredDate = form.preferredDate;
    try {
      const res = await api.post('/requests', payload);
      navigate(`/requests/${res.data._id}`);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const today = new Date().toLocaleDateString('en-CA') // local date as YYYY-MM-DD;

  return (
    <div className="panel narrow">
      <h2>Lodge a request</h2>
      <p className="muted">Tell the society what service you need. Neighbours can join, and the more flats join, the lower the price.</p>
      <form onSubmit={submit}>
        <label>Service<input required value={form.service} onChange={set('service')} placeholder="AC cleaning, monthly groceries…" /></label>
        <label>Notes (optional)<textarea rows={3} maxLength={500} value={form.notes} onChange={set('notes')} placeholder="Number of units, brand, anything the vendor should know" /></label>
        <label>Wanted by (optional)<input type="date" min={today} value={form.preferredDate} onChange={set('preferredDate')} /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Lodging…' : 'Lodge request'}</button>
      </form>
    </div>
  );
}
