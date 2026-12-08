const crypto = require('crypto');
const Attendance = require('../models/Attendance');
const Session = require('../models/Session');

const checkIn = async (req, res) => {
  try {
    const { token } = req.body || {};

    if (!token) {
      return res.status(400).json({ message: 'Token QR requis' });
    }

    const qrTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await Session.findOne({ qrTokenHash });

    if (!session) {
      return res.status(400).json({ message: 'QR code invalide' });
    }

    if (
      session.status !== 'En cours' ||
      !session.qrExpiresAt ||
      session.qrExpiresAt <= new Date()
    ) {
      return res.status(400).json({ message: 'QR code expiré ou séance inactive' });
    }

    const studentId = req.user.id || req.user._id;

    const attendance = await Attendance.create({
      studentId,
      sessionId: session._id,
      method: 'QR',
    });

    res.status(201).json(attendance);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Présence déjà enregistrée' });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const getSessionAttendance = async (req, res) => {
  try {
    const records = await Attendance.find({ sessionId: req.params.id });
    res.json(records);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const manualAttendance = async (req, res) => {
  try {
    const { sessionId, studentId, status } = req.body || {};

    if (!sessionId || !studentId || !status) {
      return res.status(400).json({ message: 'sessionId, studentId et status requis' });
    }

    if (status === 'present') {
      const record = await Attendance.findOneAndUpdate(
        { studentId, sessionId },
        {
          studentId,
          sessionId,
          status: 'present',
          method: 'manual',
          checkInTime: new Date(),
        },
        {
          upsert: true,
          returnDocument: 'after',
          setDefaultsOnInsert: true,
        }
      );

      return res.json(record);
    }

    if (status === 'absent') {
      await Attendance.findOneAndDelete({ studentId, sessionId });
      return res.json({ message: 'Présence supprimée' });
    }

    return res.status(400).json({ message: 'Statut invalide (present ou absent)' });
  } catch (error) {
    if (error.name === 'CastError' || error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const getMyAttendance = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const records = await Attendance.find({ studentId }).sort({ checkInTime: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

module.exports = {
  checkIn,
  getSessionAttendance,
  manualAttendance,
  getMyAttendance,
};
