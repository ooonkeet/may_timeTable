import { useState, useEffect } from 'react';
import Table from '@/layouts/Table';
import axios from 'axios';
import toast from 'react-hot-toast';

const Streams = () => {
  const [streams, setStreams] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editStream, setEditStream] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    program: '',
    studentIntake: '',
  });
  const [sectionsData, setSectionsData] = useState([{ year: 1, sections: 1 }]);

  const selectedProgramObj = programs.find(p => p._id === (formData.program?._id || formData.program));
  const maxYears = selectedProgramObj ? (selectedProgramObj.numberOfYears || 4) : 4;

  // fetch all streams
  const fetchStreams = async () => {
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/api/v1/streams/getstreams`
      );
      setStreams(res.data);
    } catch (error) {
      console.log(error);
    }
  };

  // fetch all programs for the dropdown
  const fetchPrograms = async () => {
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/api/v1/programs/getProgram`
      );
      setPrograms(res.data);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    fetchStreams();
    fetchPrograms();
  }, []);

  const handleEdit = (stream) => {
    setEditStream(stream);
    setFormData({
      name: stream.name || '',
      program: stream.program?._id || stream.program || '',
      studentIntake: stream.studentIntake || '',
    });
    const progId = stream.program?._id || stream.program;
    const streamProgramObj = programs.find(p => p._id === progId);
    const streamMaxYears = streamProgramObj ? (streamProgramObj.numberOfYears || 4) : 4;
    if (stream.numberOfSections && Array.isArray(stream.numberOfSections)) {
      setSectionsData(stream.numberOfSections.slice(0, streamMaxYears).map((sec, i) => ({ year: i + 1, sections: sec })));
    } else {
      setSectionsData([{ year: 1, sections: 1 }]);
    }
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_BASE_URL}/api/v1/streams/${id}`
      );
      fetchStreams();
    } catch (error) {
      console.error('Failed to delete stream:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'program') {
      const newProgramObj = programs.find(p => p._id === value);
      const newMaxYears = newProgramObj ? (newProgramObj.numberOfYears || 4) : 4;
      
      setSectionsData(prev => {
        const filtered = prev.filter(s => parseInt(s.year, 10) <= newMaxYears);
        return filtered.length > 0 ? filtered : [{ year: 1, sections: 1 }];
      });
    }
  };

  const addSection = () => {
    if (sectionsData.length >= maxYears) return;
    const usedYears = sectionsData.map(s => parseInt(s.year, 10));
    let nextYear = 1;
    while (usedYears.includes(nextYear) && nextYear <= maxYears) {
      nextYear++;
    }
    setSectionsData([...sectionsData, { year: nextYear, sections: 1 }]);
  };

  const removeSection = (index) => {
    setSectionsData(sectionsData.filter((_, i) => i !== index));
  };

  const updateSection = (index, field, value) => {
    const updated = [...sectionsData];
    updated[index][field] = value;
    setSectionsData(updated);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (sectionsData.length === 0) {
        toast.error("Please add at least one year of sections.");
        return;
      }

      const hasInvalidSection = sectionsData.some(s => s.sections < 1 || s.sections > 6);
      if (hasInvalidSection) {
        toast.error("Number of sections must be between 1 and 6.");
        return;
      }

      const sortedData = [...sectionsData].sort((a, b) => parseInt(a.year, 10) - parseInt(b.year, 10));
      const maxYear = parseInt(sortedData[sortedData.length - 1].year, 10);
      const parsedSections = Array.from({ length: maxYear }, (_, i) => {
        const found = sortedData.find(s => parseInt(s.year, 10) === i + 1);
        return found ? parseInt(found.sections, 10) : 0;
      });

      const payload = {
        ...formData,
        studentIntake: parseInt(formData.studentIntake, 10),
        numberOfSections: parsedSections
      };

      if (editStream) {
        // update stream
        await axios.put(
          `${import.meta.env.VITE_BASE_URL}/api/v1/streams/${editStream._id}`,
          payload
        );
        toast.success('Edited successfully!');
      } else {
        // create stream
        await axios.post(
          `${import.meta.env.VITE_BASE_URL}/api/v1/streams/createStream`,
          payload
        );
        toast.success('Stream added successfully!');
      }
      fetchStreams();
      setShowModal(false);
    } catch (error) {
      console.error('Failed to save stream:', error);
      toast.error(error.response?.data?.message || 'Failed to save stream');
    }
  };

  return (
    <div className="flex">
      <div className="flex-1 p-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-blue-600">Streams</h1>
          <button
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 text-white font-medium shadow hover:from-blue-600 hover:to-blue-700 transition"
            onClick={() => {
              setEditStream(null);
              setFormData({ name: '', program: '', studentIntake: '' });
              setSectionsData([{ year: 1, sections: 1 }]);
              setShowModal(true);
            }}
          >
            {' '}
            Add Stream{' '}
          </button>
        </div>
        <Table
          columns={['Name', 'Program', 'Student Intake', 'Sections Per Year']}
          data={streams.map((stream) => ({
            ...stream,
            program: stream.program?.name || 'N/A',
            'sections per year': Array.isArray(stream.numberOfSections) ? stream.numberOfSections.join(', ') : stream.numberOfSections,
            numberOfSections: Array.isArray(stream.numberOfSections) ? stream.numberOfSections.join(', ') : stream.numberOfSections,
          }))}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  {editStream ? 'Edit Stream' : 'Add Stream'}
                </h2>
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Stream Name</label>
                    <input type="text" name="name" value={formData.name} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" required />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Program</label>
                    <select name="program" value={formData.program} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" required>
                      <option value="">-- Select Program --</option>
                      {programs.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Student Intake</label>
                    <input type="number" name="studentIntake" value={formData.studentIntake} onChange={handleChange} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition" required min="1" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Sections Per Year</label>
                    <div className="space-y-3">
                      {sectionsData.map((row, index) => (
                        <div key={index} className="flex gap-3 items-center">
                          <div className="flex-1">
                            <select
                              value={row.year}
                              onChange={(e) => updateSection(index, 'year', e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                              required
                            >
                              {Array.from({ length: maxYears }, (_, i) => i + 1).map(y => (
                                <option
                                  key={y}
                                  value={y}
                                  disabled={sectionsData.some((s, i) => i !== index && parseInt(s.year, 10) === y)}
                                >
                                  Year {y}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex-1">
                            <input
                              type="number"
                              min="1"
                              max="6"
                              value={row.sections}
                              onChange={(e) => updateSection(index, 'sections', e.target.value)}
                              placeholder="Sections"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                              required
                            />
                          </div>
                          {sectionsData.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeSection(index)}
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                              title="Remove year"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {sectionsData.length < maxYears && (
                      <button
                        type="button"
                        onClick={addSection}
                        className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 transition"
                      >
                        <span>+</span> Add Year
                      </button>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition">
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-sm hover:shadow transition">
                      Save Stream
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

export default Streams;
