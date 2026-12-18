const request = require('supertest');
const app = require('../src/app');

describe('API foundation', () => {
  test('GET /api/v1/health responds with a healthy status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.timestamp).toEqual(expect.any(String));
  });

  test('unknown API routes return a JSON 404 response', async () => {
    const response = await request(app).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body.status).toBe('error');
    expect(response.body.message).toMatch(/Route not found/);
  });
});
