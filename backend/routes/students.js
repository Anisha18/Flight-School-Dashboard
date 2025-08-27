const express = require('express');
const router = express.Router();
const { listStudents } = require('../controllers/studentController');

router.get('/', listStudents);

module.exports = router;
