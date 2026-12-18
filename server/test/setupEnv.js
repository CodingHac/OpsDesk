process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/opsdesk-test';
process.env.JWT_SECRET ||= 'test-secret-with-at-least-32-characters';
process.env.NODE_ENV = 'test';
