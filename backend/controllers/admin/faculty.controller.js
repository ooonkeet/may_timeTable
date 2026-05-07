import Faculty from "../../models/admin/faculty.model.js";
import Activity from "../../models/admin/activity.model.js";

export const createFaculty = async (req, res) => {
  try {
    const faculty = new Faculty(req.body);
    await faculty.save();

    // Log activity
    await Activity.create({
      action: "Created",
      entity: "Faculty",
      details: `Faculty '${faculty.name}' (${faculty.abbreviation}) was created.`,
    });

    res.status(201).json(faculty);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getFaculties = async (req, res) => {
  try {
    const faculties = await Faculty.find()
      .populate('stream')
      .populate('assignments.stream')
      .populate('assignments.subject');
    res.json(faculties);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFacultyById = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id)
      .populate('stream')
      .populate('assignments.stream')
      .populate('assignments.subject');
    if (!faculty) return res.status(404).json({ message: "Not found" });
    res.json(faculty);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateFaculty = async (req, res) => {
  try {
    const updatedFaculty = await Faculty.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updatedFaculty) return res.status(404).json({ message: "Not found" });
    res.json(updatedFaculty);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const deleteFaculty = async (req, res) => {
  try {
    await Faculty.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
