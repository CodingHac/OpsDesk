jest.mock('../src/models/User', () => {
  const users = new Map();
  let nextId = 1;

  function makeUser(data) {
    return {
      ...data,
      _id: data._id || String(nextId++),
      comparePassword: async (candidate) => candidate === data.password,
      toJSON() {
        const { password: _password, ...safeUser } = this;
        return safeUser;
      },
    };
  }

  return {
    create: jest.fn(async (data) => {
      if (users.has(data.email)) {
        const error = new Error('duplicate key');
        error.code = 11000;
        throw error;
      }
      const user = makeUser(data);
      users.set(user.email, user);
      return user;
    }),
    findOne: jest.fn((query) => ({
      select: jest.fn(async () => users.get(query.email) || null),
    })),
    findById: jest.fn(async (id) => [...users.values()].find((user) => user._id === id) || null),
    __reset: () => users.clear(),
  };
});

const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { authenticate, authorize } = require('../src/middleware/authenticate');

beforeEach(() => {
  User.__reset();
  jest.clearAllMocks();
});

describe('authentication API', () => {
  test('registration creates an engineer and never returns the password hash', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Engineer',
      email: 'Engineer@Example.com',
      password: 'secure-password',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ email: 'engineer@example.com', role: 'engineer' });
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('duplicate registration email is rejected', async () => {
    const payload = { name: 'Test Engineer', email: 'same@example.com', password: 'secure-password' };
    await request(app).post('/api/v1/auth/register').send(payload);

    const response = await request(app).post('/api/v1/auth/register').send(payload);

    expect(response.status).toBe(409);
  });

  test('public registration rejects a role field', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'secure-password',
      role: 'admin',
    });

    expect(response.status).toBe(400);
    expect(User.create).not.toHaveBeenCalled();
  });

  test('successful login sets an HTTP-only auth cookie and returns safe profile', async () => {
    await User.create({ name: 'Test Engineer', email: 'user@example.com', password: 'secure-password', role: 'engineer' });

    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'USER@example.com',
      password: 'secure-password',
    });

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('invalid login returns generic credentials error', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'missing@example.com',
      password: 'wrong-password',
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  test('protected current-user endpoint rejects unauthenticated requests', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
  });

  test('authenticated current-user endpoint returns a safe profile', async () => {
    const registration = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Engineer',
      email: 'user@example.com',
      password: 'secure-password',
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', registration.headers['set-cookie']);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: 'user@example.com', role: 'engineer' });
    expect(response.body.user).not.toHaveProperty('password');
  });

  test('logout clears the authentication cookie', async () => {
    const response = await request(app).post('/api/v1/auth/logout');

    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toMatch(/opsdesk_token=;/);
    expect(response.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00 GMT/i);
  });

  test('role authorization denies engineers and permits admins', async () => {
    const testApp = express();
    testApp.use(express.json(), require('cookie-parser')());
    testApp.get('/admin-only', authenticate, authorize('admin'), (_req, res) => res.sendStatus(204));

    const engineer = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Engineer',
      email: 'engineer@example.com',
      password: 'secure-password',
    });
    const denied = await request(testApp)
      .get('/admin-only')
      .set('Cookie', engineer.headers['set-cookie']);
    expect(denied.status).toBe(403);

    const admin = await User.create({
      name: 'Test Admin',
      email: 'admin@example.com',
      password: 'secure-password',
      role: 'admin',
    });
    const token = jwt.sign({ sub: admin._id }, process.env.JWT_SECRET);
    const permitted = await request(testApp)
      .get('/admin-only')
      .set('Cookie', `opsdesk_token=${token}`);
    expect(permitted.status).toBe(204);
  });
});
