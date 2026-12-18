const express = require('express');
const { createEngineer, listEngineers } = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/authenticate');

const router = express.Router();

router.use(authenticate, authorize('admin'));
router.post('/engineers', createEngineer);
router.get('/engineers', listEngineers);

module.exports = router;
