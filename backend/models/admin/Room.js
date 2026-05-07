import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema({
  roomNumber: {
    type: String,
    required: [true, 'Room number is required'],
    unique: true,
    trim: true,
  },
  stream: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Stream',
    required: [true, 'Department/Stream is required']
  },
  years: [{
    type: Number,
    required: true
  }],
  type: {
    type: String,
    enum: ['theory', 'practical', 'both'],
    required: [true, 'Room type is required']
  },
  theoryAssignments: [{
    stream: { type: mongoose.Schema.Types.ObjectId, ref: 'Stream' },
    year: { type: Number },
    section: { type: String }
  }],
  practicalAssignments: [{
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    stream: { type: mongoose.Schema.Types.ObjectId, ref: 'Stream' },
    year: { type: Number },
    section: { type: String }
  }]
}, { timestamps: true });

const Room = mongoose.model('Room', roomSchema);
export default Room;