from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from ortools.sat.python import cp_model
import math
import collections

app = FastAPI(title="Timetable Scheduler (OR-Tools) - Multi-Semester & Stream")

class ProgramIn(BaseModel):
    stream: str = Field(..., description="E.g., CS, IT, EC")
    semester: int = Field(..., description="E.g., 1, 2, 3")
    sections: List[str] = Field(..., description="E.g., ['A', 'B']")

class SubjectIn(BaseModel):
    name: str
    code: str = Field(..., min_length=1, max_length=10, description="A unique code for the subject.")
    stream: str = Field(..., description="Stream this subject belongs to.")
    semester: int = Field(..., description="Semester this subject belongs to.")
    credit: int = Field(..., ge=0, le=5, description="Number of theory classes per week.")
    lab: int = Field(0, ge=0, le=4, description="Number of 2-period lab blocks per week.")

class SubjectAssignment(BaseModel):
    subjectName: str
    sections: List[str]  # Maps to the section name defined in the ProgramIn
    teachesTheory: bool
    teachesLab: bool

class RoomAssignment(BaseModel):
    subjectName: str
    sectionName: str
    roomName: str

class FacultyIn(BaseModel):
    name: str
    abbr: str
    assignments: List[SubjectAssignment]

# ---------- Input models ----------
class Payload(BaseModel):
    programs: List[ProgramIn]
    theoryRooms: List[str]
    labRooms: List[str]
    theoryRoomAssignments: List[RoomAssignment]
    labRoomAssignments: List[RoomAssignment]
    subjects: List[SubjectIn]
    faculty: List[FacultyIn]
    sectionsCount: int
    periodsPerDay: int = 8
    breakPeriod: int = 4       # 1-indexed
    workingDays: int = 5
    previousSchedule: Optional[Dict] = None

