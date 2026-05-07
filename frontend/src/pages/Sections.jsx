import { useState, useEffect } from 'react';
import Table from '@/layouts/Table';
import axios from 'axios';
import toast from 'react-hot-toast';

const Sections = () => {
  const [sectionsRecord, setSectionsRecord] = useState([]);
  const [streams, setStreams] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editSection, setEditSection] = useState(null);
  const [formData, setFormData] = useState({
    stream: '',
    semester: '',
  });
  const [sectionsData, setSectionsData] = useState([]);

  // fetch all sections
  const fetchSections = async () => {
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/api/v1/sections/getSection`
      );
      setSectionsRecord(res.data);
    } catch (error) {
      console.log(error);
    }
  };

  // fetch all streams for the dropdown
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

  // fetch all programs to lookup the numberOfYears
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
    fetchSections();
    fetchStreams();
    fetchPrograms();
  }, []);

  const handleEdit = (record) => {
    setEditSection(record);
    setFormData({
      stream: record.stream?._id || record.stream || '',
      semester: record.semester || '',
    });
    setSectionsData(record.sections || []);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_BASE_URL}/api/v1/sections/${id}`
      );
      fetchSections();
      toast.success('Deleted successfully!');
    } catch (error) {
      console.error('Failed to delete section:', error);
      toast.error('Failed to delete section');
    }
  };

  const handleStreamChange = (e) => {
    const streamId = e.target.value;
    const selectedStream = streams.find(s => s._id === streamId);
    
    if (selectedStream) {
      const programId = selectedStream.program?._id || selectedStream.program;
      const programObj = programs.find(p => p._id === programId);
      const numberOfYears = programObj ? (programObj.numberOfYears || 4) : 4;
      const totalSemesters = numberOfYears * 2;
      
      setFormData({
        stream: streamId,
        semester: totalSemesters
      });

      // generate sections based on stream.numberOfSections per year
      const newSectionsData = [];
      const sectionsPerYear = selectedStream.numberOfSections || [];
      
      for (let i = 0; i < numberOfYears; i++) {
        const year = i + 1;
        const numSec = sectionsPerYear[i] || 0;
        for (let j = 0; j < numSec; j++) {
           newSectionsData.push({
             year: year,
             name: `Year ${year} - Sec ${String.fromCharCode(65 + j)}`,
             totalStudents: ''
           });
        }
      }
      setSectionsData(newSectionsData);
    } else {
      setFormData({ stream: '', semester: '' });
      setSectionsData([]);
    }
  };

  const updateSectionData = (index, field, value) => {
    const updated = [...sectionsData];
    updated[index][field] = value;
    setSectionsData(updated);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        sections: sectionsData.map(s => ({
          ...s,
          totalStudents: parseInt(s.totalStudents, 10) || 0
        }))
      };

      if (editSection) {
        // update section
        await axios.put(
          `${import.meta.env.VITE_BASE_URL}/api/v1/sections/${editSection._id}`,
          payload
        );
        toast.success('Edited successfully!');
      } else {
        // create section
        await axios.post(
          `${import.meta.env.VITE_BASE_URL}/api/v1/sections/createSection`,
          payload
        );
        toast.success('Sections added successfully!');
      }
      fetchSections();
      setShowModal(false);
    } catch (error) {
      console.error('Failed to save section:', error);
      toast.error(error.response?.data?.message || 'Failed to save section');
    }
  };

  return (
    <div className="flex">
      <div className="flex-1 p-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-blue-600">Sections</h1>
          <button
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 text-white font-medium shadow hover:from-blue-600 hover:to-blue-700 transition"
            onClick={() => {
              setEditSection(null);
              setFormData({ stream: '', semester: '' });
              setSectionsData([]);
              setShowModal(true);
            }}
          >
            Add Sections
          </button>
        </div>
        <Table
          columns={['Stream', 'Total Semesters', 'Total Sections', 'Total Students']}
          data={sectionsRecord.map(record => ({
            ...record,
            stream: record.stream?.name || 'N/A',
            'total semesters': record.semester,
            'total sections': record.sections?.length || 0,
            totalStudents: record.sections?.reduce((acc, s) => acc + (s.totalStudents || 0), 0) || 0,
          }))}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  {editSection ? 'Edit Sections' : 'Add Sections'}
                </h2>
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Stream</label>
                      <select 
                        name="stream" 
                        value={formData.stream} 
                        onChange={handleStreamChange} 
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition disabled:opacity-50" 
                        required
                        disabled={!!editSection}
                      >
                        <option value="">-- Select Stream --</option>
                        {streams.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Total Semesters</label>
                      <input 
                        type="number" 
                        name="semester" 
                        value={formData.semester} 
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-500 outline-none" 
                        readOnly 
                      />
                    </div>
                  </div>

                  {sectionsData.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Sections Details</label>
                      <div className="space-y-3 max-h-80 overflow-y-auto p-2 border border-slate-200 rounded-lg">
                        {sectionsData.map((sec, index) => (
                          <div key={index} className="flex gap-3 items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <div className="w-20">
                              <span className="text-sm font-medium text-slate-600">Year {sec.year}</span>
                            </div>
                            <div className="flex-1">
                              <input
                                type="text"
                                value={sec.name}
                                onChange={(e) => updateSectionData(index, 'name', e.target.value)}
                                placeholder="Section Name"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                                required
                              />
                            </div>
                            <div className="flex-1">
                              <input
                                type="number"
                                min="1"
                                value={sec.totalStudents}
                                onChange={(e) => updateSectionData(index, 'totalStudents', e.target.value)}
                                placeholder="Total Students"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                                required
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition">
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-sm hover:shadow transition">
                      Save Sections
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

export default Sections;