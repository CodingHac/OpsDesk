jest.mock('../src/models/User', () => {
  const users = new Map();

  function makeUser(data) {
    return {
      ...data,
      toJSON() {
        const { password: _password, ...safeUser } = this;
        return safeUser;
      },
    };
  }

  return {
    create: jest.fn(async (data) => {
      if ([...users.values()].some((user) => user.email === data.email)) {
        const error = new Error('duplicate key');
        error.code = 11000;
        throw error;
      }
      const user = makeUser({ ...data, _id: '333333333333333333333333' });
      users.set(user._id, user);
      return user;
    }),
    find: jest.fn((query) => {
      const result = {
        select: jest.fn(() => result),
        sort: jest.fn(async () => [...users.values()]
          .filter((user) => user.role === query.role)
          .sort((left, right) => left.name.localeCompare(right.name))),
      };
      return result;
    }),
    findById: jest.fn(async (id) => users.get(String(id)) || null),
    __setUsers: (entries) => {
      users.clear();
      for (const entry of entries) {
        const user = makeUser(entry);
        users.set(user._id, user);
      }
    },
    __reset: () => users.clear(),
  };
});

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

const admin = {
  _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  name: 'Assessment Admin',
  email: 'admin@example.com',
  password: 'stored-admin-password',
  role: 'admin',
};
const engineer = {
  _id: '111111111111111111111111',
  name: 'Existing Engineer',
  email: 'engineer@example.com',
  password: 'stored-engineer-password',
  role: 'engineer',
};

function authCookie(user) {
  const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET);
  return `opsdesk_token=${token}`;
}

beforeEach(() => {
  User.__setUsers([admin, engineer]);
  jest.clearAllMocks();
});

describe('Admin Engineer management API', () => {
  test('Engineers receive 403 for Engineer creation and listing', async () => {
    const cookie = authCookie(engineer);
    const createResponse = await request(app)
      .post('/api/v1/admin/engineers')
      .set('Cookie', cookie)
      .send({ name: 'New Engineer', email: 'new@example.com', password: 'secure-password' });
    const listResponse = await request(app)
      .get('/api/v1/admin/engineers')
      .set('Cookie', cookie);

    expect(createResponse.status).toBe(403);
    expect(listResponse.status).toBe(403);
    expect(User.create).not.toHaveBeenCalled();
    expect(User.find).not.toHaveBeenCalled();
  });

  test('rejects invalid input and client-supplied roles', async () => {
    const cookie = authCookie(admin);
    const invalid = await request(app)
      .post('/api/v1/admin/engineers')
      .set('Cookie', cookie)
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    const elevated = await request(app)
      .post('/api/v1/admin/engineers')
      .set('Cookie', cookie)
      .send({ name: 'New Admin', email: 'new-admin@example.com', password: 'secure-password', role: 'admin' });

    expect(invalid.status).toBe(400);
    expect(elevated.status).toBe(400);
    expect(User.create).not.toHaveBeenCalled();
  });

  test('Admin creates a normalized Engineer and response omits password', async () => {
    const response = await request(app)
      .post('/api/v1/admin/engineers')
      .set('Cookie', authCookie(admin))
      .send({ name: 'New Engineer', email: '  NEW@EXAMPLE.COM  ', password: 'secure-password' });

    expect(response.status).toBe(201);
    expect(response.body.engineer).toMatchObject({
      name: 'New Engineer',
      email: 'new@example.com',
      role: 'engineer',
    });
    expect(response.body.engineer).not.toHaveProperty('password');
    expect(User.create).toHaveBeenCalledWith({
      name: 'New Engineer',
      email: 'new@example.com',
      password: 'secure-password',
      role: 'engineer',
    });
  });

  test('duplicate Engineer email is rejected', async () => {
    const response = await request(app)
      .post('/api/v1/admin/engineers')
      .set('Cookie', authCookie(admin))
      .send({ name: 'Duplicate Engineer', email: 'ENGINEER@example.com', password: 'secure-password' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/already exists/);
  });

  test('Admin listing contains only safe Engineer profiles', async () => {
    const response = await request(app)
      .get('/api/v1/admin/engineers')
      .set('Cookie', authCookie(admin));

    expect(response.status).toBe(200);
    expect(response.body.engineers).toHaveLength(1);
    expect(response.body.engineers[0]).toMatchObject({
      name: 'Existing Engineer',
      email: 'engineer@example.com',
      _id: engineer._id,
    });
    expect(response.body.engineers[0]).not.toHaveProperty('password');
    expect(User.find).toHaveBeenCalledWith({ role: 'engineer' });
    expect(User.find.mock.results[0].value.select).toHaveBeenCalledWith('-password');
  });
});
