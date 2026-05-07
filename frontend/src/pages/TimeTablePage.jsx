import TimetableView from '../components/ui/TimetableView'
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Printer, Save, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

const TimetablePage = () => {
  const [schedule, setSchedule] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Brief timeout to display loading state for a smoother UI transition
    const timer = setTimeout(() => {
      const savedSchedule = localStorage.getItem('timetableData');
      if (savedSchedule) {
        try {
          setSchedule(JSON.parse(savedSchedule));
        } catch (e) {
          console.error("Failed to parse saved timetable data from localStorage", e);
          localStorage.removeItem('timetableData');
          toast.error("Failed to load timetable data");
          navigate('/input');
        }
      } else {
        navigate('/input');
      }
      setIsLoading(false);
    }, 400);

    return () => clearTimeout(timer);
  }, [navigate]);

  const handleGoBack = () => {
    navigate('/input');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSave = () => {
    // Here you would typically POST the schedule back to your Node.js backend
    toast.success("Timetable saved to database successfully! (Mock Action)");
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium animate-pulse">Loading your schedule...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Dashboard-Style Header Section */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Calendar size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Generated Timetable</h1>
              <p className="text-sm text-slate-500 font-medium mt-1">Review, print, or save your new schedule</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <Button variant="outline" onClick={handleGoBack} className="flex-1 md:flex-none border-slate-300 text-slate-700 hover:bg-slate-50">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Edit Inputs
            </Button>
            <Button variant="outline" onClick={handlePrint} className="flex-1 md:flex-none border-blue-200 text-blue-700 hover:bg-blue-50">
              <Printer className="mr-2 h-4 w-4" />
              Print PDF
            </Button>
            <Button onClick={handleSave} className="flex-1 md:flex-none bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
              <Save className="mr-2 h-4 w-4" />
              Save Schedule
            </Button>
          </div>
        </div>

        {/* Timetable Content Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 overflow-x-auto print:shadow-none print:border-none print:p-0 print:bg-transparent">
          <TimetableView schedule={schedule} />
        </div>

      </div>
    </div>
  );
}

export default TimetablePage