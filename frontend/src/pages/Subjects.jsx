import { useState, useEffect } from 'react';
import Table from '@/layouts/Table';
import axios from 'axios';
import toast from 'react-hot-toast';

const Subjects = () => {
  const [subjects, setSubjects] = useState([]);
  const [streams, setStreams] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editSubject, setEditSubject] = useState(null);
  const [formData, setFormData] = useState({
    stream: '',
    type: '',
    year: '',
    semester: '',
    code: '',
    name: '',
    theoryCredits: 0,
    practicalCredits: 0,
    theoryClassesPerWeek: 0,
    practicalClassesPerWeek: 0,
  });

  // fetch all subjects
  const fetchSubjects = async () => {
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/api/v1/subjects/getSubjects`
      );
      console.log(res.data);
      setSubjects(res.data);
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

  useEffect(() => {
    fetchSubjects();
    fetchStreams();
  }, []);

  useEffect(() => {
    if (editSubject) {
      setFormData({
        stream: editSubject.stream?._id || editSubject.stream || '',
        type: editSubject.type || '',
        year: editSubject.year !== undefined ? editSubject.year : '',
        semester: editSubject.semester !== undefined ? editSubject.semester : '',
        code: editSubject.code || '',
        name: editSubject.name || '',
        theoryCredits: editSubject.theoryCredits || 0,
        practicalCredits: editSubject.practicalCredits || 0,
        theoryClassesPerWeek: editSubject.theoryClassesPerWeek || 0,
        practicalClassesPerWeek: editSubject.practicalClassesPerWeek || 0,
      });
    } else {
      setFormData({ stream: '', type: '', year: '', semester: '', code: '', name: '', theoryCredits: 0, practicalCredits: 0, theoryClassesPerWeek: 0, practicalClassesPerWeek: 0 });
    }
  }, [editSubject, showModal]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'stream') {
        updated.year = '';
        updated.semester = '';
      } else if (name === 'year') {
        updated.semester = '';
      }
      return updated;
    });
  };

  const handleEdit = (tableRowSubject) => {
    // Find original subject from state to prevent mapping data loss (e.g. stream name instead of ID)
    const originalSubject = subjects.find((s) => s._id === tableRowSubject._id) || tableRowSubject;
    setEditSubject(originalSubject);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_BASE_URL}/api/v1/subjects/subject/${id}`
      );
      await fetchSubjects();
      toast.success('Subject deleted successfully!');
    } catch (error) {
      console.error('Failed to delete subject:', error);
      toast.error('Failed to delete subject.');
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      // Validate required fields
      if (
        !formData.stream ||
        !formData.type ||
        !formData.year ||
        !formData.semester ||
        !formData.code ||
        !formData.name
      ) {
        toast.error('Please fill in all required fields');
        return;
      }

      if (!/^[a-zA-Z0-9]{5}$/.test(formData.code)) {
        toast.error('Subject code must be exactly 5 alphanumeric characters.');
        return;
      }

      // Check for duplicate subject code locally
      const isDuplicate = subjects.some(
        (subject) => subject.code === formData.code && subject._id !== editSubject?._id
      );
      if (isDuplicate) {
        toast.error('A subject with this code already exists!');
        return;
      }

      if (formData.type === 'theory' || formData.type === 'both') {
        if (formData.theoryCredits < 0 || formData.theoryCredits > 5) {
          toast.error('Theory credits must be between 0 and 5.');
          return;
        }
      }

      if (formData.type === 'practical' || formData.type === 'both') {
        if (formData.practicalCredits < 0 || formData.practicalCredits > 5) {
          toast.error('Practical credits must be between 0 and 5.');
          return;
        }
      }

      const submitData = {
        stream: formData.stream,
        type: formData.type.toLowerCase(),
        year: Number(formData.year),
        semester: Number(formData.semester),
        code: formData.code.toString().trim(),
        name: formData.name.trim(),
        theoryCredits: (formData.type === 'theory' || formData.type === 'both') ? parseInt(formData.theoryCredits || 0) : 0,
        practicalCredits: (formData.type === 'practical' || formData.type === 'both') ? parseInt(formData.practicalCredits || 0) : 0,
        theoryClassesPerWeek: (formData.type === 'theory' || formData.type === 'both') ? parseInt(formData.theoryClassesPerWeek || 0) : 0,
        practicalClassesPerWeek: (formData.type === 'practical' || formData.type === 'both') ? parseInt(formData.practicalClassesPerWeek || 0) : 0,
      };

      if (editSubject) {
        // update subject
        await axios.put(
          `${import.meta.env.VITE_BASE_URL}/api/v1/subjects/subject/${
            editSubject._id
          }`,
          submitData
        );
        toast.success('Edited successfully!');
      } else {
        // create subject
        await axios.post(
          `${import.meta.env.VITE_BASE_URL}/api/v1/subjects/createSubject`,
          submitData
        );
      }
      await fetchSubjects();
      setShowModal(false);
    } catch (error) {
      console.error('Failed to save subject:', error);
      toast.error(error.response?.data?.message || 'Failed to save subject');
    }
  };

  return (
    <div className="flex w-full">
      <div className="flex-1 p-6 min-w-0">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-blue-600">Subjects</h1>
          <button
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 text-white font-medium shadow hover:from-blue-600 hover:to-blue-700 transition"
            onClick={() => {
              setEditSubject(null);
              setShowModal(true);
            }}
          >
            {' '}
            Add Subject{' '}
          </button>
        </div>
        <div className="w-full overflow-x-auto rounded-lg shadow-sm border border-slate-200">
          <Table
            columns={[
              'Stream',
              'Type',
              'Year',
              'Semester',
              'Code',
              'Name',
              'Th. Credits',
              'Pr. Credits',
              'Th. Classes/Wk',
              'Pr. Classes/Wk',
            ]}
            data={subjects.map((subject) => ({
              _id: subject._id,
              stream: subject.stream?.name || 'N/A',
              type: subject.type
                ? subject.type.charAt(0).toUpperCase() + subject.type.slice(1)
                : 'N/A',
              year: subject.year !== undefined ? subject.year : 'N/A',
              semester: subject.semester !== undefined ? subject.semester : 'N/A',
              code: subject.code || 'N/A',
              name: subject.name || 'N/A',
              'th. credits': subject.theoryCredits || '0',
              'pr. credits': subject.practicalCredits || '0',
              'th. classes/wk': subject.theoryClassesPerWeek || '0',
              'pr. classes/wk': subject.practicalClassesPerWeek || '0',
            }))}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">
                  {editSubject ? 'Edit Subject' : 'Add Subject'}
                </h2>
                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Stream</label>
                    <select
                      name="stream"
                      value={formData.stream}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      required
                    >
                      <option value="">-- Select Stream --</option>
                      {streams.map((stream) => (
                        <option key={stream._id} value={stream._id}>{stream.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Subject Type</label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      required
                    >
                      <option value="">-- Select Type --</option>
                      <option value="theory">Theory</option>
                      <option value="practical">Practical</option>
                      <option value="both">Both</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Year</label>
                      <select
                        name="year"
                        value={formData.year === '' ? '' : String(formData.year)}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition disabled:opacity-50"
                        required
                        disabled={!formData.stream}
                      >
                        <option value="">-- Year --</option>
                        {Array.from(
                          { length: streams.find(s => String(s._id) === String(formData.stream))?.program?.numberOfYears || 4 },
                          (_, i) => i + 1
                        ).map((y) => (
                          <option key={y} value={String(y)}>Year {y}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Semester</label>
                      <select
                        name="semester"
                        value={formData.semester === '' ? '' : String(formData.semester)}
                        onChange={handleChange}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition disabled:opacity-50"
                        required
                        disabled={!formData.year}
                      >
                        <option value="">-- Semester --</option>
                        {formData.year && [Number(formData.year) * 2 - 1, Number(formData.year) * 2].map((sem) => (
                          <option key={sem} value={String(sem)}>Semester {sem}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Subject Code</label>
                    <input
                      type="text"
                      name="code"
                      maxLength={5}
                      value={formData.code}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      placeholder="e.g. CS101"
                      required
                    />
                    <p className="text-xs text-slate-500 mt-1">Must be exactly 5 alphanumeric characters.</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Subject Name</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                      required
                    />
                  </div>

                  {(formData.type === 'theory' || formData.type === 'both') && (
                    <div className="grid grid-cols-2 gap-4 p-4 border border-blue-100 rounded-lg bg-blue-50/50 animate-in slide-in-from-top-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Theory Credits</label>
                        <input
                          type="number"
                          name="theoryCredits"
                          min="0"
                          max="5"
                          value={formData.theoryCredits}
                          onChange={handleChange}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Theory Classes/Wk</label>
                        <input
                          type="number"
                          name="theoryClassesPerWeek"
                          min="0"
                          value={formData.theoryClassesPerWeek}
                          onChange={handleChange}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                        />
                      </div>
                    </div>
                  )}

                  {(formData.type === 'practical' || formData.type === 'both') && (
                    <div className="grid grid-cols-2 gap-4 p-4 border border-emerald-100 rounded-lg bg-emerald-50/50 animate-in slide-in-from-top-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Practical Credits</label>
                        <input
                          type="number"
                          name="practicalCredits"
                          min="0"
                          max="5"
                          value={formData.practicalCredits}
                          onChange={handleChange}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Practical Classes/Wk</label>
                        <input
                          type="number"
                          name="practicalClassesPerWeek"
                          min="0"
                          value={formData.practicalClassesPerWeek}
                          onChange={handleChange}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-sm hover:shadow transition"
                    >
                      Save Subject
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

export default Subjects;
