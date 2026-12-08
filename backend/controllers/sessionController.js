const crypto = require('crypto');
const QRCode = require('qrcode');
const Session = require('../models/Session');

const getSessions = async (req, res) => {
  try {
    const filter = req.query.courseId ? { courseId: req.query.courseId } : {};
    const sessions = await Session.find(filter).sort({ date: 1, startTime: 1 });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const createSession = async (req, res) => {
  try {
    const { courseId, date, startTime, endTime } = req.body || {};

    if (!courseId || !date || !startTime || !endTime) {
      return res.status(400).json({ message: 'Tous les champs sont requis' });
    }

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
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const updateSessionStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    const allowedStatuses = ['Programmée', 'En cours', 'Terminée'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Statut invalide' });
    }

    const update = { status };
    if (status === 'Terminée') {
      update.qrTokenHash = null;
      update.qrExpiresAt = null;
    }

    const session = await Session.findByIdAndUpdate(req.params.id, update, {
      returnDocument: 'after',
      runValidators: true,
    });

    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    res.json(session);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

const generateQRCode = async (req, res) => {
  try {
    const { durationMinutes = 5 } = req.body || {};
    const minutes = Number(durationMinutes);

    if (!Number.isFinite(minutes) || minutes <= 0) {
      return res.status(400).json({ message: 'Durée invalide' });
    }

    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Séance non trouvée' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const qrTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const qrExpiresAt = new Date(Date.now() + minutes * 60 * 1000);

    session.status = 'En cours';
    session.qrTokenHash = qrTokenHash;
    session.qrExpiresAt = qrExpiresAt;
    await session.save();

    const qrImage = await QRCode.toDataURL(token);

    res.json({
      sessionId: session._id,
      token,
      qrImage,
      qrExpiresAt,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'ID de séance invalide' });
    }
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

module.exports = {
  getSessions,
  createSession,
  updateSessionStatus,
  generateQRCode,
};
