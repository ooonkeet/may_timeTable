// Import your actual Mongoose models here
// Adjust the file paths based on exactly how your models are named in the backend/models directory
import University from "../../models/admin/university.model.js";
import Stream from "../../models/admin/stream.model.js";
import Subject from "../../models/admin/subjects.model.js"; 
import ClassSettings from "../../models/admin/classSettings.model.js"; 
import Section from "../../models/admin/section.model.js"; 
import Program from "../../models/admin/program.model.js";
import Faculty from "../../models/admin/faculty.model.js";
import Room from "../../models/admin/Room.js";

export const getModifierInitialData = async (req, res) => {
  try {
    const { college, program, stream, year } = req.query;

    // 1. If college, stream and year are provided, fetch the specific configuration
    if (college && stream && year) {
      const subjectsData = await Subject.find({ stream: stream, year: Number(year) });
      const sectionRecord = await Section.findOne({ stream: stream });
      const sectionsData = sectionRecord ? sectionRecord.sections.filter(sec => sec.year === Number(year)) : [];
      const streamData = await Stream.findById(stream).populate('program');
      const facultyData = await Faculty.find({
        $or: [{ stream: stream }, { "assignments.stream": stream }]
      }).populate('assignments.subject', 'name type');

      // Fetch rooms for the selected stream and year
      const roomsData = await Room.find({ stream: stream, years: Number(year) });
      const availableTheoryRooms = roomsData.filter(r => r.type === 'theory' || r.type === 'both').map(r => r.roomNumber);
      const availableLabRooms = roomsData.filter(r => r.type === 'practical' || r.type === 'both').map(r => r.roomNumber);

      // Map your DB fields to the format the frontend expects
      // Group subjects by name since the DB splits them into 'theory' and 'lab' records
      const groupedSubjects = {};
      subjectsData.forEach(sub => {
        if (!groupedSubjects[sub.name]) {
          groupedSubjects[sub.name] = {
            name: sub.name,
            code: sub.code?.toString() || "",
            credit: 0,
            lab: 0
          };
        }
        if (sub.type === 'theory') {
          groupedSubjects[sub.name].credit += sub.totalClassesPerWeek || sub.credits || 0;
        } else if (sub.type === 'lab') {
          groupedSubjects[sub.name].lab += sub.totalClassesPerWeek || sub.credits || 0;
        }
      });
      const mappedSubjects = Object.values(groupedSubjects);

      const mappedFaculty = facultyData.map(f => {
        const assignmentsForStreamAndYear = f.assignments.filter(a => 
            a.subject &&
            String(a.stream) === String(stream) && 
            Number(a.year) === Number(year)
        );
        
        const assignmentsBySubject = new Map();
        assignmentsForStreamAndYear.forEach(a => {
            const subjectName = a.subject.name;
            if (!assignmentsBySubject.has(subjectName)) {
                assignmentsBySubject.set(subjectName, {
                    subjectName: subjectName,
                    teachesTheory: false,
                    teachesLab: false,
                    sections: new Set(),
                });
            }
            const group = assignmentsBySubject.get(subjectName);
            group.sections.add(a.section);
            if (a.subject.type === 'theory' || a.subject.type === 'both') {
                group.teachesTheory = true;
            }
            if (a.subject.type === 'practical' || a.subject.type === 'both') {
                group.teachesLab = true;
            }
        });

        const finalAssignments = Array.from(assignmentsBySubject.values()).map(g => ({
            ...g,
            sections: Array.from(g.sections)
        }));

        return { name: f.name, abbr: f.abbreviation, assignments: finalAssignments };
      }).filter(f => f.assignments.length > 0);

      const sections = sectionsData.map(sec => sec.name);
      const theorySubjects = mappedSubjects.filter(s => s.credit > 0);
      const labSubjects = mappedSubjects.filter(s => s.lab > 0);

      const theoryRoomAssignments = [];
      if (availableTheoryRooms.length > 0) {
          sections.forEach((sectionName, i) => {
              const roomToAssign = availableTheoryRooms[i % availableTheoryRooms.length];
              theorySubjects.forEach(subject => {
                  theoryRoomAssignments.push({ subjectName: subject.name, sectionName, roomName: roomToAssign });
              });
          });
      }

      const payload = {
        sectionsCount: sectionsData.length > 0 ? sectionsData.length : 1, 
        sections: sectionsData.map(sec => sec.name),
        periodsPerDay: 8, 
        breakPeriod: 4,   
        numberOfYears: streamData?.program?.numberOfYears || 4,
        subjects: mappedSubjects,
        faculty: mappedFaculty,
        theoryRooms: availableTheoryRooms,
        labRooms: availableLabRooms,
        theoryRoomAssignments: theoryRoomAssignments,
        labRoomAssignments: labSubjects.flatMap((subject, i) => 
          sections.map(sectionName => ({
            subjectName: subject.name,
            sectionName,
            roomName: availableLabRooms[i % availableLabRooms.length]
          }))
        ).filter(() => availableLabRooms.length > 0)
      };

      return res.status(200).json(payload);
    }

    // 2. Otherwise, provide the initial filter options for the dropdowns
    // Query your University/College and Stream collections from MongoDB
    const collegesFromDB = await University.find({});
    const programsFromDB = await Program.find({});
    const streamsFromDB = await Stream.find({}).populate('program');

    const filterOptions = {
      // Map MongoDB _id to the id field, and grab the name (or universityName/streamName if that's what your schema uses)
      availableColleges: collegesFromDB.map(c => ({ id: c._id, name: c.name || c.universityName || c.title })),
      availablePrograms: programsFromDB.map(p => ({ id: p._id, name: p.name || p.title, numberOfYears: p.numberOfYears || 4, universityId: p.university?._id?.toString() || p.university?.toString() })),
      availableStreams: streamsFromDB.map(s => ({ id: s._id, name: s.name || s.streamName || s.title, numberOfYears: s.program?.numberOfYears || 4, programId: s.program?._id?.toString() || s.program?.toString() }))
    };

    return res.status(200).json(filterOptions);
  } catch (error) {
    console.error("Error fetching modifier initial data:", error);
    return res.status(500).json({ error: "Failed to fetch data from database" });
  }
};