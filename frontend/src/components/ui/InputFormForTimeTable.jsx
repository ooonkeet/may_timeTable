import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { generateSchedule, getModifierData } from "../../api/api";
import { toast } from "react-hot-toast";
import { Plus, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v || 0));

const getInitialData = () => {
  try {
    const saved = localStorage.getItem('inputFormData');
    if (!saved) return null;

    const { data, timestamp } = JSON.parse(saved);
    const TEN_MINUTES = 10 * 60 * 1000;

    if (Date.now() - timestamp > TEN_MINUTES) {
      localStorage.removeItem('inputFormData');
      return null;
    }
    return data;
  } catch (e) {
    console.error("Error loading form data from storage:", e);
    localStorage.removeItem('inputFormData');
    return null;
  }
};

const initialData = getInitialData();

export default function InputFormForTimeTable() {
  const [isLoading, setIsLoading] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showSectionsDialog, setShowSectionsDialog] = useState(false);
  const [selectedCollege, setSelectedCollege] = useState(initialData?.selectedCollege ?? "");
  const [selectedProgram, setSelectedProgram] = useState(initialData?.selectedProgram ?? "");
  const [selectedStream, setSelectedStream] = useState(initialData?.selectedStream ?? "");
  const [selectedYear, setSelectedYear] = useState(initialData?.selectedYear ?? "");
  const [selectedSemester, setSelectedSemester] = useState(initialData?.selectedSemester ?? "");
  const [isDetailsFetched, setIsDetailsFetched] = useState(!!initialData);

  const [dbSections, setDbSections] = useState(initialData?.dbSections ?? []);
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState(initialData?.subjects ?? [{ name: "", code: "", credit: 1, lab: 0 }]);
  const [faculty, setFaculty] = useState(initialData?.faculty ?? []);
  const [theoryRooms, setTheoryRooms] = useState(initialData?.theoryRooms ?? []);
  const [labRooms, setLabRooms] = useState(initialData?.labRooms ?? []);
  const [theoryRoomAssignments, setTheoryRoomAssignments] = useState(initialData?.theoryRoomAssignments ?? []);
  const [labRoomAssignments, setLabRoomAssignments] = useState(initialData?.labRoomAssignments ?? []);
  const [periodsPerDay, setPeriodsPerDay] = useState(initialData?.periodsPerDay ?? 8);
  const [breakPeriod, setBreakPeriod] = useState(initialData?.breakPeriod ?? 4); // 1-indexed

  const [availableColleges, setAvailableColleges] = useState([]);
  const [availablePrograms, setAvailablePrograms] = useState([]);
  const [availableStreams, setAvailableStreams] = useState([]);

  // Fetch initial dropdown options (Colleges & Streams) on mount
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const response = await getModifierData();
        if (response.data.availableColleges) setAvailableColleges(response.data.availableColleges);
        if (response.data.availablePrograms) setAvailablePrograms(response.data.availablePrograms);
        if (response.data.availableStreams) setAvailableStreams(response.data.availableStreams);
      } catch (error) {
        console.error("Failed to fetch initial filters", error);
      }
    };
    fetchFilters();
  }, []);

  const handleFetchDetails = async () => {
    if (!selectedCollege || !selectedProgram || !selectedStream || !selectedYear || !selectedSemester) return;
    setIsLoading(true);
    try {
      const params = {
        college: selectedCollege,
        program: selectedProgram,
        stream: selectedStream,
        year: selectedYear,
        semester: selectedSemester,
      };
      const response = await getModifierData(params);
      const dbData = response.data;
      
      if (dbData) {
        if (dbData.sections !== undefined) setDbSections(dbData.sections);
        else setDbSections([]);

        if (dbData.subjects && dbData.subjects.length > 0) setSubjects(dbData.subjects);
        
        if (dbData.faculty && dbData.faculty.length > 0) setFaculty(dbData.faculty);
        if (dbData.theoryRooms) setTheoryRooms(dbData.theoryRooms);
        if (dbData.labRooms) setLabRooms(dbData.labRooms);
        if (dbData.theoryRoomAssignments) setTheoryRoomAssignments(dbData.theoryRoomAssignments);
        if (dbData.labRoomAssignments) setLabRoomAssignments(dbData.labRoomAssignments);
        
        setIsDetailsFetched(true);
        toast.success("Configuration loaded successfully!");
      }
    } catch (error) {
      console.error("Failed to fetch detailed data:", error);
      toast.error("Failed to load configuration.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const formState = { selectedCollege, selectedProgram, selectedStream, selectedYear, selectedSemester, dbSections, subjects, faculty, theoryRooms, labRooms, theoryRoomAssignments, labRoomAssignments, periodsPerDay, breakPeriod };
    const dataToSave = {
      data: formState,
      timestamp: Date.now(),
    };
    localStorage.setItem('inputFormData', JSON.stringify(dataToSave));
  }, [selectedCollege, selectedProgram, selectedStream, selectedYear, selectedSemester, dbSections, subjects, faculty, theoryRooms, labRooms, theoryRoomAssignments, labRoomAssignments, periodsPerDay, breakPeriod]);

  // Persists the schedule and navigates to the timetable view.
  const persistAndNavigate = (data) => {
    if (data) {
      localStorage.setItem('timetableData', JSON.stringify(data));
      navigate('/timetable');
    } else {
      localStorage.removeItem('timetableData');
    }
  };

  const handleClearForm = () => {
    setShowClearConfirm(true);
  };

  const confirmClearForm = () => {
    setSelectedCollege("");
    setSelectedProgram("");
    setSelectedStream("");
    setSelectedYear("");
    setSelectedSemester("");
    setIsDetailsFetched(false);
    setDbSections([]);
    setSubjects([{ name: "", code: "", credit: 1, lab: 0 }]);
    setFaculty([]);
    setTheoryRooms([]);
    setLabRooms([]);
    setTheoryRoomAssignments([]);
    setLabRoomAssignments([]);
    setPeriodsPerDay(8);
    setBreakPeriod(4);
    localStorage.removeItem('inputFormData');
    setShowClearConfirm(false);
    toast.success("Form cleared successfully!");
  };

  const filteredPrograms = availablePrograms.filter(p => String(p.universityId) === String(selectedCollege));
  const filteredStreams = availableStreams.filter(s => String(s.programId) === String(selectedProgram));

  const maxPeriodsPerDay = 12;

  const streamObj = filteredStreams.find(s => String(s.id) === String(selectedStream));
  // Get the number of sections for the selected year from the stream's numberOfSections array
  // streamObj.numberOfSections is an array like [2, 3, 0, 0] where index 0 is Year 1, index 1 is Year 2, etc.
  const sectionsForSelectedYearFromStream = streamObj?.numberOfSections?.[Number(selectedYear) - 1] ?? 0;

  let currentSectionNames = [];
  let currentSectionCount = 0;

  if (Array.isArray(dbSections) && dbSections.length > 0) {
    // If dbSections (from Section model) has data, use it directly
    currentSectionNames = dbSections.map(sec => typeof sec === 'object' ? sec.name : sec);
    currentSectionCount = dbSections.length;
  } else if (sectionsForSelectedYearFromStream > 0) {
    // Fallback to generating generic section names based on stream's config for the selected year
    currentSectionCount = sectionsForSelectedYearFromStream;
    currentSectionNames = Array.from({ length: currentSectionCount }, (_, i) =>
      String.fromCharCode('A'.charCodeAt(0) + i)
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);

    try {
      const streamName = availableStreams.find(s => String(s.id) === String(selectedStream))?.name || selectedStream;
      
      const mappedSubjects = subjects.map(s => ({
        ...s,
        stream: streamName,
        semester: Number(selectedSemester),
        credit: s.theoryClassesPerWeek !== undefined ? Number(s.theoryClassesPerWeek) : (s.credit ?? 1),
        lab: s.practicalClassesPerWeek !== undefined ? Number(s.practicalClassesPerWeek) : (s.lab ?? 0)
      }));

      const payload = {
        universityId: selectedCollege,
        programId: selectedProgram,
        streamId: selectedStream,
        programs: [
          {
            stream: streamName,
            semester: Number(selectedSemester),
            sections: currentSectionNames
          }
        ],
        sectionsCount: currentSectionCount,
        theoryRooms: theoryRooms,
        labRooms: labRooms,
        theoryRoomAssignments: theoryRoomAssignments,
        labRoomAssignments: labRoomAssignments,
        subjects: mappedSubjects,
        faculty: faculty,
        periodsPerDay: Number(periodsPerDay),
        breakPeriod: Number(breakPeriod),
        workingDays: 5,
      };

      const res = await generateSchedule(payload);
      
      const backendData = res.data?.data || res.data;
      const schedulesMap = backendData.schedules || backendData;
      
      persistAndNavigate({
        schedules: schedulesMap,
        subjects: mappedSubjects,
        faculty: faculty,
        sections: currentSectionNames,
        breakPeriod: Number(breakPeriod),
        periodsPerDay: Number(periodsPerDay)
      });
    } catch (err) {
      console.error(err);
      // For API errors, the message might be nested. For validation errors, it's just err.message.
      const apiMessage = err.response?.data?.detail || err.response?.data?.error;
      if (apiMessage) {
        toast.error(`Failed to generate timetable: ${apiMessage}`);
      } else {
        toast.error(err.message || "An unknown error occurred.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  const inputClasses = "w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-sm";
  const buttonClasses = "flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed";

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-8 bg-white p-6 md:p-8 rounded-xl shadow-lg max-w-4xl mx-auto">
        {/* Program Selection Section */}
        <div className="p-4 border border-slate-200 rounded-lg bg-slate-50">
          <h3 className="text-xl font-semibold text-slate-800 mb-4">1. Select Program Configuration</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">College</label>
              <select
                className={inputClasses}
                value={selectedCollege}
                onChange={(e) => {
                  setSelectedCollege(e.target.value);
                  setSelectedProgram("");
                  setSelectedStream("");
                  setSelectedYear("");
                  setSelectedSemester("");
                  setIsDetailsFetched(false);
                }}
              >
                <option value="">-- Select College --</option>
                {availableColleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Program</label>
              <select
                className={inputClasses}
                value={selectedProgram}
                onChange={(e) => {
                  setSelectedProgram(e.target.value);
                  setSelectedStream("");
                  setSelectedYear("");
                  setSelectedSemester("");
                  setIsDetailsFetched(false);
                }}
                disabled={!selectedCollege}
              >
                <option value="">-- Select Program --</option>
                {filteredPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Stream</label>
              <select
                className={inputClasses}
                value={selectedStream}
                onChange={(e) => {
                  setSelectedStream(e.target.value);
                  setSelectedYear("");
                  setSelectedSemester("");
                  setIsDetailsFetched(false);
                }}
                disabled={!selectedProgram}
              >
                <option value="">-- Select Stream --</option>
                {filteredStreams.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Year</label>
              <select
                className={inputClasses}
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setSelectedSemester("");
                  setIsDetailsFetched(false);
                }}
                disabled={!selectedStream}
              >
                <option value="">-- Select Year --</option>
                {(() => {
                  const streamObj = filteredStreams.find(s => String(s.id) === String(selectedStream));
                  const numYears = streamObj?.numberOfYears || 6;
                  return Array.from({ length: numYears }, (_, i) => i + 1).map(y => (
                    <option key={y} value={y}>Year {y}</option>
                  ));
                })()}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Semester</label>
              <select
                className={inputClasses}
                value={selectedSemester}
                onChange={(e) => {
                  setSelectedSemester(e.target.value);
                  setIsDetailsFetched(false);
                }}
                disabled={!selectedYear}
              >
                <option value="">-- Select Semester --</option>
                {selectedYear && [Number(selectedYear) * 2 - 1, Number(selectedYear) * 2].map(sem => (
                  <option key={sem} value={sem}>Semester {sem}</option>
                ))}
              </select>
            </div>
          </div>
          {!isDetailsFetched && (
            <button type="button" onClick={handleFetchDetails} disabled={!selectedCollege || !selectedProgram || !selectedStream || !selectedYear || !selectedSemester || isLoading} className={buttonClasses}>
              {isLoading ? "Fetching..." : "Fetch Configuration"}
            </button>
          )}
        </div>

        {isDetailsFetched && (
          <div className="space-y-8 animate-in fade-in duration-500">
        {/* General Settings */}
      <div className="p-4 border border-slate-200 rounded-lg">
        <h3 className="text-xl font-semibold text-slate-800 mb-4">General Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Sections</label>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-between font-normal text-slate-700 border-slate-300"
              onClick={() => setShowSectionsDialog(true)}
            >
              <span>View Sections</span>
              <span className="bg-slate-100 text-slate-600 py-0.5 px-2 rounded-full text-xs font-semibold">
                {currentSectionCount}
              </span>
            </Button>
          </div>
          <div>
            <label htmlFor="periodsPerDay" className="block text-sm font-medium text-slate-600 mb-1">Periods per Day</label>
            <input
              id="periodsPerDay"
              type="number"
              min="8"
              max={maxPeriodsPerDay}
              value={periodsPerDay}
              className={inputClasses}
              onChange={(e) => {
                const newPeriods = clamp(Number(e.target.value), 8, maxPeriodsPerDay);
                setPeriodsPerDay(newPeriods);
                setBreakPeriod(Math.ceil(newPeriods / 2));
              }}
            />
          </div>
          <div>
            <label htmlFor="breakPeriod" className="block text-sm font-medium text-slate-600 mb-1">Break Period (1-indexed)</label>
            <input
              id="breakPeriod"
              type="number"
              min="1"
              max={periodsPerDay}
              value={breakPeriod}
              className={inputClasses}
              onChange={(e) => setBreakPeriod(clamp(Number(e.target.value), 1, periodsPerDay))}
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-8 flex justify-end gap-4 items-center border-t border-slate-200 pt-6">
          <Button type="button" variant="outline" onClick={handleClearForm} title="Clear all fields and start over">
            Clear Form
          </Button>
          <Button type="submit" disabled={isLoading} size="lg">
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                <span>Generating...</span>
              </>
            ) : (
              'Generate Timetable'
            )}
          </Button>
      </div>
      </div>
      )}
      </form>

      <Dialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you sure you want to clear the form?</DialogTitle>
            <DialogDescription>
              All your input will be permanently removed. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClearConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmClearForm}>Clear Form</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSectionsDialog} onOpenChange={setShowSectionsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sections Information</DialogTitle>
            <DialogDescription>
              There are {currentSectionCount} section(s) available for the selected configuration.
            </DialogDescription>
          </DialogHeader>
          {currentSectionCount > 0 && (
            <div className="py-2">
              <h4 className="text-sm font-medium text-slate-700 mb-2">Section Names:</h4>
              <div className="flex flex-wrap gap-2">
                {currentSectionNames.map(name => (
                  <span key={name} className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-md text-sm font-medium">
                    Section {name}
                  </span>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" onClick={() => setShowSectionsDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
