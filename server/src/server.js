const app = require('./app');
const config = require('./config/env');
const connectDatabase = require('./config/database');

async function startServer() {
  config.validateRuntimeConfig();
  await connectDatabase();

  return app.listen(config.port, () => {
    console.log(`OpsDesk API listening on port ${config.port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start OpsDesk API:', error.message);
    process.exitCode = 1;
  });
}

module.exports = startServer;
