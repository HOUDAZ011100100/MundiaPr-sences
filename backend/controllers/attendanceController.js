const crypto = require('crypto');
const Attendance = require('../models/Attendance');
const Course = require('../models/Course');
const Session = require('../models/Session');

// Record a student's presence from a valid QR code.
const checkIn = async (req, res) => {
  try {
    // Find an active session from the token hash.
    const { token } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Token QR requis' });
    }

    const qrTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await Session.findOne({ qrTokenHash });
    if (!session) {
      return res.status(400).json({ message: 'QR code invalide' });
    }
    if (session.status !== 'En cours' || !session.qrExpiresAt || session.qrExpiresAt <= new Date()) {
      return res.status(400).json({ message: 'QR code expiré ou séance inactive' });
    }

    // Check that the student belongs to the course.
    const course = await Course.findById(session.courseId);
    if (!course || !course.students.some((id) => id.toString() === req.user.id)) {
      return res.status(403).json({ message: "Vous n'êtes pas inscrit à ce cours" });
    }

    // Save one attendance record for this student and session.
    const attendance = await Attendance.create({
      studentId: req.user.id,
      sessionId: session._id,
      method: 'QR',
    });
    res.status(201).json(attendance);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Présence déjà enregistrée' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Show the teacher who is present and absent in a session.
const getSessionAttendance = async (req, res) => {
  try {
    // Find the session and its enrolled students.
    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    const course = await Course.findById(session.courseId).populate('students', 'name email');
    if (!course || course.teacherId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }

    // Split enrolled students by their attendance record.
    const records = await Attendance.find({ sessionId: session._id }).select('studentId');
    const presentIds = new Set(records.map((record) => record.studentId.toString()));
    const present = course.students.filter((student) => presentIds.has(student._id.toString()));
    const absent = course.students.filter((student) => !presentIds.has(student._id.toString()));
    res.json({
      session,
      totalEnrolled: course.students.length,
      presentCount: present.length,
      absentCount: absent.length,
      present,
      absent,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Let the teacher mark an enrolled student present or absent.
const manualAttendance = async (req, res) => {
  try {
    // Check the request and find the session.
    const { sessionId, studentId, status } = req.body || {};
    if (!sessionId || !studentId || !status) {
      return res.status(400).json({ message: 'sessionId, studentId et status requis' });
    }
    if (status !== 'present' && status !== 'absent') {
      return res.status(400).json({ message: 'Statut invalide (present ou absent)' });
    }

    const session = await Session.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    // Check the teacher and the student's enrollment.
    const course = await Course.findById(session.courseId);
    if (!course || course.teacherId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }
    if (!course.students.some((id) => id.toString() === studentId)) {
      return res.status(400).json({ message: "Étudiant non inscrit à ce cours" });
    }

    // Create or update a manual presence record.
    if (status === 'present') {
      const record = await Attendance.findOneAndUpdate(
        { studentId, sessionId },
        { studentId, sessionId, status: 'present', method: 'manual', checkInTime: new Date() },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
      );
      return res.json(record);
    }

    // Remove the record when the student is absent.
    await Attendance.findOneAndDelete({ studentId, sessionId });
    res.json({ message: 'Présence supprimée' });
  } catch (error) {
    if (error.name === 'CastError' || error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Données de présence invalides' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Show the authenticated student's attendance records.
const getMyAttendance = async (req, res) => {
  try {
    const records = await Attendance.find({ studentId: req.user.id })
      .sort({ checkInTime: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

// Show attendance rates for a course the user can access.
const getCourseStatistics = async (req, res) => {
  try {
    // Find the course and check the user's access.
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Cours non trouvé' });
    }
    const isTeacher = course.teacherId.toString() === req.user.id;
    const isStudent = course.students.some((id) => id.toString() === req.user.id);
    if (!isTeacher && !isStudent) {
      return res.status(403).json({ message: 'Accès refusé à ce cours' });
    }

    // Load sessions and presences for enrolled students.
    const courseSessions = await Session.find({ courseId: course._id })
      .sort({ date: 1, startTime: 1 });
    const records = await Attendance.find({
      sessionId: { $in: courseSessions.map((session) => session._id) },
      studentId: { $in: course.students },
    }).select('sessionId');

    // Count present students in each session.
    const counts = {};
    for (const record of records) {
      const id = record.sessionId.toString();
      counts[id] = (counts[id] || 0) + 1;
    }

    // Calculate the session and course rates as percentages.
    const totalStudents = course.students.length;
    const totalSessions = courseSessions.length;
    const sessions = courseSessions.map((session) => {
      const presentCount = counts[session._id.toString()] || 0;
      return {
        sessionId: session._id,
        date: session.date,
        startTime: session.startTime,
        status: session.status,
        presentCount,
        absentCount: totalStudents - presentCount,
        attendanceRate: totalStudents ? (presentCount / totalStudents) * 100 : 0,
      };
    });
    const totalPresent = sessions.reduce((sum, session) => sum + session.presentCount, 0);
    const averageAttendanceRate = totalStudents && totalSessions
      ? (totalPresent / (totalStudents * totalSessions)) * 100
      : 0;
    res.json({ totalStudents, totalSessions, averageAttendanceRate, sessions });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de cours invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
};

module.exports = {
  checkIn,
  getSessionAttendance,
  manualAttendance,
  getMyAttendance,
  getCourseStatistics,
};
