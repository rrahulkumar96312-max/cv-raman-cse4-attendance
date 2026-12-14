// C.V. Raman Polytechnic, Bhubaneswar
// Time table 4th Semester Diploma | Room No.: 13 | W.E.F. 12.12.2026 to 17.04.2027

export const COLLEGE_INFO = {
  name: "C.V. Raman Polytechnic",
  city: "Bhubaneswar, Odisha",
  department: "Department of Computer Science & Engineering",
  semester: "4th Semester CSE",
  session: "Dec 2026 - Apr 2027",
  wef: "12.12.2026 to 17.04.2027",
  approvedDate: "11/12/2026",
  defaultRoom: "RN-13",
  minAttendancePercent: 75,
};

export const LAB_GROUPS = ["GR1", "GR2", "GR3"];

export const TIME_SLOTS = [
  { id: "slot-1", label: "10:00 - 11:00", start: "10:00", end: "11:00", isBreak: false },
  { id: "slot-2", label: "11:00 - 12:00", start: "11:00", end: "12:00", isBreak: false },
  { id: "slot-3", label: "12:00 - 01:00", start: "12:00", end: "13:00", isBreak: false },
  { id: "slot-break", label: "01:00 - 02:00", start: "13:00", end: "14:00", isBreak: true, title: "BREAK" },
  { id: "slot-4", label: "02:00 - 03:00", start: "14:00", end: "15:00", isBreak: false },
  { id: "slot-5", label: "03:00 - 04:00", start: "15:00", end: "16:00", isBreak: false },
  { id: "slot-6", label: "04:00 - 05:00", start: "16:00", end: "17:00", isBreak: false },
];

