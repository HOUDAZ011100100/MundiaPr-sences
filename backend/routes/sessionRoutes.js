const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
  getSessions,
  createSession,
  updateSessionStatus,
  generateQRCode,
} = require('../controllers/sessionController');
const { getSessionAttendance } = require('../controllers/attendanceController');

const router = express.Router();

router.get('/', protect, getSessions);
router.post('/', protect, authorize('teacher'), createSession);
router.patch('/:id/status', protect, authorize('teacher'), updateSessionStatus);
router.post('/:id/qrcode', protect, authorize('teacher'), generateQRCode);
router.get('/:id/attendance', protect, authorize('teacher'), getSessionAttendance);

module.exports = router;
