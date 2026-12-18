jest.mock('../src/models/User', () => {
  const users = new Map();
  return {
    findById: jest.fn(async (id) => users.get(String(id)) || null),
    __setUsers: (entries) => {
      users.clear();
      for (const user of entries) users.set(user._id, user);
    },
  };
});

jest.mock('../src/models/Incident', () => {
  const incidents = new Map();
  let nextId = 1;

  function matchesValue(value, condition) {
    if (condition && typeof condition === 'object' && '$regex' in condition) {
      return new RegExp(condition.$regex, condition.$options).test(String(value || ''));
    }
    return String(value) === String(condition);
  }

  function matches(document, query) {
    if (!query || !Object.keys(query).length) return true;
    if (query.$and) return query.$and.every((part) => matches(document, part));
    if (query.$or) return query.$or.some((part) => matches(document, part));
    return Object.entries(query).every(([key, value]) => matchesValue(document[key], value));
  }

  function makeIncident(data) {
    return {
      ...data,
      _id: data._id || (nextId++).toString(16).padStart(24, '0'),
      save: jest.fn(async function save() {
        incidents.set(this._id, this);
        return this;
      }),
    };
  }

  return {
    create: jest.fn(async (data) => {
      const incident = makeIncident({
        severity: 'medium',
        status: 'open',
        assignedTo: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      });
      incidents.set(incident._id, incident);
      return incident;
    }),
    find: jest.fn((query) => {
      let offset = 0;
      const chain = {
        sort: jest.fn(() => chain),
        skip: jest.fn((value) => {
          offset = value;
          return chain;
        }),
        limit: jest.fn(async (limit) => [...incidents.values()]
          .filter((item) => matches(item, query))
          .slice(offset, offset + limit)),
      };
      return chain;
    }),
    countDocuments: jest.fn(async (query) => [...incidents.values()].filter((item) => matches(item, query)).length),
    findById: jest.fn(async (id) => incidents.get(String(id)) || null),
    __reset: () => {
      incidents.clear();
      nextId = 1;
    },
    __all: () => [...incidents.values()],
  };
});

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');

const admin = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', role: 'admin' };
const engineer1 = { _id: '111111111111111111111111', role: 'engineer' };
const engineer2 = { _id: '222222222222222222222222', role: 'engineer' };
const users = [admin, engineer1, engineer2];

function authCookie(user) {
  const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET);
  return `opsdesk_token=${token}`;
}

function makeIncident(overrides = {}) {
  return Incident.create({
    title: 'Database outage',
    description: 'Primary database is unavailable.',
    createdBy: engineer1._id,
    ...overrides,
  });
}

beforeEach(() => {
  User.__setUsers(users);
  Incident.__reset();
  jest.clearAllMocks();
});

