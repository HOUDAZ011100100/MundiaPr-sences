const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
  checkIn,
  manualAttendance,
  getMyAttendance,
} = require('../controllers/attendanceController');

const router = express.Router();

router.post('/checkin', protect, authorize('student'), checkIn);
router.patch('/manual', protect, authorize('teacher'), manualAttendance);
router.get('/me', protect, authorize('student'), getMyAttendance);

module.exports = router;
