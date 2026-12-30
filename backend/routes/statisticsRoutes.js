const express = require('express');
const { protect } = require('../middlewares/authMiddleware');
const { getCourseStatistics } = require('../controllers/attendanceController');

const router = express.Router();

// Allow signed-in users to view statistics for their own courses.
router.get('/courses/:id', protect, getCourseStatistics);

module.exports = router;
