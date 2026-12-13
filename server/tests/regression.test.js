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

describe('regressions', () => {
  let admin;
  let r1;
  let r2;
  beforeEach(async () => {
    admin = await registerAdmin();
    r1 = await registerResident(admin.inviteCode, admin.token, 1);
    r2 = await registerResident(admin.inviteCode, admin.token, 2);
  });

  const lodge = async () => (await api().post('/api/requests').set(auth(r1.token)).send({ service: 'AC cleaning' })).body;

  test('a join racing a confirm never leaves the saved count wrong', async () => {
    for (let i = 0; i < 15; i += 1) {
      const { _id } = await lodge();
      await Promise.all([
        api().patch(`/api/requests/${_id}/confirm`).set(auth(admin.token)).send({ vendorName: 'CoolAir', slabs }),
        api().post(`/api/requests/${_id}/join`).set(auth(r2.token)),
      ]);
      const { body } = await api().get(`/api/requests/${_id}`).set(auth(admin.token));
      expect(body.request.participantCount).toBe(body.participantCount);
    }
  });

  test('a flat cannot join twice by writing its number differently', async () => {
    const { _id } = await lodge();
    const res = await api().post('/api/auth/register').send({
      name: 'Flatmate', email: 'mate@test.com', password: 'secret123', mode: 'join', inviteCode: admin.inviteCode, flat: 'a101',
    });
    await api().patch(`/api/residents/${res.body.user._id}/approve`).set(auth(admin.token));
    const token = auth(res.body.token);
    expect((await api().post(`/api/requests/${_id}/join`).set(token)).status).toBe(409);
    const list = await api().get('/api/requests').set(token);
    expect(list.body[0]).toMatchObject({ joined: false, flatJoined: true });
  });

  test('today is accepted, the past is not, and missing fields read plainly', async () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const send = (body) => api().post('/api/requests').set(auth(r1.token)).send(body);
    expect((await send({ service: 'Pest control', preferredDate: today })).status).toBe(201);
    expect((await send({ service: 'Pest control', preferredDate: '2020-01-01' })).status).toBe(400);
    expect((await send({})).body.details[0].message).toBe('service is required');
  });

  test('a resident being removed cannot leave a join behind', async () => {
    for (let i = 3; i < 9; i += 1) {
      const r = await registerResident(admin.inviteCode, admin.token, i);
      const { _id } = await lodge();
      await Promise.all([
        api().delete(`/api/residents/${r.id}`).set(auth(admin.token)),
        api().post(`/api/requests/${_id}/join`).set(auth(r.token)),
      ]);
      const { body } = await api().get(`/api/requests/${_id}`).set(auth(admin.token));
      expect(body.participants.every((p) => p.name)).toBe(true);
    }
  });

  test('a date that does not exist is rejected with a clear message', async () => {
    const res = await api().post('/api/requests').set(auth(r1.token)).send({ service: 'Pest control', preferredDate: '2027-02-31' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].message).toBe('Enter a valid date');
  });
});
