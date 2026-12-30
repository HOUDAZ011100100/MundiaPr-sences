const express = require('express');
const router = express.Router();

const {
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  toggleCourseStatus,
  addStudents,
} = require('../controllers/courseController');

const { protect, authorize } = require('../middlewares/authMiddleware');

// Get courses
router.get('/', protect, getCourses);

// Create a course
router.post('/', protect, authorize('teacher'), createCourse);

// Update a course
router.put('/:id', protect, authorize('teacher'), updateCourse);

// Delete a course
router.delete('/:id', protect, authorize('teacher'), deleteCourse);

// Deactivate or reactivate a course
router.patch('/:id/status', protect, authorize('teacher'), toggleCourseStatus);

// Add students
router.post('/:id/students', protect, authorize('teacher'), addStudents);

module.exports = router;