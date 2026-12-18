const mongoose = require('mongoose');
const config = require('./env');

async function connectDatabase() {
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(config.mongoUri);
}

module.exports = connectDatabase;
