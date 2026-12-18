const incidentService = require('../services/incidentService');
const {
  assignIncidentSchema,
  createIncidentSchema,
  listIncidentsSchema,
  updateIncidentSchema,
} = require('../validators/incidentValidators');

function validationError() {
  const error = new Error('Invalid request data');
  error.statusCode = 400;
  error.expose = true;
  return error;
}

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw validationError();
  return result.data;
}

async function create(req, res, next) {
  try {
    const input = parse(createIncidentSchema, req.body);
    const incident = await incidentService.createIncident(input, req.user);
    return res.status(201).json({ status: 'success', incident });
  } catch (error) {
    return next(error);
  }
}

async function list(req, res, next) {
  try {
    const filters = parse(listIncidentsSchema, req.query);
    const result = await incidentService.listIncidents(filters, req.user);
    return res.status(200).json({ status: 'success', ...result });
  } catch (error) {
    return next(error);
  }
}

async function get(req, res, next) {
  try {
    const incident = await incidentService.getIncident(req.params.id, req.user);
    return res.status(200).json({ status: 'success', incident });
  } catch (error) {
    return next(error);
  }
}

async function update(req, res, next) {
  try {
    const input = parse(updateIncidentSchema, req.body);
    const incident = await incidentService.updateIncident(req.params.id, input, req.user);
    return res.status(200).json({ status: 'success', incident });
  } catch (error) {
    return next(error);
  }
}

async function assign(req, res, next) {
  try {
    const { assignedTo } = parse(assignIncidentSchema, req.body);
    const incident = await incidentService.assignIncident(req.params.id, assignedTo, req.user);
    return res.status(200).json({ status: 'success', incident });
  } catch (error) {
    return next(error);
  }
}

module.exports = { assign, create, get, list, update };
