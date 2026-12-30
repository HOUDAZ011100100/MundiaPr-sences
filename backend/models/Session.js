const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['Programmée', 'En cours', 'Terminée'],
      default: 'Programmée',
    },
    qrTokenHash: {
      type: String,
      default: null,
    },
    qrExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }

);
// Create a unique index on courseId and date to prevent duplicate sessions for the same course on the same date
sessionSchema.index({ courseId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Session', sessionSchema);
