import React from "react";

export default function TimetableView({ schedule: rawSchedule }) {
  if (!rawSchedule) return null;

  // The backend might nest the response inside a `data` object
  const schedule = rawSchedule.schedules ? rawSchedule : rawSchedule.data;

  if (!schedule || !schedule.schedules) {
    return (
      <div className="p-8 text-center bg-red-50 text-red-600 rounded-lg border border-red-200 m-4">
        <p className="font-semibold text-lg">Unable to display timetable.</p>
        <p className="mt-2 text-sm text-red-500">The schedule data is missing or incorrectly formatted.</p>
        <pre className="mt-4 text-xs text-left bg-white p-4 rounded overflow-auto max-h-40 border border-red-100 text-slate-700">
          {JSON.stringify(rawSchedule, null, 2)}
        </pre>
      </div>
    );
  }

  // Get the list of section keys to iterate over based on what the backend actually returned.
  // We use `providedSections` just for nice display titles to avoid mismatch errors.
  const sectionKeys = Object.keys(schedule.schedules);
  const providedSections = Array.isArray(schedule.sections) ? schedule.sections : [];

  // --- Dashboard Calculations ---
  const totalSubjects = new Set((schedule.subjects || []).map(s => s.name)).size || 0;
  const totalFaculty = schedule.faculty?.length || 0;

  let totalTheoryClasses = 0;
  let totalLabClasses = 0;
  const usedTheoryRooms = new Set();
  const usedLabRooms = new Set();

  sectionKeys.forEach(sectionKey => {
    const sectionSchedule = schedule.schedules[sectionKey];
    if (sectionSchedule && sectionSchedule.days) {
      sectionSchedule.days.forEach(day => {
        const rawPeriods = day.periods || [];
        const periodsList = Array.isArray(rawPeriods) ? rawPeriods : Object.values(rawPeriods);
        periodsList.forEach(p => {
          if (p && !p.break) {
            const roomName = typeof p.room === 'object' ? (p.room.roomNumber || p.room.name) : p.room;
            if (roomName) {
              if (p.isLab) {
                usedLabRooms.add(roomName);
              } else {
                usedTheoryRooms.add(roomName);
              }
            }
            if (!p.isLab) {
              totalTheoryClasses++;
            } else if (p.note === 'lab start') {
              totalLabClasses++;
            }
          }
        });
      });
    }
  });

  const totalTheoryRoomsUsed = usedTheoryRooms.size;
  const totalLabRoomsUsed = usedLabRooms.size;

  return (
    <div className="space-y-12">
      {sectionKeys.map((sectionKey, index) => {
        const sectionSchedule = schedule.schedules[sectionKey];
        const displaySectionName = (providedSections.length === sectionKeys.length) ? providedSections[index] : sectionKey;

        if (!sectionSchedule || !sectionSchedule.days) {
          return (
            <div key={sectionKey} className="p-4 border border-dashed border-red-300 bg-red-50 rounded-lg">
              <h3>Timetable for {String(displaySectionName).replace(/-/g, ' ')}</h3>
              <p>No schedule data available for this section.</p>
            </div>
          );
        }

        const subjectCodeMap = new Map((schedule.subjects || []).map(s => [s.name, s.code]));

        // Get a unique list of faculty teaching in this section for the legend
        const facultyInThisSection = new Map();
        const roomsInThisSection = { theory: new Set(), lab: new Set() };
        const subjectsInThisSection = new Set();

        sectionSchedule.days.forEach(day => {
          const rawPeriods = day.periods || [];
          const periodsList = Array.isArray(rawPeriods) ? rawPeriods : Object.values(rawPeriods);
          periodsList.forEach(p => {
            if (p) {
              const facAbbr = typeof p.faculty === 'object' ? (p.faculty.abbr || p.faculty.name) : p.faculty;
              const facName = typeof p.faculty === 'object' ? (p.faculty.name || p.faculty.abbr) : p.faculty;
              if (facAbbr && !facultyInThisSection.has(facAbbr)) {
                facultyInThisSection.set(facAbbr, facName || "Unknown");
              }
              const roomName = typeof p.room === 'object' ? (p.room.roomNumber || p.room.name) : p.room;
              if (roomName) {
                if (p.isLab) { roomsInThisSection.lab.add(roomName); } 
                else { roomsInThisSection.theory.add(roomName); }
              }
              const subjName = typeof p.subject === 'object' ? (p.subject.name || p.subject.code) : p.subject;
              if (!p.break && subjName) {
                subjectsInThisSection.add(subjName);
              }
            }
          });
        });

        const facultyListForLegend = Array.from(facultyInThisSection, ([abbr, name]) => ({ abbr, name }))
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        const theoryRoomsForLegend = Array.from(roomsInThisSection.theory).sort();
        const labRoomsForLegend = Array.from(roomsInThisSection.lab).sort();
        const subjectsForLegend = (schedule.subjects || [])
          .filter(s => subjectsInThisSection.has(s.name))
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        const periodsCount = sectionSchedule.days[0]?.periods?.length || schedule.periodsPerDay || 8;
        const periodHeaders = Array.from({ length: periodsCount }, (_, i) => i + 1);

        return (
          <div key={sectionKey} className="border-t-4 border-blue-600 pt-4">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Timetable for {String(displaySectionName).replace(/-/g, ' ')}</h3>
            <table className="w-full border-collapse table-fixed text-sm shadow-md rounded-lg overflow-hidden">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="border border-slate-200 p-2 font-semibold w-[100px]">Day</th>
                  {periodHeaders.map((pNum) => (
                    <th key={pNum} className="border border-slate-200 p-2 font-semibold">
                      P{pNum}
                      {pNum === schedule.breakPeriod && <span className="block text-xs font-normal text-slate-500">(Break)</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white">
                {sectionSchedule.days.map((day, di) => (
                  <tr key={di}>
                    <td className="border border-slate-200 p-2 font-bold text-center bg-slate-50">
                      {day.day}
                    </td>
                    {(() => {
                      const rawPeriods = day.periods || [];
                      const periodsList = Array.isArray(rawPeriods) ? rawPeriods : Object.values(rawPeriods);
                      
                      // Pad if the backend failed to return enough periods
                      const displayPeriods = [...periodsList];
                      while (displayPeriods.length < periodsCount) displayPeriods.push(null);

                      return displayPeriods.map((p, pi) => {
                        if (p?.note === 'lab cont.') return null;

                        const isLabStart = p?.note === 'lab start';
                        const colSpan = isLabStart ? 2 : 1;
                        
                        const subjName = typeof p?.subject === 'object' ? (p.subject.name || p.subject.code) : p?.subject;
                        const roomName = typeof p?.room === 'object' ? (p.room.roomNumber || p.room.name) : p?.room;
                        const facAbbr = typeof p?.faculty === 'object' ? (p.faculty.abbr || p.faculty.name) : p?.faculty;

                        return (
                          <td key={pi} colSpan={colSpan} className={`border border-slate-200 p-2 text-center align-top min-h-[70px] ${isLabStart ? 'bg-blue-50' : ''} ${p?.break ? 'bg-slate-100 font-medium text-slate-500' : ''}`}>
                            {p?.break ? (
                              "Break"
                            ) : p && subjName ? (
                              <>
                                <div className="font-bold text-sm">{subjectCodeMap.get(subjName) || subjName}</div>
                                <div className="text-xs text-slate-500 mt-1">
                                  {roomName || "-"} ({p.isLab ? "Lab" : "Theory"})
                                </div>
                                <div className="text-xs text-slate-600 mt-0.5">{facAbbr || ""}</div>
                              </>
                            ) : (
                              "-"
                            )}
                          </td>
                        );
                      });
                    })()}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-8 border-t border-slate-200 pt-6">
              <h4 className="text-lg font-semibold text-slate-700 mb-4">Legend for {String(displaySectionName).replace(/-/g, ' ')}</h4>
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h5 className="text-md font-semibold text-slate-600 mb-2">Subjects</h5>
                  <table className="w-full text-sm border border-slate-200 rounded-md">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="p-2 text-left font-medium border-b border-slate-200">Code</th>
                        <th className="p-2 text-left font-medium border-b border-slate-200">Full Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjectsForLegend.map(subject => (
                        <tr key={subject.code + subject.name} className="border-t border-slate-100">
                          <td className="p-2">{subject.code}</td>
                          <td className="p-2">{subject.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div>
                  <h5 className="text-md font-semibold text-slate-600 mb-2">Faculty in this Section</h5>
                  <table className="w-full text-sm border border-slate-200 rounded-md">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="p-2 text-left font-medium border-b border-slate-200">Abbreviation</th>
                        <th className="p-2 text-left font-medium border-b border-slate-200">Full Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      {facultyListForLegend.map(fac => (
                        <tr key={fac.abbr} className="border-t border-slate-100">
                          <td className="p-2">{fac.abbr}</td>
                          <td className="p-2">{fac.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="mt-6 grid md:grid-cols-2 gap-8">
                <div>
                  <h5 className="text-md font-semibold text-slate-600 mb-2">Classrooms Used</h5>
                  <ul className="m-0 pl-5 text-sm list-disc space-y-1">
                    {theoryRoomsForLegend.length > 0 ? (
                      theoryRoomsForLegend.map(room => <li key={room}>{room}</li>)
                    ) : (
                      <li className="list-none text-slate-500">None</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h5 className="text-md font-semibold text-slate-600 mb-2">Labs Used</h5>
                  <ul className="m-0 pl-5 text-sm list-disc space-y-1">
                    {labRoomsForLegend.length > 0 ? (
                      labRoomsForLegend.map(room => <li key={room}>{room}</li>)
                    ) : (
                      <li className="list-none text-slate-500">None</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div className="border-t-4 border-blue-600 pt-4">
        <h2 className="text-xl font-bold text-slate-800 mb-4">Dashboard</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalTheoryClasses}</h3>
            <p className="mt-1 text-slate-600 text-sm">Total Theory Classes</p>
          </div>
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalLabClasses}</h3>
            <p className="mt-1 text-slate-600 text-sm">Total Lab Classes</p>
          </div>
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalSubjects}</h3>
            <p className="mt-1 text-slate-600 text-sm">Total Subjects</p>
          </div>
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalFaculty}</h3>
            <p className="mt-1 text-slate-600 text-sm">Total Faculty</p>
          </div>
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalTheoryRoomsUsed}</h3>
            <p className="mt-1 text-slate-600 text-sm">Classrooms Used</p>
          </div>
          <div className="border border-slate-200 p-4 rounded-lg text-center bg-slate-50/50">
            <h3 className="m-0 text-blue-600 text-3xl font-bold">{totalLabRoomsUsed}</h3>
            <p className="mt-1 text-slate-600 text-sm">Labs Used</p>
          </div>
        </div>
      </div>
    </div>
  );
}
