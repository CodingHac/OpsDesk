const express = require('express');
const { authenticate } = require('../middleware/authenticate');
const incidentController = require('../controllers/incidentController');

const router = express.Router();

router.use(authenticate);
router.post('/', incidentController.create);
router.get('/', incidentController.list);
router.patch('/:id/assign', incidentController.assign);
router.get('/:id', incidentController.get);
router.patch('/:id', incidentController.update);

module.exports = router;
