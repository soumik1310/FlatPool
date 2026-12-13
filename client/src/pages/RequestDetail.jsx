import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg, rupees, shortDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const emptySlabs = [{ minParticipants: 1, price: '' }];

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [slabs, setSlabs] = useState(emptySlabs);
  const [busy, setBusy] = useState(false);

  const errorRef = useRef(null);

  // Bring a new error into view, even when the button that caused it is far down the page
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  const load = useCallback(async () => {
    try {
      setData((await api.get(`/requests/${id}`)).data);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const setSlab = (i, key, value) => setSlabs(slabs.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)));

  if (error && !data) return <p className="error">{error} <Link to="/">Back to requests</Link></p>;
  if (!data) return <p className="muted">Loading…</p>;

  const { request: r, participants, participantCount, joined, flatJoined } = data;
  const isOpen = r.status === 'open';

  return (
    <>
      <p><Link to="/">← All requests</Link></p>
      <div className="panel">
        <div className="row between">
          <h2>{r.service}</h2>
          <span className={`pill ${r.status}`}>{r.status}</span>
        </div>
        <p className="muted">
          Lodged by {r.createdBy ? `${r.createdBy.name} (${r.createdBy.flat})` : 'a former resident'}{r.preferredDate && ` · wanted by ${shortDate(r.preferredDate)}`}
        </p>
        {r.notes && <p>{r.notes}</p>}

        {r.status === 'confirmed' || r.status === 'completed' ? (
          <div className="deal">
            <div><span className="muted small">Vendor</span><br /><strong>{r.vendorName}</strong></div>
            <div><span className="muted small">Price per flat</span><br /><strong className="price big">{rupees(r.finalPrice)}</strong></div>
            <div><span className="muted small">Flats in the deal</span><br /><strong>{r.participantCount}</strong></div>
          </div>
        ) : null}

        {error && <p ref={errorRef} className="error">{error}</p>}

        {user.role === 'resident' && isOpen && flatJoined && !joined && <p className="muted">Your flat has already joined.</p>}
        {user.role === 'resident' && isOpen && (joined || !flatJoined) && (
          <button disabled={busy} className={joined ? 'btn ghost' : 'btn'} onClick={() => act(() => (joined ? api.delete(`/requests/${id}/join`) : api.post(`/requests/${id}/join`)))}>
            {joined ? 'Leave this request' : 'Join this request'}
          </button>
        )}
      </div>

      <div className="panel">
        <h3>{participantCount} {participantCount === 1 ? 'flat' : 'flats'} in</h3>
        <ul className="plain">
          {participants.map((p) => (
            <li key={p._id}>{p.flat} <span className="muted">· {p.name || 'former resident'}</span></li>
          ))}
        </ul>
      </div>

      {user.role === 'admin' && isOpen && (
        <div className="panel">
          <h3>Confirm with a vendor</h3>
          <p className="muted">Enter the vendor and their price slabs. The price per flat is set by how many flats are in when you confirm ({participantCount} now).</p>
          <label>Vendor name<input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="CoolAir Services" /></label>
          {slabs.map((s, i) => (
            <div className="slab" key={i}>
              <label>From (flats)<input type="number" min="1" value={s.minParticipants} onChange={(e) => setSlab(i, 'minParticipants', e.target.value)} /></label>
              <label>Price per flat (₹)<input type="number" min="1" value={s.price} onChange={(e) => setSlab(i, 'price', e.target.value)} /></label>
              {slabs.length > 1 && <button type="button" className="btn ghost" onClick={() => setSlabs(slabs.filter((_, idx) => idx !== i))}>Remove</button>}
            </div>
          ))}
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => setSlabs([...slabs, { minParticipants: '', price: '' }])}>Add slab</button>
            <button disabled={busy} className="btn" onClick={() => act(() => api.patch(`/requests/${id}/confirm`, { vendorName, slabs }))}>Confirm request</button>
          </div>
        </div>
      )}

      {user.role === 'admin' && !isOpen && r.status === 'confirmed' && (
        <div className="row">
          <button disabled={busy} className="btn" onClick={() => act(() => api.patch(`/requests/${id}/status`, { status: 'completed' }))}>Mark completed</button>
        </div>
      )}
      {user.role === 'admin' && (isOpen || r.status === 'confirmed') && (
        <div className="row">
          <button disabled={busy} className="btn danger" onClick={() => window.confirm('Cancel this request?') && act(() => api.patch(`/requests/${id}/status`, { status: 'cancelled' }))}>Cancel request</button>
        </div>
      )}
    </>
  );
}
