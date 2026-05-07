import mongoose from 'mongoose';

const facultySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    abbreviation: { type: String, required: true },
    stream: { type: mongoose.Schema.Types.ObjectId, ref: 'Stream', required: true }, // Faculty's own department
    assignments: [
      {
        stream: { type: mongoose.Schema.Types.ObjectId, ref: 'Stream', required: true },
        year: { type: Number, required: true },
        semester: { type: Number, required: true },
        subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
        section: { type: String, required: true },
      }
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const Faculty = mongoose.model('Faculty', facultySchema);
export default Faculty;
