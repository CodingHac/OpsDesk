const authService = require('../services/authService');
const { createEngineerSchema } = require('../validators/authValidators');

function validationError() {
  const error = new Error('Invalid request data');
  error.statusCode = 400;
  error.expose = true;
  return error;
}

async function createEngineer(req, res, next) {
  const parsed = createEngineerSchema.safeParse(req.body);
  if (!parsed.success) return next(validationError());

  try {
    const engineer = await authService.createEngineer(parsed.data);
    return res.status(201).json({ status: 'success', engineer: engineer.toJSON() });
  } catch (error) {
    return next(error);
  }
}

async function listEngineers(_req, res, next) {
  try {
    const engineers = await authService.listEngineers();
    return res.status(200).json({
      status: 'success',
      engineers: engineers.map((engineer) => engineer.toJSON()),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createEngineer, listEngineers };
