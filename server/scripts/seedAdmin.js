const { z } = require('zod');
const config = require('../src/config/env');
const connectDatabase = require('../src/config/database');
const User = require('../src/models/User');

const adminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128),
});

async function seedAdmin() {
  const credentials = adminSchema.safeParse({
    name: config.adminName,
    email: config.adminEmail,
    password: config.adminPassword,
  });
  if (!credentials.success) {
    throw new Error('Set valid ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables');
  }

  config.validateRuntimeConfig();
  await connectDatabase();
  const existingAdmin = await User.findOne({ email: credentials.data.email });
  if (existingAdmin) {
    throw new Error('An account with the configured admin email already exists');
  }

  await User.create({ ...credentials.data, role: 'admin' });
  console.log('Initial admin account created');
}

seedAdmin()
  .catch((error) => {
    console.error('Admin seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await require('mongoose').disconnect();
  });