export const SUBJECTS = {
  // Theory Subjects
  "CSEPC-202": {
    code: "CSEPC 202/TH1",
    name: "Operating Systems",
    short: "OS",
    type: "Theory",
    credit: "3 (3-0-0)",
    periodsPerWeek: 3,
    totalHours: 45,
    faculty: "K S Mahanta",
    facultyShort: "KSM",
    contact: "7008983087",
    email: "k.mahanta@cvrp.edu.in",
    room: "RN-13",
    color: "from-sky-500/20 to-sky-600/10 border-sky-500/40 text-sky-400",
    badgeColor: "bg-sky-500/10 text-sky-400 border-sky-500/30",
    accentHex: "#0284c7"
  },
  "CSEPC-204": {
    code: "CSEPC 204/TH2",
    name: "Database Management Systems",
    short: "DBMS",
    type: "Theory",
    credit: "3 (3-0-0)",
    periodsPerWeek: 3,
    totalHours: 45,
    faculty: "J Mahanta",
    facultyShort: "JM",
    contact: "9861833559",
    email: "jagadish.mahanta@cvrp.edu.in",
    room: "RN-13",
    color: "from-amber-500/20 to-amber-600/10 border-amber-500/40 text-amber-400",
    badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    accentHex: "#d97706"
  },
  "CSEPC-206": {
    code: "CSEPC 206/TH3",
    name: "Computer Networks",
    short: "CN",
    type: "Theory",
    credit: "3 (3-0-0)",
    periodsPerWeek: 3,
    totalHours: 45,
    faculty: "A Das",
    facultyShort: "AD",
    contact: "9861804666",
    email: "amardeep@cvrp.edu.in",
    room: "RN-13",
    color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/40 text-emerald-400",
    badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    accentHex: "#059669"
  },
  "CSEPE-202": {
    code: "CSEPE 202/Th 4(C)",
    name: "Blockchain",
    short: "BC",
    type: "Theory",
    credit: "3 (3-0-0)",
    periodsPerWeek: 3,
    totalHours: 45,
    faculty: "I A Hota",
    facultyShort: "IAH",
    contact: "7894311152",
    email: "ipsitaankita.hota@cvrp.edu.in",
    room: "RN-13",
    color: "from-indigo-500/20 to-indigo-600/10 border-indigo-500/40 text-indigo-400",
    badgeColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/30",
    accentHex: "#6366f1"
  },
  "CSEPE-204": {
    code: "CSEPE 204/Th 5(C)",
    name: "Intelligent Computing",
    short: "IC",
    type: "Theory",
    credit: "3 (3-0-0)",
    periodsPerWeek: 3,
    totalHours: 45,
    faculty: "S P Panda",
    facultyShort: "SPP",
    contact: "6371417088",
    email: "sambhu.prasad.panda@gmail.com",
    room: "RN-13",
    color: "from-violet-500/20 to-violet-600/10 border-violet-500/40 text-violet-400",
    badgeColor: "bg-violet-500/10 text-violet-400 border-violet-500/30",
    accentHex: "#7c3aed"
  },
  "AU-202": {
    code: "AU 202",
    name: "Essence of Indian Knowledge and Tradition",
    short: "EIKT",
    type: "Theory",
    credit: "2 (2-0-0)",
    periodsPerWeek: 2,
    totalHours: 30,
    faculty: "A U Satapathy",
    facultyShort: "AUS",
    contact: "9348140747",
    email: "anupam.satapathy@cvrp.edu.in",
    room: "RN-13",
    color: "from-lime-500/20 to-lime-600/10 border-lime-500/40 text-lime-400",
    badgeColor: "bg-lime-500/10 text-lime-400 border-lime-500/30",
    accentHex: "#65a30d"
  },

  // Practical Labs & Minor Project (4 Periods each)
  "CSEPC-208": {
    code: "CSEPC 208/PR1",
    name: "Operating Systems Lab",
    short: "OS LAB",
    type: "Practical",
    credit: "4 (0-0-4)",
    periodsPerWeek: 4,
    totalHours: 60,
    faculty: "K S Mahanta (KSM) & T Patra (TP)",
    facultyShort: "KSM, TP",
    contact: "7008983087 & 7847887397",
    email: "k.mahanta@cvrp.edu.in",
    room: "ACL",
    color: "from-cyan-500/20 to-cyan-600/10 border-cyan-500/40 text-cyan-400",
    badgeColor: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    accentHex: "#0891b2"
  },
  "CSEPC-210": {
    code: "CSEPC 210/PR2",
    name: "Database Management Lab",
    short: "DBMS LAB",
    type: "Practical",
    credit: "4 (0-0-4)",
    periodsPerWeek: 4,
    totalHours: 60,
    faculty: "J Mahanta (JM) & A P Singh (AP)",
    facultyShort: "JM, AP",
    contact: "9861833559 & 7894192197",
    email: "jagadish.mahanta@cvrp.edu.in",
    room: "CCL",
    color: "from-orange-500/20 to-orange-600/10 border-orange-500/40 text-orange-400",
    badgeColor: "bg-orange-500/10 text-orange-400 border-orange-500/30",
    accentHex: "#ea580c"
  },
  "CSEPC-212": {
    code: "CSEPC 212/PR3",
    name: "Computer Networks Lab",
    short: "CN LAB",
    type: "Practical",
    credit: "4 (0-0-4)",
    periodsPerWeek: 4,
    totalHours: 60,
    faculty: "A Das (AD) & S K Dhani (SKD)",
    facultyShort: "AD, SKD",
    contact: "9861804666 & 9658919442",
    email: "amardeep@cvrp.edu.in",
    room: "CCL",
    color: "from-teal-500/20 to-teal-600/10 border-teal-500/40 text-teal-400",
    badgeColor: "bg-teal-500/10 text-teal-400 border-teal-500/30",
    accentHex: "#0d9488"
  },
  "PR-202": {
    code: "PR 202/PR4",
    name: "Minor Project",
    short: "MP",
    type: "Practical",
    credit: "4 (0-0-4)",
    periodsPerWeek: 4,
    totalHours: 60,
    faculty: "S P Panda (SPP) & A U Satapathy (AUS)",
    facultyShort: "SPP, AUS",
    contact: "6371417088 & 9348140747",
    email: "sambhu.prasad.panda@gmail.com",
    room: "RN-13",
    color: "from-rose-500/20 to-rose-600/10 border-rose-500/40 text-rose-400",
    badgeColor: "bg-rose-500/10 text-rose-400 border-rose-500/30",
    accentHex: "#e11d48"
  },
};

