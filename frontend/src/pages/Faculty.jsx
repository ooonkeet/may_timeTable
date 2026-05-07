import { useState, useEffect } from 'react';
import Table from '@/layouts/Table';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';

const Faculty = () => {
  const [faculties, setFaculties] = useState([]);
  const [streams, setStreams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sectionsRecord, setSectionsRecord] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editFaculty, setEditFaculty] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    abbreviation: '',
    stream: '',
  });
  const [assignmentsData, setAssignmentsData] = useState([]);

  const fetchFaculties = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_BASE_URL}/api/v1/faculties/getFaculty`);
      setFaculties(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDependencies = async () => {
    try {
      const [streamsRes, subjectsRes, sectionsRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_BASE_URL}/api/v1/streams/getstreams`),
        axios.get(`${import.meta.env.VITE_BASE_URL}/api/v1/subjects/getSubjects`),
        axios.get(`${import.meta.env.VITE_BASE_URL}/api/v1/sections/getSection`)
      ]);
      setStreams(streamsRes.data);
      setSubjects(subjectsRes.data);
      setSectionsRecord(sectionsRes.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchFaculties();
    fetchDependencies();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (faculty) => {
    setEditFaculty(faculty);
    setFormData({
      name: faculty.name || '',
      abbreviation: faculty.abbreviation || '',
      stream: faculty.stream?._id || faculty.stream || '',
    });
    if (faculty.assignments && faculty.assignments.length > 0) {
      const groupedAssignments = [];
      faculty.assignments.forEach(a => {
          const streamId = a.stream?._id || a.stream || '';
          const subjectId = a.subject?._id || a.subject || '';
          const existing = groupedAssignments.find(g => 
              g.stream === streamId && 
              g.year === a.year && 
              g.semester === a.semester && 
              g.subject === subjectId
          );
          if (existing) {
              if (a.section && !existing.sections.includes(a.section)) {
                  existing.sections.push(a.section);
              }
          } else {
              groupedAssignments.push({
                  stream: streamId,
                  year: a.year || '',
                  semester: a.semester || '',
                  subject: subjectId,
                  sections: a.section ? [a.section] : []
              });
          }
      });
      setAssignmentsData(groupedAssignments);
    } else {
      setAssignmentsData([]);
    }
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${import.meta.env.VITE_BASE_URL}/api/v1/faculties/${id}`);
      fetchFaculties();
      toast.success('Deleted successfully!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete faculty');
    }
  };

  const addAssignment = () => {
    setAssignmentsData([...assignmentsData, { stream: '', year: '', semester: '', subject: '', sections: [] }]);
  };

  const removeAssignment = (index) => {
    setAssignmentsData(assignmentsData.filter((_, i) => i !== index));
  };

  const updateAssignment = (index, field, value) => {
    const updated = [...assignmentsData];
    updated[index][field] = value;
    // Reset dependent fields if the department stream changes
    if (field === 'stream') {
      updated[index].year = '';
      updated[index].semester = '';
      updated[index].subject = '';
      updated[index].sections = [];
    } else if (field === 'year') {
      updated[index].semester = '';
      updated[index].sections = [];
      updated[index].subject = '';
    } else if (field === 'semester') {
      updated[index].subject = '';
      updated[index].sections = [];
    }
    setAssignmentsData(updated);
  };

  const getAvailableSections = (streamId, year) => {
    let availableSections = [];
    if (!streamId || !year) return availableSections;
    const streamObj = streams.find(s => s._id === streamId);
    const streamSectionsRecord = sectionsRecord.find(r => (r.stream?._id || r.stream) === streamId);
    if (streamSectionsRecord && streamSectionsRecord.sections) {
      availableSections = streamSectionsRecord.sections.filter(sec => sec.year === Number(year));
    }
    if (availableSections.length === 0 && streamObj?.numberOfSections) {
      const numSecForYear = streamObj.numberOfSections[Number(year) - 1] || 0;
      availableSections = Array.from({ length: numSecForYear }, (_, i) => ({ name: String.fromCharCode(65 + i) }));
    }
    return availableSections;
  };

  const isSubjectFullyBooked = (stream, year, semester, subjectId, currentIndex) => {
    if (!stream || !year || !semester || !subjectId) return false;
    const sections = getAvailableSections(stream, year);
    if (sections.length === 0) return true;
    return sections.every(sec => isAssignmentTaken(stream, year, semester, sec.name, subjectId, currentIndex));
  };

  const isSemesterFullyBooked = (stream, year, semester, currentIndex) => {
    if (!stream || !year || !semester) return false;
    const availableSubjects = subjects.filter(s => {
      const streamMatch = (s.stream?._id || s.stream) === stream;
      const yearMatch = Number(s.year) === Number(year);
      const semesterMatch = Number(s.semester) === Number(semester);
      return streamMatch && yearMatch && semesterMatch;
    });
    if (availableSubjects.length === 0) return true;
    return availableSubjects.every(s => isSubjectFullyBooked(stream, year, semester, s._id, currentIndex));
  };

  const isYearFullyBooked = (stream, year, currentIndex) => {
    if (!stream || !year) return false;
    const semesters = [Number(year) * 2 - 1, Number(year) * 2];
    return semesters.every(sem => isSemesterFullyBooked(stream, year, sem, currentIndex));
  };

  const isStreamFullyBooked = (streamId, currentIndex) => {
    if (!streamId) return false;
    const selectedStreamObj = streams.find(s => s._id === streamId);
    const numberOfYears = selectedStreamObj?.program?.numberOfYears || 4;
    const years = Array.from({ length: numberOfYears }, (_, i) => i + 1);
    if (years.length === 0) return true;
    return years.every(y => isYearFullyBooked(streamId, y, currentIndex));
  };

  const isAssignmentTaken = (stream, year, semester, section, subjectId, currentIndex) => {
    if (!stream || !year || !semester || !section || !subjectId) return false;
    
    // Check other faculties for existing assignments
    for (const faculty of faculties) {
      if (editFaculty && faculty._id === editFaculty._id) continue;
      if (faculty.assignments) {
        for (const a of faculty.assignments) {
          const aStream = a.stream?._id || a.stream;
          const aSubject = a.subject?._id || a.subject;
          if (
            aStream === stream &&
            Number(a.year) === Number(year) &&
            Number(a.semester) === Number(semester) &&
            a.section === section &&
            aSubject === subjectId
          ) {
            return true;
          }
        }
      }
    }

    // Check other assignment rows currently being edited by this faculty
    for (let i = 0; i < assignmentsData.length; i++) {
      if (i === currentIndex) continue;
      const a = assignmentsData[i];
      if (
        a.stream === stream &&
        Number(a.year) === Number(year) &&
        Number(a.semester) === Number(semester) &&
        a.subject === subjectId &&
        a.sections?.includes(section)
      ) {
        return true;
      }
    }

    return false;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      // Final safety validation before submission
      const validAssignments = [];
      for (let i = 0; i < assignmentsData.length; i++) {
        const a = assignmentsData[i];
        if (a.stream && a.year && a.semester && a.subject && a.sections?.length > 0) {
            for (const sec of a.sections) {
                if (isAssignmentTaken(a.stream, a.year, a.semester, sec, a.subject, i)) {
                  toast.error(`Subject already assigned for Year ${a.year} Semester ${a.semester} Section ${sec}`);
                  return;
                }
                validAssignments.push({
                  stream: a.stream,
                  year: Number(a.year),
                  semester: Number(a.semester),
                  subject: a.subject,
                  section: sec
                });
            }
        }
      }

      if (assignmentsData.some(a => a.stream && (!a.sections || a.sections.length === 0))) {
         toast.error('Please select at least one section for each assignment.');
         return;
      }
      
      const payload = {
        ...formData,
        assignments: validAssignments
      };

      if (editFaculty) {
        await axios.put(`${import.meta.env.VITE_BASE_URL}/api/v1/faculties/${editFaculty._id}`, payload);
        toast.success('Edited successfully!');
      } else {
        await axios.post(`${import.meta.env.VITE_BASE_URL}/api/v1/faculties/createFaculty`, payload);
        toast.success('Faculty added successfully!');
      }
      fetchFaculties();
      setShowModal(false);
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || 'Failed to save faculty');
    }
  };

  return (
    <div className="flex">
      <div className="flex-1 p-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-blue-600">Faculty Directory</h1>
          <button
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 text-white font-medium shadow hover:from-blue-600 hover:to-blue-700 transition"
            onClick={() => {
              setEditFaculty(null);
              setFormData({ name: '', abbreviation: '', stream: '' });
              setAssignmentsData([]);
              setShowModal(true);
            }}
          >
            Add Faculty
          </button>
        </div>
        
        <Table
          columns={['Name', 'Abbreviation', 'Own Stream', 'Total Classes Assigned']}
          data={faculties.map(faculty => ({
            ...faculty,
            'own stream': faculty.stream?.name || 'N/A',
            'total classes assigned': faculty.assignments?.length || 0
          }))}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  {editFaculty ? 'Edit Faculty' : 'Add Faculty'}
                </h2>
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Faculty Name</label>
                      <input type="text" name="name" value={formData.name} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none transition" required />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Abbreviation (e.g. JS)</label>
                      <input type="text" name="abbreviation" value={formData.abbreviation} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none transition" required />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">Own Stream / Department</label>
                      <select name="stream" value={formData.stream} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none transition" required>
                        <option value="">-- Select Faculty's Main Department --</option>
                        {streams.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="mt-6">
                    <label className="block text-sm font-medium text-slate-700 mb-2">Class Assignments (Cross-Department Selectable)</label>
                    <div className="space-y-3 max-h-60 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50/50">
                      {assignmentsData.map((row, index) => {
                        const selectedStreamObj = streams.find(s => s._id === row.stream);
                        const numberOfYears = selectedStreamObj?.program?.numberOfYears || 4;
                        const years = Array.from({ length: numberOfYears }, (_, i) => i + 1);

                        // Filter subjects dynamically based on the department, year, and semester selected
                        const availableSubjects = subjects.filter(s => {
                          const streamMatch = (s.stream?._id || s.stream) === row.stream;
                          const yearMatch = row.year ? Number(s.year) === Number(row.year) : true;
                          const semesterMatch = row.semester ? Number(s.semester) === Number(row.semester) : true;
                          return streamMatch && yearMatch && semesterMatch;
                        });
                        
                        const availableSections = getAvailableSections(row.stream, row.year);
                        
                        let semesters = [];
                        if (row.year) {
                          semesters = [Number(row.year) * 2 - 1, Number(row.year) * 2];
                        }

                        return (
                          <div key={index} className="flex gap-2 items-center bg-white p-3 rounded-lg border border-slate-200 shadow-sm flex-wrap">
                            <select value={row.stream} onChange={e => updateAssignment(index, 'stream', e.target.value)} required className="flex-1 px-3 py-2 border border-slate-300 rounded-lg outline-none text-sm min-w-[120px]">
                              <option value="">-- Department --</option>
                              {streams.map(s => {
                                const fullyBooked = isStreamFullyBooked(s._id, index);
                                return <option key={s._id} value={s._id} disabled={fullyBooked}>{s.name} {fullyBooked ? '(Booked)' : ''}</option>
                              })}
                            </select>
                            <select value={row.year} onChange={e => updateAssignment(index, 'year', e.target.value)} required disabled={!row.stream} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg outline-none text-sm min-w-[80px] disabled:opacity-50">
                              <option value="">-- Year --</option>
                              {years.map(y => {
                                const fullyBooked = isYearFullyBooked(row.stream, y, index);
                                return <option key={y} value={y} disabled={fullyBooked}>Year {y} {fullyBooked ? '(Booked)' : ''}</option>
                              })}
                            </select>
                            <select value={row.semester} onChange={e => updateAssignment(index, 'semester', e.target.value)} required disabled={!row.year} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg outline-none text-sm min-w-[100px] disabled:opacity-50">
                              <option value="">-- Semester --</option>
                              {semesters.map(sem => {
                                const fullyBooked = isSemesterFullyBooked(row.stream, row.year, sem, index);
                                return <option key={sem} value={sem} disabled={fullyBooked}>Semester {sem} {fullyBooked ? '(Booked)' : ''}</option>
                              })}
                            </select>
                            <select value={row.subject} onChange={e => updateAssignment(index, 'subject', e.target.value)} required disabled={!row.semester} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg outline-none text-sm min-w-[120px] disabled:opacity-50">
                              <option value="">-- Subject --</option>
                              {availableSubjects.map(s => {
                                const fullyBooked = isSubjectFullyBooked(row.stream, row.year, row.semester, s._id, index);
                                return (
                                  <option key={s._id} value={s._id} disabled={fullyBooked}>
                                    {s.name} {fullyBooked ? '(Booked)' : ''}
                                  </option>
                                );
                              })}
                            </select>
                            <div className={`flex-[2] px-3 py-2 border border-slate-300 rounded-lg flex flex-wrap gap-2 items-center min-w-[150px] ${!row.subject ? 'opacity-50 bg-slate-100' : 'bg-white'}`}>
                              {availableSections.length > 0 ? availableSections.map(sec => {
                                const isTaken = isAssignmentTaken(row.stream, row.year, row.semester, sec.name, row.subject, index);
                                const isChecked = row.sections?.includes(sec.name);
                                const isDisabled = !row.subject || (isTaken && !isChecked);
                                return (
                                  <label key={sec._id || sec.name} className={`flex items-center gap-1 text-sm ${isDisabled ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer text-slate-700'}`}>
                                    <input 
                                      type="checkbox" 
                                      checked={isChecked} 
                                      disabled={isDisabled}
                                      onChange={(e) => {
                                        const newSections = e.target.checked 
                                          ? [...(row.sections || []), sec.name] 
                                          : (row.sections || []).filter(s => s !== sec.name);
                                        updateAssignment(index, 'sections', newSections);
                                      }} 
                                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    {sec.name} {isTaken && !isChecked ? '(Booked)' : ''}
                                  </label>
                                );
                              }) : <span className="text-sm text-slate-400 italic">Sections (Select Subject first)</span>}
                            </div>
                            <button type="button" onClick={() => removeAssignment(index)} className="p-2 text-slate-400 hover:text-red-600 transition">
                              <Trash2 size={18} />
                            </button>
                          </div>
                        )
                      })}
                      {assignmentsData.length === 0 && <p className="text-sm text-slate-500 italic p-2 text-center">No assignments added yet.</p>}
                    </div>
                    <button type="button" onClick={addAssignment} className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 transition">
                      <Plus size={16} /> Add Assigment
                    </button>
                  </div>

                  <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition">
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-sm hover:shadow transition">
                      Save Faculty
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Faculty;
