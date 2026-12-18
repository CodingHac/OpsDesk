const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const User = require('../models/User');

const STATUS_TRANSITIONS = {
  open: ['investigating'],
  investigating: ['resolved'],
  resolved: ['closed'],
  closed: [],
};

class IncidentError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'IncidentError';
    this.statusCode = statusCode;
    this.expose = true;
  }
}

function validateId(id) {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id) || !mongoose.isValidObjectId(id)) {
    throw new IncidentError('Invalid incident ID', 400);
  }
}

function sameId(left, right) {
  return left != null && right != null && left.toString() === right.toString();
}

function canSeeIncident(user, incident) {
  if (user.role === 'admin') return true;
  return user.role === 'engineer'
    && (sameId(incident.createdBy, user._id) || sameId(incident.assignedTo, user._id));
}

async function findVisibleIncident(id, user) {
  validateId(id);
  const incident = await Incident.findById(id);
  if (!incident || !canSeeIncident(user, incident)) {
    throw new IncidentError('Incident not found', 404);
  }
  return incident;
}

async function createIncident(input, user) {
  return Incident.create({
    ...input,
    createdBy: user._id,
  });
}

async function listIncidents(filters, user) {
  const conditions = [];
  if (user.role === 'engineer') {
    conditions.push({
      $or: [{ createdBy: user._id }, { assignedTo: user._id }],
    });
  }
  if (filters.status) conditions.push({ status: filters.status });
  if (filters.severity) conditions.push({ severity: filters.severity });
  if (filters.search) {
    const escapedSearch = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    conditions.push({
      $or: [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
      ],
    });
  }

  const query = conditions.length ? { $and: conditions } : {};
  const skip = (filters.page - 1) * filters.limit;
  const [incidents, total] = await Promise.all([
    Incident.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Incident.countDocuments(query),
  ]);

  return {
    incidents,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

async function getIncident(id, user) {
  return findVisibleIncident(id, user);
}

async function updateIncident(id, input, user) {
  const incident = await findVisibleIncident(id, user);

  if (input.status && input.status !== incident.status) {
    const allowedTransitions = STATUS_TRANSITIONS[incident.status] || [];
    if (!allowedTransitions.includes(input.status)) {
      throw new IncidentError(
        incident.status === 'closed'
          ? 'Closed incidents cannot be reopened'
          : `Cannot transition incident from ${incident.status} to ${input.status}`,
        409,
      );
    }
  }

  Object.assign(incident, input);
  return incident.save();
}

async function assignIncident(id, assignedTo, user) {
  if (user.role !== 'admin') {
    throw new IncidentError('Forbidden', 403);
  }

  validateId(id);
  validateId(assignedTo);
  const assignee = await User.findById(assignedTo);
  if (!assignee || assignee.role !== 'engineer') {
    throw new IncidentError('Assignee must be an existing Engineer', 400);
  }

  const incident = await Incident.findById(id);
  if (!incident) throw new IncidentError('Incident not found', 404);

  incident.assignedTo = assignee._id;
  return incident.save();
}

module.exports = {
  IncidentError,
  assignIncident,
  createIncident,
  getIncident,
  listIncidents,
  updateIncident,
};