# ---------- Helper ----------
# ---------- Scheduler endpoint ----------
@app.post("/schedule")
def schedule(payload: Payload):
    # Basic validations
    if not (1 <= payload.sectionsCount <= 20):
        raise HTTPException(status_code=400, detail="sectionsCount must be between 1 and 20.")
    if not (8 <= payload.periodsPerDay <= 12):
        raise HTTPException(status_code=400, detail="periodsPerDay must be between 8 and 12.")
    if not (1 <= len(payload.subjects) <= 50):
        raise HTTPException(status_code=400, detail="The number of subjects must be between 1 and 50.")
    
    class_list = []
    for p in payload.programs:
        for sec in p.sections:
            class_list.append((p.stream, p.semester, sec))

    class_valid_subjects = []
    for ci, c_info in enumerate(class_list):
        c_stream, c_sem, c_sec = c_info
        valid_subjs = []
        for subi, subj in enumerate(payload.subjects):
            if subj.stream == c_stream and subj.semester == c_sem:
                valid_subjs.append(subi)
        class_valid_subjects.append(valid_subjs)

    # Validation: ensure every subject in every valid section has a faculty member assigned.
    for ci, c_info in enumerate(class_list):
        c_stream, c_sem, c_sec = c_info
        for subi in class_valid_subjects[ci]:
            s = payload.subjects[subi]
            # Check theory coverage if needed
            if s.credit > 0:
                is_theory_covered = any(
                    any(assign.subjectName == s.name and c_sec in assign.sections and assign.teachesTheory for assign in f.assignments)
                    for f in payload.faculty
                )
                if not is_theory_covered:
                    raise HTTPException(status_code=400, detail=f"Theory for subject '{s.name}' has no faculty assigned for Section '{c_sec}'.")

            # Check lab coverage if needed
            if s.lab > 0:
                is_lab_covered = any(
                    any(assign.subjectName == s.name and c_sec in assign.sections and assign.teachesLab for assign in f.assignments)
                    for f in payload.faculty
                )
                if not is_lab_covered:
                    raise HTTPException(status_code=400, detail=f"Lab for subject '{s.name}' has no faculty assigned for Section '{c_sec}'.")

    for f in payload.faculty:
        unique_subjects = {assignment.subjectName for assignment in f.assignments if assignment.subjectName}
        if len(unique_subjects) > 5:
            raise HTTPException(status_code=400, detail=f"Faculty '{f.name}' cannot teach more than 5 unique subjects. Found {len(unique_subjects)}.")

    # Validation: ensure all faculty names are unique (case-insensitive)
    seen_faculty_names = set()
    for f in payload.faculty:
        lower_name = f.name.lower()
        if lower_name in seen_faculty_names:
            raise HTTPException(status_code=400, detail=f"Faculty names must be unique. Found duplicate: '{f.name}'.")
        seen_faculty_names.add(lower_name)

    if len(payload.theoryRooms) < 1:
        raise HTTPException(status_code=400, detail="need at least one theory room")
    if len(payload.labRooms) < 1:
        raise HTTPException(status_code=400, detail="need at least one lab room")

    # indexing helpers
    sections = []
    for p in payload.programs:
        for sec in p.sections:
            if sec not in sections:
                sections.append(sec)
    S = len(sections)
    section_index = {name: i for i, name in enumerate(sections)}
    subj_list = payload.subjects
    subj_index = {s.name: i for i, s in enumerate(subj_list)}
    F = len(payload.faculty)
    faculty_info = [{'name': f.name, 'abbr': f.abbr} for f in payload.faculty]
    T_rooms = payload.theoryRooms
    L_rooms = payload.labRooms
    T = len(T_rooms)
    L = len(L_rooms)
    theory_room_index = {name: i for i, name in enumerate(T_rooms)}
    lab_room_index = {name: i for i, name in enumerate(L_rooms)}

    # Create assignment maps: (sectionName, subjectName) -> roomName
    theory_assignment_map = {}
    for assign in payload.theoryRoomAssignments:
        theory_assignment_map[(assign.sectionName, assign.subjectName)] = assign.roomName
        
    lab_assignment_map = {}
    for assign in payload.labRoomAssignments:
        lab_assignment_map[(assign.sectionName, assign.subjectName)] = assign.roomName

    # for fast lookup: (subjectName, sectionName) -> list of faculty indices
    subj_section_theory_to_facs = collections.defaultdict(list)
    subj_section_lab_to_facs = collections.defaultdict(list)

    for fi, f in enumerate(payload.faculty):
        for assignment in f.assignments:
            for sec_name in assignment.sections:
                if assignment.teachesTheory:
                    subj_section_theory_to_facs[(assignment.subjectName, sec_name)].append(fi)
                if assignment.teachesLab:
                    subj_section_lab_to_facs[(assignment.subjectName, sec_name)].append(fi)

    D = payload.workingDays
    P = payload.periodsPerDay
    brk = payload.breakPeriod - 1  # zero-index break period

    # Build CP-SAT model
    model = cp_model.CpModel()

    # Variables:
    x = {}
    lstart = {}
    f_th = {}
    f_lab = {}

    for ci, c_info in enumerate(class_list):
        c_stream, c_sem, c_sec = c_info
        for subi in class_valid_subjects[ci]:
            sname = subj_list[subi].name
            
            # Variables for theory
            for d in range(D):
                for p in range(P):
                    if p == brk: continue
                    x[(ci, subi, d, p)] = model.NewBoolVar(f"x_c{ci}_u{subi}_d{d}_p{p}")
                    facs = subj_section_theory_to_facs.get((sname, c_sec), [])
                    for fid in facs:
                        f_th[(ci, subi, d, p, fid)] = model.NewBoolVar(f"fth_c{ci}_u{subi}_d{d}_p{p}_f{fid}")
            
            # Variables for lab
            for d in range(D):
                for p in range(P - 1):
                    if p == brk or (p + 1) == brk: continue
                    lstart[(ci, subi, d, p)] = model.NewBoolVar(f"lstart_c{ci}_u{subi}_d{d}_p{p}")
                    facs = subj_section_lab_to_facs.get((sname, c_sec), [])
                    for fid in facs:
                        f_lab[(ci, subi, d, p, fid)] = model.NewBoolVar(f"flab_c{ci}_u{subi}_d{d}_p{p}_f{fid}")

    # ---------- Linking constraints ----------
    for ci, c_info in enumerate(class_list):
        c_sec = c_info[2]
        for subi in class_valid_subjects[ci]:
            sname = subj_list[subi].name
            facs_th = subj_section_theory_to_facs.get((sname, c_sec), [])
            for d in range(D):
                for p in range(P):
                    if p == brk: continue
                    model.Add(sum(f_th[(ci, subi, d, p, fid)] for fid in facs_th) == x[(ci, subi, d, p)])
                    
            facs_lab = subj_section_lab_to_facs.get((sname, c_sec), [])
            for d in range(D):
                for p in range(P - 1):
                    if p == brk or (p + 1) == brk: continue
                    model.Add(sum(f_lab[(ci, subi, d, p, fid)] for fid in facs_lab) == lstart[(ci, subi, d, p)])

    # ---------- Demand constraints ----------
    for ci, c_info in enumerate(class_list):
        for subi in class_valid_subjects[ci]:
            subj = subj_list[subi]
            model.Add(sum(x[(ci, subi, d, p)] for d in range(D) for p in range(P) if p != brk) == subj.credit)
            model.Add(sum(lstart[(ci, subi, d, p)] for d in range(D) for p in range(P - 1) if p != brk and (p + 1) != brk) == subj.lab)

    # ---------- Section occupancy constraints ----------
    for ci in range(len(class_list)):
        for d in range(D):
            for p in range(P):
                if p == brk: continue
                occupancy = []
                for subi in class_valid_subjects[ci]:
                    occupancy.append(x[(ci, subi, d, p)])
                    if (ci, subi, d, p) in lstart:
                        occupancy.append(lstart[(ci, subi, d, p)])
                    if p > 0 and (ci, subi, d, p - 1) in lstart:
                        occupancy.append(lstart[(ci, subi, d, p - 1)])
                if occupancy:
                    model.Add(sum(occupancy) <= 1)

    # ---------- Faculty conflict constraints ----------
    for fid in range(F):
        for d in range(D):
            for p in range(P):
                if p == brk: continue
                terms = []
                for ci in range(len(class_list)):
                    for subi in class_valid_subjects[ci]:
                        if (ci, subi, d, p, fid) in f_th:
                            terms.append(f_th[(ci, subi, d, p, fid)])
                        if (ci, subi, d, p, fid) in f_lab:
                            terms.append(f_lab[(ci, subi, d, p, fid)])
                        if p > 0 and (ci, subi, d, p - 1, fid) in f_lab:
                            terms.append(f_lab[(ci, subi, d, p - 1, fid)])
                if terms:
                    model.Add(sum(terms) <= 1)

    # ---------- Room conflict constraints ----------
    for tr_name in payload.theoryRooms:
        for d in range(D):
            for p in range(P):
                if p == brk: continue
                classes_in_room = []
                for ci, c_info in enumerate(class_list):
                    c_sec = c_info[2]
                    for subi in class_valid_subjects[ci]:
                        sname = subj_list[subi].name
                        if theory_assignment_map.get((c_sec, sname)) == tr_name:
                            classes_in_room.append(x[(ci, subi, d, p)])
                if classes_in_room:
                    model.Add(sum(classes_in_room) <= 1)

    for lr_name in payload.labRooms:
        for d in range(D):
            for p in range(P):
                if p == brk: continue
                labs_in_room = []
                for ci, c_info in enumerate(class_list):
                    c_sec = c_info[2]
                    for subi in class_valid_subjects[ci]:
                        sname = subj_list[subi].name
                        if lab_assignment_map.get((c_sec, sname)) == lr_name:
                            if (ci, subi, d, p) in lstart:
                                labs_in_room.append(lstart[(ci, subi, d, p)])
                            if p > 0 and (ci, subi, d, p - 1) in lstart:
                                labs_in_room.append(lstart[(ci, subi, d, p - 1)])
                if labs_in_room:
                    model.Add(sum(labs_in_room) <= 1)

    # ---------- Objective: Minimize changes from previous schedule ----------
    # If a previous schedule is provided, we maximize the number of time slots that remain the same.
    objective_terms = []
    if payload.previousSchedule:
        for ci, c_info in enumerate(class_list):
            c_stream, c_sem, c_sec = c_info
            class_id_str = f"{c_stream}-Sem{c_sem}-{c_sec}"
            
            prev_class_sched = payload.previousSchedule.get(class_id_str)
            if prev_class_sched and "days" in prev_class_sched:
                for d, day_obj in enumerate(prev_class_sched["days"]):
                    if d >= D: continue
                    for p, period_obj in enumerate(day_obj.get("periods", [])):
                        if p >= P or p == brk: continue
                        if period_obj and not period_obj.get("break"):
                            subj_name = period_obj.get("subject")
                            is_lab = period_obj.get("isLab", False)
                            subi = subj_index.get(subj_name)
                            if subi is not None and subi in class_valid_subjects[ci]:
                                if not is_lab and (ci, subi, d, p) in x:
                                    objective_terms.append(x[(ci, subi, d, p)])
                                elif is_lab and period_obj.get("note") == "lab start" and (ci, subi, d, p) in lstart:
                                    objective_terms.append(lstart[(ci, subi, d, p)])
    if objective_terms:
        model.Maximize(sum(objective_terms))

    # ---------- Solve ----------
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 60.0
    solver.parameters.num_search_workers = 8

    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise HTTPException(status_code=500, detail="No feasible timetable found with given constraints. Try adjusting inputs.")

    # ---------- Build response schedule ----------
    schedules = {}
    days_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][:D]

    for ci, c_info in enumerate(class_list):
        c_stream, c_sem, c_sec = c_info
        class_id_str = f"{c_stream}-Sem{c_sem}-{c_sec}"
        schedules[class_id_str] = {"days": []}
        
        current_section_days = []
        for d, day_name in enumerate(days_names):
            day_periods = [None] * P
            for p in range(P):
                if p == brk:
                    day_periods[p] = {"break": True}
                    continue

                assigned_class = None

                for subi in class_valid_subjects[ci]:
                    sname = subj_list[subi].name
                    if (ci, subi, d, p) in x and solver.Value(x[(ci, subi, d, p)]) == 1:
                        room_assigned = theory_assignment_map.get((c_sec, sname))
                        facs_indices = subj_section_theory_to_facs.get((sname, c_sec), [])
                        fac_assigned = next((faculty_info[fid] for fid in facs_indices if solver.Value(f_th.get((ci, subi, d, p, fid), 0)) == 1), None)
                        assigned_class = {"section": class_id_str, "subject": sname, "isLab": False, "room": room_assigned, "faculty": fac_assigned}
                        break

                    if (ci, subi, d, p) in lstart and solver.Value(lstart[(ci, subi, d, p)]) == 1:
                        lr_assigned = lab_assignment_map.get((c_sec, sname))
                        facs_indices = subj_section_lab_to_facs.get((sname, c_sec), [])
                        fac_assigned = next((faculty_info[fid] for fid in facs_indices if solver.Value(f_lab.get((ci, subi, d, p, fid), 0)) == 1), None)
                        assigned_class = {"section": class_id_str, "subject": sname, "isLab": True, "room": lr_assigned, "faculty": fac_assigned, "note": "lab start"}
                        break

                    if p > 0 and (ci, subi, d, p - 1) in lstart and solver.Value(lstart[(ci, subi, d, p - 1)]) == 1:
                        lr_assigned = lab_assignment_map.get((c_sec, sname))
                        facs_indices = subj_section_lab_to_facs.get((sname, c_sec), [])
                        fac_assigned = next((faculty_info[fid] for fid in facs_indices if solver.Value(f_lab.get((ci, subi, d, p - 1, fid), 0)) == 1), None)
                        assigned_class = {"section": class_id_str, "subject": sname, "isLab": True, "room": lr_assigned, "faculty": fac_assigned, "note": "lab cont."}
                        break

                day_periods[p] = assigned_class
            current_section_days.append({"day": day_name, "periods": day_periods})
        schedules[class_id_str]["days"] = current_section_days

    return {
        "schedules": schedules,
        "periodsPerDay": P,
        "breakPeriod": brk + 1,
        "theoryRooms": payload.theoryRooms,
        "labRooms": payload.labRooms,
        "programs": payload.programs,
        "faculty": payload.faculty,
        "subjects": payload.subjects,
    }