// Helper for 3-group lab block definitions
const createLabSplit = (slotIndex, time, gr1Key, gr2Key, gr3Key) => {
  const labMeta = {
    "CSEPC-208": { subjectKey: "CSEPC-208", name: "OS LAB", faculty: "KSM, TP", room: "ACL" },
    "CSEPC-210": { subjectKey: "CSEPC-210", name: "DBMS LAB", faculty: "JM, AP", room: "CCL" },
    "CSEPC-212": { subjectKey: "CSEPC-212", name: "N/W LAB", faculty: "AD, SKD", room: "CCL" },
  };
  return {
    slotIndex,
    time,
    durationHours: 2,
    type: "lab_split",
    gr1: labMeta[gr1Key],
    gr2: labMeta[gr2Key],
    gr3: labMeta[gr3Key],
  };
};

// Weekly Timetable Grid (4th Semester Diploma CSE, W.E.F. 12.12.2026 to 17.04.2027)
// Note: MON-THU 11:00-01:00 and FRI-SAT 10:00-12:00 are 2-hour 3-group lab blocks.
// THU 03:00-05:00 is a 2-hour Minor Project block.
export const WEEKLY_TIMETABLE = {
  MON: {
    name: "Monday",
    fullDay: "Monday",
    periods: [
      {
        slotIndex: 0,
        time: "10:00 - 11:00",
        type: "theory",
        subjectKey: "CSEPE-202", // BC (IAH) RN-13
        room: "RN-13",
        faculty: "IAH"
      },
      // 11:00 - 01:00: OS LAB GR1 / DBMS LAB GR2 / N/W LAB GR3
      createLabSplit(1, "11:00 - 01:00", "CSEPC-208", "CSEPC-210", "CSEPC-212"),
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "CSEPC-202", // OS (KSM) RN-13
        room: "RN-13",
        faculty: "KSM"
      },
      {
        slotIndex: 5,
        time: "03:00 - 04:00",
        type: "theory",
        subjectKey: "AU-202", // EIKT (AUS) RN-13
        room: "RN-13",
        faculty: "AUS"
      },
      {
        slotIndex: 6,
        time: "04:00 - 05:00",
        type: "theory",
        subjectKey: "CSEPC-204", // DBMS (JM) RN-13
        room: "RN-13",
        faculty: "JM"
      }
    ]
  },
  TUE: {
    name: "Tuesday",
    fullDay: "Tuesday",
    periods: [
      {
        slotIndex: 0,
        time: "10:00 - 11:00",
        type: "theory",
        subjectKey: "CSEPC-204", // DBMS (JM) RN-13
        room: "RN-13",
        faculty: "JM"
      },
      // 11:00 - 01:00: OS LAB GR3 / DBMS LAB GR1 / N/W LAB GR2
      createLabSplit(1, "11:00 - 01:00", "CSEPC-210", "CSEPC-212", "CSEPC-208"),
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "AU-202", // EIKT (AUS) RN-13
        room: "RN-13",
        faculty: "AUS"
      },
      {
        slotIndex: 5,
        time: "03:00 - 04:00",
        type: "theory",
        subjectKey: "CSEPC-202", // OS (KSM) RN-13
        room: "RN-13",
        faculty: "KSM"
      },
      {
        slotIndex: 6,
        time: "04:00 - 05:00",
        type: "theory",
        subjectKey: "PR-202", // MP (AUS, SKD) RN-13
        room: "RN-13",
        faculty: "AUS, SKD"
      }
    ]
  },
  WED: {
    name: "Wednesday",
    fullDay: "Wednesday",
    periods: [
      {
        slotIndex: 0,
        time: "10:00 - 11:00",
        type: "theory",
        subjectKey: "CSEPE-204", // IC (SPP) RN-13
        room: "RN-13",
        faculty: "SPP"
      },
      // 11:00 - 01:00: OS LAB GR1 / DBMS LAB GR2 / N/W LAB GR3
      createLabSplit(1, "11:00 - 01:00", "CSEPC-208", "CSEPC-210", "CSEPC-212"),
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "CSEPC-206", // CN (AD) RN-13
        room: "RN-13",
        faculty: "AD"
      },
      {
        slotIndex: 5,
        time: "03:00 - 04:00",
        type: "special",
        title: "CLASS TEST",
        room: "RN-13",
        faculty: "Department"
      },
      {
        slotIndex: 6,
        time: "04:00 - 05:00",
        type: "special",
        title: "NPTEL CLASS",
        room: "RN-13",
        faculty: "KSM"
      }
    ]
  },
  THU: {
    name: "Thursday",
    fullDay: "Thursday",
    periods: [
      {
        slotIndex: 0,
        time: "10:00 - 11:00",
        type: "theory",
        subjectKey: "CSEPE-204", // IC (SPP) RN-13
        room: "RN-13",
        faculty: "SPP"
      },
      // 11:00 - 01:00: OS LAB GR3 / DBMS LAB GR1 / N/W LAB GR2
      createLabSplit(1, "11:00 - 01:00", "CSEPC-210", "CSEPC-212", "CSEPC-208"),
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "CSEPE-202", // BC (IAH) RN-13
        room: "RN-13",
        faculty: "IAH"
      },
      {
        slotIndex: 5,
        time: "03:00 - 05:00",
        durationHours: 2,
        type: "theory",
        subjectKey: "PR-202", // MINOR PROJECT (SPP, AP) RN-13
        room: "RN-13",
        faculty: "SPP, AP"
      }
    ]
  },
  FRI: {
    name: "Friday",
    fullDay: "Friday",
    periods: [
      // 10:00 - 12:00: OS LAB GR2 / DBMS LAB GR3 / N/W LAB GR1
      createLabSplit(0, "10:00 - 12:00", "CSEPC-212", "CSEPC-208", "CSEPC-210"),
      {
        slotIndex: 2,
        time: "12:00 - 01:00",
        type: "theory",
        subjectKey: "CSEPE-204", // IC (SPP) RN-13
        room: "RN-13",
        faculty: "SPP"
      },
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "CSEPE-202", // BC (IAH) RN-13
        room: "RN-13",
        faculty: "IAH"
      },
      {
        slotIndex: 5,
        time: "03:00 - 04:00",
        type: "theory",
        subjectKey: "CSEPC-206", // CN (AD) RN-13
        room: "RN-13",
        faculty: "AD"
      },
      {
        slotIndex: 6,
        time: "04:00 - 05:00",
        type: "theory",
        subjectKey: "PR-202", // MP (SPP, SKD) RN-13
        room: "RN-13",
        faculty: "SPP, SKD"
      }
    ]
  },
  SAT: {
    name: "Saturday",
    fullDay: "Saturday",
    periods: [
      // 10:00 - 12:00: OS LAB GR2 / DBMS LAB GR3 / N/W LAB GR1
      createLabSplit(0, "10:00 - 12:00", "CSEPC-212", "CSEPC-208", "CSEPC-210"),
      {
        slotIndex: 2,
        time: "12:00 - 01:00",
        type: "theory",
        subjectKey: "CSEPC-202", // OS (KSM) RN-13
        room: "RN-13",
        faculty: "KSM"
      },
      {
        slotIndex: 3,
        time: "01:00 - 02:00",
        type: "break",
        title: "BREAK"
      },
      {
        slotIndex: 4,
        time: "02:00 - 03:00",
        type: "theory",
        subjectKey: "CSEPC-206", // CN (AD) RN-13
        room: "RN-13",
        faculty: "AD"
      },
      {
        slotIndex: 5,
        time: "03:00 - 04:00",
        type: "theory",
        subjectKey: "CSEPC-204", // DBMS (JM) RN-13
        room: "RN-13",
        faculty: "JM"
      },
      {
        slotIndex: 6,
        time: "04:00 - 05:00",
        type: "special",
        title: "TECHNICAL ABILITY",
        room: "RN-13",
        faculty: "KSM"
      }
    ]
  }
};

