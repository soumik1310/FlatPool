process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret';
process.env.JWT_EXPIRES_IN = '1d';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');

// The first run downloads a MongoDB binary, so allow plenty of time for setup
jest.setTimeout(120000);

let mongod;

// Uses a throwaway in-memory MongoDB. Set TEST_MONGO_URI to run against an existing (empty, disposable) database instead.
beforeAll(async () => {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }
  await mongoose.connect(uri);
  await mongoose.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

const api = () => request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

const registerAdmin = async (societyName = 'Green Heights', email = 'admin@test.com') => {
  const res = await api().post('/api/auth/register').send({
    name: 'Asha Admin', email, password: 'secret123', mode: 'create', societyName,
  });
  return { token: res.body.token, inviteCode: res.body.user?.society?.inviteCode, res };
};

const registerResident = async (inviteCode, adminToken, n = 1) => {
  const res = await api().post('/api/auth/register').send({
    name: `Resident ${n}`, email: `r${n}@test.com`, password: 'secret123', mode: 'join', inviteCode, flat: `A-10${n}`,
  });
  const id = res.body.user._id;
  if (adminToken) await api().patch(`/api/residents/${id}/approve`).set(auth(adminToken));
  return { token: res.body.token, id, res };
};

const slabs = [
  { minParticipants: 1, price: 500 },
  { minParticipants: 3, price: 400 },
];

describe('auth and multi-tenancy', () => {
  test('creating a society makes an approved admin with an invite code', async () => {
    const { res } = await registerAdmin();
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user.approved).toBe(true);
    expect(res.body.user.society.inviteCode).toHaveLength(6);
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects duplicate email, bad invite code and invalid payloads', async () => {
    await registerAdmin();
    const dup = await registerAdmin('Other', 'admin@test.com');
    expect(dup.res.status).toBe(409);

    const badCode = await api().post('/api/auth/register').send({
      name: 'Bob', email: 'bob@test.com', password: 'secret123', mode: 'join', inviteCode: 'ZZZZZZ', flat: 'B1',
    });
    expect(badCode.status).toBe(404);

    const invalid = await api().post('/api/auth/register').send({ email: 'nope', mode: 'join' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.details.length).toBeGreaterThan(0);
  });

  test('login works and wrong password gives 401', async () => {
    await registerAdmin();
    const ok = await api().post('/api/auth/login').send({ email: 'admin@test.com', password: 'secret123' });
    expect(ok.status).toBe(200);
    const bad = await api().post('/api/auth/login').send({ email: 'admin@test.com', password: 'wrong' });
    expect(bad.status).toBe(401);
  });

  test('protected routes need a token', async () => {
    expect((await api().get('/api/requests')).status).toBe(401);
    expect((await api().get('/api/requests').set(auth('garbage'))).status).toBe(401);
  });

  test('a pending resident is blocked until the admin approves', async () => {
    const admin = await registerAdmin();
    const resident = await registerResident(admin.inviteCode);
    expect(resident.res.body.user.society.inviteCode).toBeUndefined();

    const blocked = await api().get('/api/requests').set(auth(resident.token));
    expect(blocked.status).toBe(403);

    await api().patch(`/api/residents/${resident.id}/approve`).set(auth(admin.token));
    const allowed = await api().get('/api/requests').set(auth(resident.token));
    expect(allowed.status).toBe(200);
  });

  test('residents cannot use admin routes', async () => {
    const admin = await registerAdmin();
    const resident = await registerResident(admin.inviteCode, admin.token);
    expect((await api().get('/api/residents').set(auth(resident.token))).status).toBe(403);
  });

  test('another society can never see or touch a request (404)', async () => {
    const adminA = await registerAdmin('Society A', 'a@test.com');
    const resA = await registerResident(adminA.inviteCode, adminA.token, 1);
    const created = await api().post('/api/requests').set(auth(resA.token)).send({ service: 'AC cleaning' });

    const adminB = await registerAdmin('Society B', 'b@test.com');
    const list = await api().get('/api/requests').set(auth(adminB.token));
    expect(list.body).toEqual([]);

    const id = created.body._id;
    expect((await api().get(`/api/requests/${id}`).set(auth(adminB.token))).status).toBe(404);
    expect(
      (await api().patch(`/api/requests/${id}/confirm`).set(auth(adminB.token)).send({ vendorName: 'CoolAir', slabs })).status
    ).toBe(404);
  });
});

describe('requests, joining and pricing', () => {
  let admin;
  let r1;
  let r2;
  let r3;

  beforeEach(async () => {
    admin = await registerAdmin();
    r1 = await registerResident(admin.inviteCode, admin.token, 1);
    r2 = await registerResident(admin.inviteCode, admin.token, 2);
    r3 = await registerResident(admin.inviteCode, admin.token, 3);
  });

  const lodge = async (token = r1.token) => (await api().post('/api/requests').set(auth(token)).send({ service: 'AC cleaning' })).body;

  test('lodging validates input and auto-joins the creator', async () => {
    const bad = await api().post('/api/requests').set(auth(r1.token)).send({ service: 'x' });
    expect(bad.status).toBe(400);

    const created = await lodge();
    const detail = await api().get(`/api/requests/${created._id}`).set(auth(r1.token));
    expect(detail.body.participantCount).toBe(1);
    expect(detail.body.joined).toBe(true);
  });

  test('admin cannot lodge or join requests', async () => {
    expect((await api().post('/api/requests').set(auth(admin.token)).send({ service: 'AC cleaning' })).status).toBe(403);
  });

  test('join once, no duplicates, leave while open', async () => {
    const created = await lodge();
    expect((await api().post(`/api/requests/${created._id}/join`).set(auth(r2.token))).status).toBe(201);
    expect((await api().post(`/api/requests/${created._id}/join`).set(auth(r2.token))).status).toBe(409);
    expect((await api().delete(`/api/requests/${created._id}/join`).set(auth(r2.token))).status).toBe(200);
    expect((await api().delete(`/api/requests/${created._id}/join`).set(auth(r2.token))).status).toBe(404);
  });

  test('invalid ids return 404, not 500', async () => {
    expect((await api().get('/api/requests/not-an-id').set(auth(r1.token))).status).toBe(404);
  });

  test('confirm computes the per-flat price from the slabs', async () => {
    const created = await lodge();
    await api().post(`/api/requests/${created._id}/join`).set(auth(r2.token));
    await api().post(`/api/requests/${created._id}/join`).set(auth(r3.token));

    const res = await api().patch(`/api/requests/${created._id}/confirm`).set(auth(admin.token)).send({ vendorName: 'CoolAir', slabs });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('confirmed');
    expect(res.body.participantCount).toBe(3);
    expect(res.body.finalPrice).toBe(400);
  });

  test('confirm rejects bad slabs and non-admins', async () => {
    const created = await lodge();
    const bad = await api().patch(`/api/requests/${created._id}/confirm`).set(auth(admin.token)).send({
      vendorName: 'CoolAir', slabs: [{ minParticipants: 2, price: 100 }],
    });
    expect(bad.status).toBe(400);

    const forbidden = await api().patch(`/api/requests/${created._id}/confirm`).set(auth(r1.token)).send({ vendorName: 'CoolAir', slabs });
    expect(forbidden.status).toBe(403);
  });

  test('after confirmation nobody can join or leave, and status follows the flow', async () => {
    const created = await lodge();
    await api().patch(`/api/requests/${created._id}/confirm`).set(auth(admin.token)).send({ vendorName: 'CoolAir', slabs });

    expect((await api().post(`/api/requests/${created._id}/join`).set(auth(r2.token))).status).toBe(409);
    expect((await api().delete(`/api/requests/${created._id}/join`).set(auth(r1.token))).status).toBe(409);
    expect((await api().patch(`/api/requests/${created._id}/confirm`).set(auth(admin.token)).send({ vendorName: 'CoolAir', slabs })).status).toBe(409);

    const done = await api().patch(`/api/requests/${created._id}/status`).set(auth(admin.token)).send({ status: 'completed' });
    expect(done.status).toBe(200);
    const again = await api().patch(`/api/requests/${created._id}/status`).set(auth(admin.token)).send({ status: 'cancelled' });
    expect(again.status).toBe(409);
  });

  test('removing a resident also removes their joins on open requests', async () => {
    const created = await lodge();
    await api().post(`/api/requests/${created._id}/join`).set(auth(r2.token));
    expect((await api().delete(`/api/residents/${r2.id}`).set(auth(admin.token))).status).toBe(200);
    const detail = await api().get(`/api/requests/${created._id}`).set(auth(r1.token));
    expect(detail.body.participantCount).toBe(1);
  });
});
