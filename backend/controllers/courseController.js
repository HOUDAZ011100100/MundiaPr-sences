const mongoose = require('mongoose');
const Course = require('../models/Course');
const User = require('../models/User');

// Get courses
const getCourses = async (req, res) => {
  try {
    const filter = req.user.role === 'teacher'
        ? { teacherId: req.user.id }
        : { students: req.user.id, isActive: true };

    const courses = await Course.find(filter);
    res.json(courses);
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération des cours' });
  }
};

// Create a course
const createCourse = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Le nom du cours est requis' });
    }

    if (description !== undefined && typeof description !== 'string') {
        return res.status(400).json({ message: 'Description invalide' });
    }

    const course = await Course.create({
      name: name.trim(),
      description: description || '',
      teacherId: req.user.id,
    });

    res.status(201).json({
      message: 'Cours créé avec succès',
      course,
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la création du cours' });
  }
};

// Update a course
const updateCourse = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      teacherId: req.user.id,
    });

    if (!course) {
      return res.status(404).json({ message: 'Cours introuvable' });
    }

    const { name, description } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Nom invalide' });
      }
      course.name = name.trim();
    }

    if (description !== undefined) {
        if (typeof description !== 'string') {
            return res.status(400).json({ message: 'Description invalide' });
        }

        course.description = description;
    }

    await course.save();
    res.json({ message: 'Cours modifié avec succès', course });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la modification du cours' });
  }
};

// Delete a course
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findOneAndDelete({
      _id: req.params.id,
      teacherId: req.user.id,
    });

    if (!course) {
      return res.status(404).json({ message: 'Cours introuvable' });
    }

    res.json({ message: 'Cours supprimé avec succès' });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la suppression du cours' });
  }
};

// Deactivate or reactivate a course
const toggleCourseStatus = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      teacherId: req.user.id,
    });

    if (!course) {
      return res.status(404).json({ message: 'Cours introuvable' });
    }

    course.isActive = !course.isActive;

    await course.save();

    res.json({
      message: course.isActive
        ? 'Cours réactivé avec succès'
        : 'Cours désactivé avec succès',
      course,
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors du changement de statut' });
  }
};

// Add students to a course
const addStudents = async (req, res) => {
  try {
    const { studentIds } = req.body;

    if (
        !Array.isArray(studentIds) ||
        studentIds.length === 0 ||
        studentIds.some(id => !mongoose.Types.ObjectId.isValid(id))
    ) {
        return res.status(400).json({ message: 'Liste des étudiants invalide' });
    }

    const course = await Course.findOne({
      _id: req.params.id,
      teacherId: req.user.id,
    });

    if (!course) {
      return res.status(404).json({ message: 'Cours introuvable' });
    }

    const students = await User.find({
      _id: { $in: studentIds },
      role: 'student',
    }).select('_id');

    if (students.length !== new Set(studentIds.map(String)).size) {
      return res.status(400).json({ message: 'Étudiants introuvables ou IDs invalides' });
    }

    for (const student of students) {
      const alreadyAdded = course.students.some(
        id => id.toString() === student._id.toString()
        );

        if (!alreadyAdded) {
            course.students.push(student._id);
        }
    }
    await course.save();
    res.json({ message: 'Étudiants ajoutés avec succès', course });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de l’ajout des étudiants' });
  }
};

module.exports = {
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  toggleCourseStatus,
  addStudents,
};
