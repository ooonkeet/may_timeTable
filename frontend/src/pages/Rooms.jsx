import { useState, useEffect } from 'react';
import Table from '@/layouts/Table';
import axios from 'axios';
import toast from 'react-hot-toast';

const Rooms = () => {
  const [rooms, setRooms] = useState([]);
  const [streams, setStreams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sectionsRecord, setSectionsRecord] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editRoom, setEditRoom] = useState(null);
  const [theoryAssignments, setTheoryAssignments] = useState([]);
  const [practicalAssignments, setPracticalAssignments] = useState([]);
  
  const [formData, setFormData] = useState({
    roomNumber: '',
    stream: '',
    type: '',
    years: []
  });

  const fetchRooms = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_BASE_URL}/api/v1/rooms/getRooms`);
      setRooms(res.data);
    } catch (error) {
      console.log(error);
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
      console.log(error);
    }
  };

  useEffect(() => {
    fetchRooms();
    fetchDependencies();
  }, []);

  const handleEdit = (roomRecord) => {
    const originalRoom = rooms.find((r) => r._id === roomRecord._id) || roomRecord;
    setEditRoom(originalRoom);
    setFormData({
      roomNumber: originalRoom.roomNumber || '',
      stream: originalRoom.stream?._id || originalRoom.stream || '',
      type: originalRoom.type || '',
      years: originalRoom.years || []
    });
    
    const groupedTh = [];
    (originalRoom.theoryAssignments || []).forEach(a => {
        const streamId = a.stream?._id || a.stream;
        const existing = groupedTh.find(g => g.stream === streamId && Number(g.year) === Number(a.year));
        if (existing) {
            if (a.section && !existing.sections.includes(a.section)) {
                existing.sections.push(a.section);
            }
        } else {
            groupedTh.push({ stream: streamId, year: a.year, sections: a.section ? [a.section] : [] });
        }
    });
    setTheoryAssignments(groupedTh);
    
    const groupedPr = [];
    (originalRoom.practicalAssignments || []).forEach(a => {
       const subjectObj = subjects.find(s => s._id === (a.subject?._id || a.subject));
       const streamId = subjectObj ? (subjectObj.stream?._id || subjectObj.stream) : a.stream;
       const year = subjectObj ? subjectObj.year : a.year;
       const subjectId = a.subject?._id || a.subject;
       
       const existing = groupedPr.find(g => g.subject === subjectId);
       if (existing) {
           if (a.section && !existing.sections.includes(a.section)) {
               existing.sections.push(a.section);
           }
       } else {
           groupedPr.push({ subject: subjectId, stream: streamId, year: year, sections: a.section ? [a.section] : [] });
       }
    });
    setPracticalAssignments(groupedPr);

    setShowModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${import.meta.env.VITE_BASE_URL}/api/v1/rooms/${id}`);
      fetchRooms();
      toast.success('Room deleted successfully!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete room');
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Row handlers for Theory Assignments
  const addTheoryAssignment = () => setTheoryAssignments([...theoryAssignments, { stream: '', year: '', sections: [] }]);
  const removeTheoryAssignment = (index) => setTheoryAssignments(theoryAssignments.filter((_, i) => i !== index));
  const updateTheoryAssignment = (index, field, value) => {
    const updated = [...theoryAssignments];
    updated[index][field] = value;
    if (field === 'stream') { updated[index].year = ''; updated[index].sections = []; }
    if (field === 'year') { updated[index].sections = []; }
    setTheoryAssignments(updated);
  };

  // Row handlers for Practical Assignments
  const addPracticalAssignment = () => setPracticalAssignments([...practicalAssignments, { subject: '', stream: '', year: '', sections: [] }]);
  const removePracticalAssignment = (index) => setPracticalAssignments(practicalAssignments.filter((_, i) => i !== index));
  const updatePracticalAssignment = (index, field, value) => {
    const updated = [...practicalAssignments];
    updated[index][field] = value;
    if (field === 'subject') {
      const subjectObj = subjects.find(s => s._id === value);
      if (subjectObj) {
        updated[index].stream = subjectObj.stream?._id || subjectObj.stream;
        updated[index].year = subjectObj.year;
      } else {
        updated[index].stream = '';
        updated[index].year = '';
      }
      updated[index].sections = []; // reset section
    }
    setPracticalAssignments(updated);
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

  // Conflict validations to disable already booked assignments
  const isTheoryAssigned = (streamId, year, section, currentIndex) => {
    if (!streamId || !year || !section) return false;
    
    // Check globally across other rooms
    for (const room of rooms) {
      if (editRoom && room._id === editRoom._id) continue;
      if (room.theoryAssignments) {
        for (const a of room.theoryAssignments) {
          const aStream = a.stream?._id || a.stream;
          if (aStream === streamId && Number(a.year) === Number(year) && a.section === section) {
            return true;
          }
        }
      }
    }
    
    // Check currently added rows
    for (let i = 0; i < theoryAssignments.length; i++) {
      if (i === currentIndex) continue;
      const a = theoryAssignments[i];
      if (a.stream === streamId && Number(a.year) === Number(year) && a.sections?.includes(section)) {
        return true;
      }
    }
    return false;
  };

  const isTheoryYearFullyBooked = (streamId, year, currentIndex) => {
    if (!streamId || !year) return false;
    const sections = getAvailableSections(streamId, year);
    if (sections.length === 0) return true;
    return sections.every(sec => isTheoryAssigned(streamId, year, sec.name, currentIndex));
  };

  const isTheoryStreamFullyBooked = (streamId, currentIndex) => {
    if (!streamId) return false;
    const streamObj = streams.find(s => s._id === streamId);
    const numYears = streamObj?.program?.numberOfYears || 4;
    const years = Array.from({ length: numYears }, (_, i) => i + 1);
    if (years.length === 0) return true;
    return years.every(y => isTheoryYearFullyBooked(streamId, y, currentIndex));
  };

  const isPracticalAssigned = (subjectId, section, currentIndex) => {
    if (!subjectId || !section) return false;
    for (const room of rooms) {
      if (editRoom && room._id === editRoom._id) continue;
      if (room.practicalAssignments) {
        for (const a of room.practicalAssignments) {
          const aSubject = a.subject?._id || a.subject;
          if (aSubject === subjectId && a.section === section) return true;
        }
      }
    }
    for (let i = 0; i < practicalAssignments.length; i++) {
      if (i === currentIndex) continue;
      const a = practicalAssignments[i];
      if (a.subject === subjectId && a.sections?.includes(section)) return true;
    }
    return false;
  };

  const isPracticalSubjectFullyBooked = (subjectId, currentIndex) => {
    if (!subjectId) return false;
    const subjectObj = subjects.find(s => s._id === subjectId);
    if (!subjectObj) return true;
    const streamId = subjectObj.stream?._id || subjectObj.stream;
    const year = subjectObj.year;
    const sections = getAvailableSections(streamId, year);
    if (sections.length === 0) return true;
    return sections.every(sec => isPracticalAssigned(subjectId, sec.name, currentIndex));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (!formData.roomNumber || !formData.stream || !formData.type) {
        toast.error('Please fill all required fields.');
        return;
      }

      if (formData.type === 'theory' || formData.type === 'both') {
        for (const a of theoryAssignments) {
          if (!a.stream || !a.year || !a.sections || a.sections.length === 0) {
            toast.error("Please fill all fields and select at least one section in your theory assignments."); return;
          }
        }
      }
      if (formData.type === 'practical' || formData.type === 'both') {
        for (const a of practicalAssignments) {
          if (!a.subject || !a.sections || a.sections.length === 0) {
            toast.error("Please fill all fields and select at least one section in your practical assignments."); return;
          }
        }
      }

      // Check for globally unique room numbers to prevent double booking 
      const isDuplicate = rooms.some(
        r => r.roomNumber.toLowerCase() === formData.roomNumber.toLowerCase() &&
             r._id !== editRoom?._id
      );
      if (isDuplicate) {
         toast.error('A room with this number already exists!');
         return;
      }

      const allYears = new Set();
      const finalTheoryAssignments = [];
      if (formData.type === 'theory' || formData.type === 'both') {
        theoryAssignments.forEach(a => {
          a.sections.forEach(sec => {
            finalTheoryAssignments.push({ stream: a.stream, year: Number(a.year), section: sec });
          });
          if (a.year) allYears.add(Number(a.year)); 
        });
      }
      
      const finalPracticalAssignments = [];
      if (formData.type === 'practical' || formData.type === 'both') {
        practicalAssignments.forEach(a => { 
          a.sections.forEach(sec => {
            finalPracticalAssignments.push({ subject: a.subject, stream: a.stream, year: Number(a.year), section: sec });
          });
          if (a.year) allYears.add(Number(a.year)); 
        });
      }

      const payload = {
        ...formData,
        years: Array.from(allYears),
        theoryAssignments: finalTheoryAssignments,
        practicalAssignments: finalPracticalAssignments
      };

      if (editRoom) {
        await axios.put(`${import.meta.env.VITE_BASE_URL}/api/v1/rooms/${editRoom._id}`, payload);
        toast.success('Edited successfully!');
      } else {
        await axios.post(`${import.meta.env.VITE_BASE_URL}/api/v1/rooms/createRoom`, payload);
        toast.success('Room added successfully!');
      }
      fetchRooms();
      setShowModal(false);
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || 'Failed to save room');
    }
  };

  return (
    <div className="flex w-full">
      <div className="flex-1 p-6 min-w-0">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-blue-600">Rooms</h1>
          <button
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 text-white font-medium shadow hover:from-blue-600 hover:to-blue-700 transition"
            onClick={() => {
              setEditRoom(null);
              setFormData({ roomNumber: '', stream: '', type: '', years: [] });
              setTheoryAssignments([]);
              setPracticalAssignments([]);
              setShowModal(true);
            }}
          >
            Add Room
          </button>
        </div>
        <div className="w-full overflow-x-auto rounded-lg shadow-sm border border-slate-200">
          <Table
            columns={['Room Number', 'Owner Department', 'Type', 'Assignments']}
            data={rooms.map(room => {
              const th = room.theoryAssignments?.length || 0;
              const pr = room.practicalAssignments?.length || 0;
              let assignStr = [];
              if (th > 0) assignStr.push(`${th} Theory`);
              if (pr > 0) assignStr.push(`${pr} Practical`);
              return {
                _id: room._id,
                'room number': room.roomNumber,
                'owner department': room.stream?.name || 'N/A',
                type: room.type ? room.type.charAt(0).toUpperCase() + room.type.slice(1) : 'N/A',
                assignments: assignStr.length > 0 ? assignStr.join(', ') : 'None'
              };
            })}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  {editRoom ? 'Edit Room' : 'Add Room'}
                </h2>
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Room Number</label>
                      <input type="text" name="roomNumber" value={formData.roomNumber} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" placeholder="e.g. 101A" required />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Department (Owner)</label>
                      <select name="stream" value={formData.stream} onChange={(e) => handleChange(e)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" required>
                        <option value="">-- Select Department --</option>
                        {streams.map(stream => (
                          <option key={stream._id} value={stream._id}>{stream.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Room Type</label>
                      <select name="type" value={formData.type} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" required>
                        <option value="">-- Select Type --</option>
                        <option value="theory">Theory</option>
                        <option value="practical">Practical</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                  </div>

                  {/* Dynamic Theory Assignments */}
                  {(formData.type === 'theory' || formData.type === 'both') && (
                    <div className="mt-6 border border-blue-100 rounded-lg bg-blue-50/30 p-4">
                      <label className="block text-sm font-semibold text-blue-800 mb-3">Theory Class Assignments</label>
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                        {theoryAssignments.map((row, index) => {
                          const streamObj = streams.find(s => s._id === row.stream);
                          const numYears = streamObj?.program?.numberOfYears || 4;
                          const years = Array.from({ length: numYears }, (_, i) => i + 1);
                          
                          const availableSections = getAvailableSections(row.stream, row.year);
                          return (
                            <div key={index} className="flex gap-2 items-center bg-white p-2 rounded border border-slate-200 shadow-sm flex-wrap">
                              <select value={row.stream} onChange={e => updateTheoryAssignment(index, 'stream', e.target.value)} className="flex-1 px-2 py-1.5 border border-slate-300 rounded outline-none text-sm min-w-[120px]" required>
                                <option value="">-- Department --</option>
                                {streams.map(s => {
                                  const fullyBooked = isTheoryStreamFullyBooked(s._id, index);
                                  return <option key={s._id} value={s._id} disabled={fullyBooked}>{s.name} {fullyBooked ? '(Booked)' : ''}</option>
                                })}
                              </select>
                              <select value={row.year} onChange={e => updateTheoryAssignment(index, 'year', e.target.value)} disabled={!row.stream} className="flex-1 px-2 py-1.5 border border-slate-300 rounded outline-none text-sm min-w-[80px]" required>
                                <option value="">-- Year --</option>
                                {years.map(y => {
                                  const fullyBooked = isTheoryYearFullyBooked(row.stream, y, index);
                                  return <option key={y} value={y} disabled={fullyBooked}>Year {y} {fullyBooked ? '(Booked)' : ''}</option>
                                })}
                              </select>
                              <div className={`flex-[2] px-2 py-1.5 border border-slate-300 rounded flex flex-wrap gap-2 items-center min-w-[150px] ${!row.year ? 'opacity-50 bg-slate-50' : 'bg-white'}`}>
                                {availableSections.length > 0 ? availableSections.map(sec => {
                                  const isTaken = isTheoryAssigned(row.stream, row.year, sec.name, index);
                                  const isChecked = row.sections?.includes(sec.name);
                                  const isDisabled = !row.year || (isTaken && !isChecked);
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
                                          updateTheoryAssignment(index, 'sections', newSections);
                                        }} 
                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                      />
                                      {sec.name} {isTaken && !isChecked ? '(Booked)' : ''}
                                    </label>
                                  );
                                }) : <span className="text-sm text-slate-400 italic">Sections (Select Year first)</span>}
                              </div>
                              <button type="button" onClick={() => removeTheoryAssignment(index)} className="p-1 text-slate-400 hover:text-red-600 transition">✕</button>
                            </div>
                          );
                        })}
                        {theoryAssignments.length === 0 && <p className="text-xs text-slate-500 italic">No theory assignments added.</p>}
                      </div>
                      <button type="button" onClick={addTheoryAssignment} className="mt-3 text-xs font-medium text-blue-600 hover:text-blue-800 transition">+ Add Theory Assignment</button>
                    </div>
                  )}

                  {/* Dynamic Practical Assignments */}
                  {(formData.type === 'practical' || formData.type === 'both') && (
                    <div className="mt-6 border border-emerald-100 rounded-lg bg-emerald-50/30 p-4">
                      <label className="block text-sm font-semibold text-emerald-800 mb-3">Practical Class Assignments</label>
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                        {practicalAssignments.map((row, index) => {
                          const practicalSubjects = subjects.filter(s => s.type === 'practical' || s.type === 'both');
                          let streamName = 'N/A', yearStr = 'N/A', availableSections = [];
                          
                          if (row.subject) {
                            const streamObj = streams.find(s => s._id === row.stream);
                            streamName = streamObj ? streamObj.name : 'Unknown';
                            yearStr = row.year ? `Year ${row.year}` : 'Unknown';
                            if (row.stream && row.year) {
                              availableSections = getAvailableSections(row.stream, row.year);
                            }
                          }
                          return (
                            <div key={index} className="flex gap-2 items-center bg-white p-2 rounded border border-slate-200 shadow-sm flex-wrap">
                              <select value={row.subject} onChange={e => updatePracticalAssignment(index, 'subject', e.target.value)} className="flex-[2] px-2 py-1.5 border border-slate-300 rounded outline-none text-sm min-w-[140px]" required>
                                <option value="">-- Practical Subject --</option>
                                {practicalSubjects.map(s => {
                                  const fullyBooked = isPracticalSubjectFullyBooked(s._id, index);
                                  return <option key={s._id} value={s._id} disabled={fullyBooked}>{s.name} ({s.code}) {fullyBooked ? '(Booked)' : ''}</option>
                                })}
                              </select>
                              <div className="flex-1 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-sm text-slate-500 min-w-[100px] truncate" title={streamName}>{streamName}</div>
                              <div className="w-20 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-sm text-slate-500 text-center">{yearStr}</div>
                              <div className={`flex-[2] px-2 py-1.5 border border-slate-300 rounded flex flex-wrap gap-2 items-center min-w-[150px] ${!row.subject ? 'opacity-50 bg-slate-50' : 'bg-white'}`}>
                                {availableSections.length > 0 ? availableSections.map(sec => {
                                  const isTaken = isPracticalAssigned(row.subject, sec.name, index);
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
                                          updatePracticalAssignment(index, 'sections', newSections);
                                        }} 
                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                      />
                                      {sec.name} {isTaken && !isChecked ? '(Booked)' : ''}
                                    </label>
                                  );
                                }) : <span className="text-sm text-slate-400 italic">Sections (Select Subject first)</span>}
                              </div>
                              <button type="button" onClick={() => removePracticalAssignment(index)} className="p-1 text-slate-400 hover:text-red-600 transition">✕</button>
                            </div>
                          );
                        })}
                        {practicalAssignments.length === 0 && <p className="text-xs text-slate-500 italic">No practical assignments added.</p>}
                      </div>
                      <button type="button" onClick={addPracticalAssignment} className="mt-3 text-xs font-medium text-emerald-600 hover:text-emerald-800 transition">+ Add Practical Assignment</button>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition">Cancel</button>
                    <button type="submit" className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-sm hover:shadow transition">Save Room</button>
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

export default Rooms;