describe('incident API', () => {
  test('authenticated engineer can create an incident owned by their account', async () => {
    const response = await request(app)
      .post('/api/v1/incidents')
      .set('Cookie', authCookie(engineer1))
      .send({
        title: 'Database outage',
        description: 'Primary database is unavailable.',
        severity: 'high',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      status: 'success',
      incident: { title: 'Database outage', severity: 'high', status: 'open', createdBy: engineer1._id },
    });
  });

  test('invalid incident data is rejected', async () => {
    const response = await request(app)
      .post('/api/v1/incidents')
      .set('Cookie', authCookie(engineer1))
      .send({ title: 'bad', description: 'short' });

    expect(response.status).toBe(400);
    expect(Incident.create).not.toHaveBeenCalled();
  });

  test('all incident endpoints reject unauthenticated requests', async () => {
    const response = await request(app).get('/api/v1/incidents');

    expect(response.status).toBe(401);
  });

  test('engineers see only incidents they created or are assigned', async () => {
    await makeIncident({ createdBy: engineer1._id });
    await makeIncident({ createdBy: engineer2._id, assignedTo: engineer1._id });
    await makeIncident({ createdBy: engineer2._id });

    const response = await request(app)
      .get('/api/v1/incidents')
      .set('Cookie', authCookie(engineer1));

    expect(response.status).toBe(200);
    expect(response.body.incidents).toHaveLength(2);
    expect(response.body.pagination.total).toBe(2);
  });

  test('engineer can read a visible incident but cannot read another engineer incident', async () => {
    const ownIncident = await makeIncident({ createdBy: engineer1._id });
    const otherIncident = await makeIncident({ createdBy: engineer2._id });

    const visible = await request(app)
      .get(`/api/v1/incidents/${ownIncident._id}`)
      .set('Cookie', authCookie(engineer1));
    const hidden = await request(app)
      .get(`/api/v1/incidents/${otherIncident._id}`)
      .set('Cookie', authCookie(engineer1));

    expect(visible.status).toBe(200);
    expect(hidden.status).toBe(404);
  });

  test('admin can access incidents across all engineers', async () => {
    await makeIncident({ createdBy: engineer1._id });
    await makeIncident({ createdBy: engineer2._id });

    const response = await request(app)
      .get('/api/v1/incidents')
      .set('Cookie', authCookie(admin));

    expect(response.status).toBe(200);
    expect(response.body.incidents).toHaveLength(2);
  });

  test('list supports status, severity, search, and pagination filters', async () => {
    await makeIncident({ title: 'Database outage', severity: 'critical' });
    await makeIncident({ title: 'Network issue', severity: 'low' });

    const response = await request(app)
      .get('/api/v1/incidents?status=open&severity=critical&search=database&page=1&limit=1')
      .set('Cookie', authCookie(admin));

    expect(response.status).toBe(200);
    expect(response.body.incidents).toHaveLength(1);
    expect(response.body.incidents[0].title).toBe('Database outage');
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
  });

  test('assignment is admin-only and accepts an Engineer target', async () => {
    const incident = await makeIncident();
    const denied = await request(app)
      .patch(`/api/v1/incidents/${incident._id}/assign`)
      .set('Cookie', authCookie(engineer1))
      .send({ assignedTo: engineer2._id });
    expect(denied.status).toBe(403);

    const assigned = await request(app)
      .patch(`/api/v1/incidents/${incident._id}/assign`)
      .set('Cookie', authCookie(admin))
      .send({ assignedTo: engineer2._id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.incident.assignedTo).toBe(engineer2._id);
  });

  test('admin cannot assign incident to a non-Engineer', async () => {
    const incident = await makeIncident();
    const response = await request(app)
      .patch(`/api/v1/incidents/${incident._id}/assign`)
      .set('Cookie', authCookie(admin))
      .send({ assignedTo: admin._id });

    expect(response.status).toBe(400);
  });

  test('cannot close an incident until it has been resolved', async () => {
    const incident = await makeIncident({ status: 'investigating' });
    const response = await request(app)
      .patch(`/api/v1/incidents/${incident._id}`)
      .set('Cookie', authCookie(engineer1))
      .send({ status: 'closed' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/Cannot transition/);
  });

  test('engineer cannot update an incident outside their visibility', async () => {
    const incident = await makeIncident({ createdBy: engineer2._id });
    const response = await request(app)
      .patch(`/api/v1/incidents/${incident._id}`)
      .set('Cookie', authCookie(engineer1))
      .send({ title: 'Unauthorized change' });

    expect(response.status).toBe(404);
  });

  test('rejects invalid MongoDB IDs before database lookup', async () => {
    const response = await request(app)
      .get('/api/v1/incidents/not-an-object-id')
      .set('Cookie', authCookie(engineer1));

    expect(response.status).toBe(400);
    expect(Incident.findById).not.toHaveBeenCalled();
  });

  test('normal updates reject client-supplied ownership and assignment fields', async () => {
    const incident = await makeIncident();
    const response = await request(app)
      .patch(`/api/v1/incidents/${incident._id}`)
      .set('Cookie', authCookie(engineer1))
      .send({ assignedTo: engineer2._id });

    expect(response.status).toBe(400);
  });
});
