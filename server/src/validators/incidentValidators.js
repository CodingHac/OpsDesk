const { z } = require('zod');

const incidentSeverities = ['low', 'medium', 'high', 'critical'];
const incidentStatuses = ['open', 'investigating', 'resolved', 'closed'];

const createIncidentSchema = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(10).max(2000),
  severity: z.enum(incidentSeverities).optional(),
}).strict();

const updateIncidentSchema = z.object({
  title: z.string().trim().min(5).max(120).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  severity: z.enum(incidentSeverities).optional(),
  status: z.enum(incidentStatuses).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one permitted field is required',
});

const assignIncidentSchema = z.object({
  assignedTo: z.string().regex(/^[a-f\d]{24}$/i),
}).strict();

const listIncidentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(incidentStatuses).optional(),
  severity: z.enum(incidentSeverities).optional(),
  search: z.string().trim().min(1).max(120).optional(),
}).strict();

module.exports = {
  assignIncidentSchema,
  createIncidentSchema,
  incidentSeverities,
  incidentStatuses,
  listIncidentsSchema,
  updateIncidentSchema,
};