// Realistic student cohort for C.V. Raman Polytechnic CSE 4th Semester
export const INITIAL_STUDENTS = [
  { roll: "F24045001", name: "Abhilash Mohanty", group: "GR1" },
  { roll: "F24045002", name: "Ananya Priyadarshini Dash", group: "GR1" },
  { roll: "F24045003", name: "Ayush Kumar Sahoo", group: "GR1" },
  { roll: "F24045004", name: "Bishal Patnaik", group: "GR1" },
  { roll: "F24045005", name: "Debabrata Nayak", group: "GR1" },
  { roll: "F24045006", name: "Ipsita Tripathy", group: "GR1" },
  { roll: "F24045007", name: "Jyoti Ranjan Barik", group: "GR1" },
  { roll: "F24045008", name: "Kunal Pradhan", group: "GR1" },
  { roll: "F24045009", name: "Manas Ranjan Rout", group: "GR1" },
  { roll: "F24045010", name: "Om Prakash Swain", group: "GR1" },
  { roll: "F24045011", name: "Pooja Mohapatra", group: "GR2" },
  { roll: "F24045012", name: "Pritam Jena", group: "GR2" },
  { roll: "F24045013", name: "Rakesh Kumar Behera", group: "GR2" },
  { roll: "F24045014", name: "Rudra Narayan Mishra", group: "GR2" },
  { roll: "F24045015", name: "Sagarika Sethi", group: "GR2" },
  { roll: "F24045016", name: "Sameer Panda", group: "GR2" },
  { roll: "F24045017", name: "Sandhya Rani Biswal", group: "GR2" },
  { roll: "F24045018", name: "Satya Prakash Das", group: "GR2" },
  { roll: "F24045019", name: "Shibani Parida", group: "GR2" },
  { roll: "F24045020", name: "Smruti Ranjan Padhi", group: "GR2" },
  { roll: "F24045021", name: "Soubhagya Nayak", group: "GR3" },
  { roll: "F24045022", name: "Subhankar Mahapatra", group: "GR3" },
  { roll: "F24045023", name: "Suchismita Mohanty", group: "GR3" },
  { roll: "F24045024", name: "Sujeet Kumar Tarai", group: "GR3" },
  { roll: "F24045025", name: "Suraj Kumar Mallik", group: "GR3" },
  { roll: "F24045026", name: "Swagatika Dhal", group: "GR3" },
  { roll: "F24045027", name: "Tanmay Kar", group: "GR3" },
  { roll: "F24045028", name: "Tushar Kanta Samal", group: "GR3" },
  { roll: "F24045029", name: "Umakanta Sahu", group: "GR3" },
  { roll: "F24045030", name: "Vikash Kumar Nayak", group: "GR3" },
];

// Fresh clean initial baseline for a new user (4th Semester CSE)
export const DEFAULT_PERSONAL_STATS = {
  "CSEPC-202": { attended: 0, total: 0 },
  "CSEPC-204": { attended: 0, total: 0 },
  "CSEPC-206": { attended: 0, total: 0 },
  "CSEPE-202": { attended: 0, total: 0 },
  "CSEPE-204": { attended: 0, total: 0 },
  "AU-202": { attended: 0, total: 0 },
  "CSEPC-208": { attended: 0, total: 0 },
  "CSEPC-210": { attended: 0, total: 0 },
  "CSEPC-212": { attended: 0, total: 0 },
  "PR-202": { attended: 0, total: 0 },
};
