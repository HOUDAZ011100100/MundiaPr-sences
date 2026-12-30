const crypto = require('crypto');
const QRCode = require('qrcode');
const Course = require('../models/Course');
const Session = require('../models/Session');

// Show only sessions from courses the user can access.
const getSessions = async (req, res) => {
  try {
    // Find the user's courses, including the requested course if given.
    const courseFilter = {};
    if (req.user.role === 'teacher') {
      courseFilter.teacherId = req.user.id;
    } else if (req.user.role === 'student') {
      courseFilter.students = req.user.id;
    } else {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    if (req.query.courseId) courseFilter._id = req.query.courseId;

    const courses = await Course.find(courseFilter).select('_id');
    if (req.query.courseId && courses.length === 0) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }

    // Return sessions for those courses.
    const courseIds = courses.map((course) => course._id);
    const sessions = await Session.find({ courseId: { $in: courseIds } })
      .sort({ date: 1, startTime: 1 });
    res.json(sessions);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de cours invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Create a session for one of the teacher's courses.
const createSession = async (req, res) => {
  try {
    // Check the required fields and course ownership.
    const { courseId, date, startTime, endTime } = req.body || {};
    if (!courseId || !date || !startTime || !endTime) {
      return res.status(400).json({ message: 'Tous les champs sont requis' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: 'Cours non trouvé' });
    }
    if (course.teacherId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }

    // Save the new session.
    const session = await Session.create({
      courseId,
      date,
      startTime,
      endTime,
      status: 'Programmée',
    });
    res.status(201).json(session);
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: 'Données de séance invalides' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Change the status of a session owned by the teacher.
const updateSessionStatus = async (req, res) => {
  try {
    // Check the new status and find the session.
    const { status } = req.body || {};
    if (!['Programmée', 'En cours', 'Terminée'].includes(status)) {
      return res.status(400).json({ message: 'Statut invalide' });
    }

    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    // Check that the teacher owns the course.
    const course = await Course.findById(session.courseId);
    if (!course || course.teacherId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }

    // A finished session cannot keep an active QR code.
    session.status = status;
    if (status === 'Terminée') {
      session.qrTokenHash = null;
      session.qrExpiresAt = null;
    }
    await session.save();
    res.json(session);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Generate a QR code for a teacher's active session.
const generateQRCode = async (req, res) => {
  try {
    // Find the session and check the teacher's access.
    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    const course = await Course.findById(session.courseId);
    if (!course || course.teacherId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }
    if (session.status === 'Terminée') {
      return res.status(400).json({ message: 'Séance terminée' });
    }

    // Check how long the QR code should work.
    const { durationMinutes = 5 } = req.body || {};
    const minutes = Number(durationMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return res.status(400).json({ message: 'Durée invalide' });
    }

    // Store the token hash and expiration time.
    const token = crypto.randomBytes(32).toString('hex');
    const qrTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const qrExpiresAt = new Date(Date.now() + minutes * 60 * 1000);
    session.status = 'En cours';
    session.qrTokenHash = qrTokenHash;
    session.qrExpiresAt = qrExpiresAt;
    await session.save();

    // Send the QR image and token to the teacher.
    const qrImage = await QRCode.toDataURL(token);
    res.json({ sessionId: session._id, token, qrImage, qrExpiresAt });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

module.exports = { getSessions, createSession, updateSessionStatus, generateQRCode };
