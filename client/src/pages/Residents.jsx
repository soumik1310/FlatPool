import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Residents() {
  const { user } = useAuth();
  const [residents, setResidents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setResidents((await api.get('/residents')).data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const pending = residents.filter((r) => !r.approved);
  const approved = residents.filter((r) => r.approved);

  const Row = ({ r, isPending }) => (
    <li className="item">
      <div>
        <span className="title">{r.name}</span>
        <div className="muted small">Flat {r.flat} · {r.email}</div>
      </div>
      <div className="item-side">
        {isPending && <button className="btn" onClick={() => act(() => api.patch(`/residents/${r._id}/approve`))}>Approve</button>}
        <button className="btn ghost" onClick={() => window.confirm(`${isPending ? 'Reject' : 'Remove'} ${r.name}?`) && act(() => api.delete(`/residents/${r._id}`))}>
          {isPending ? 'Reject' : 'Remove'}
        </button>
      </div>
    </li>
  );

  return (
    <>
      <h2>Residents</h2>
      <p className="note">Invite code for {user.society?.name}: <strong className="code">{user.society?.inviteCode}</strong></p>
      {error && <p className="error">{error}</p>}
      {loading ? <p className="muted">Loading…</p> : (
        <>
          <h3>Waiting for approval ({pending.length})</h3>
          {pending.length === 0 ? <p className="muted">Nobody is waiting.</p> : <ul className="list">{pending.map((r) => <Row key={r._id} r={r} isPending />)}</ul>}
          <h3>Approved ({approved.length})</h3>
          {approved.length === 0 ? <p className="muted">No approved residents yet. Share the invite code above.</p> : <ul className="list">{approved.map((r) => <Row key={r._id} r={r} />)}</ul>}
        </>
      )}
    </>
  );
}
