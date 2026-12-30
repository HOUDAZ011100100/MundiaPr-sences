const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
    },
    status: {
      type: String,
      enum: ['present'],
      default: 'present',
    },
    checkInTime: {
      type: Date,
      default: Date.now,
    },
    method: {
      type: String,
      enum: ['QR', 'manual'],
      default: 'QR',
    },
  },
  { timestamps: true }
);
// Create a unique index on studentId and sessionId to prevent duplicate attendance records
attendanceSchema.index({ studentId: 1, sessionId: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
