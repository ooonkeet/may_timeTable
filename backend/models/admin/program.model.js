import mongoose from 'mongoose';

const programSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'University',
      required: true,
    },
    numberOfYears: { 
      type: Number, 
      required: true,
      min: [4, 'Number of years must be at least 4'],
      max: [6, 'Number of years cannot exceed 6']
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

const Program = mongoose.model('Program', programSchema);
export default Program;
