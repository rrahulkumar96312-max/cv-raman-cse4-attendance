# C.V. Raman Polytechnic - 4th Sem CSE Attendance & Timetable Portal

A modern, high-agency web application designed for students, Class Representatives (CR), and faculty of **C.V. Raman Polytechnic, Bhubaneswar** for tracking, marking, and managing attendance and schedules according to the official **4th Semester Diploma CSE Timetable** (Room No.: 13 | w.e.f. 12.12.2026 to 17.04.2027).

---

## 🚀 Features

- **Daily Attendance Marking**:
  - Live weekday detection (Mon - Sat) and period highlights.
  - One-tap **Present**, **Absent**, or **No Class / Holiday** status.
  - Support for **Group 1 (GR1)**, **Group 2 (GR2)**, and **Group 3 (GR3)** lab rotations.
  - "Mark All Present" batch action with celebratory confetti.
- **75% SCTE&VT Bunk Planner & Compliance Advisor**:
  - Real-time calculation of **Safe Bunk Margin** (how many classes you can skip while remaining above 75%).
  - **Deficit Recovery Calculator** (consecutive classes needed to regain 75% attendance).
  - Quick subject steppers (`+` / `-`) for manual syncing.
  - Configurable target compliance (75%, 80%, 85%, 90%).
- **Interactive Master Timetable**:
  - Full-fidelity replica of the official C.V. Raman Polytechnic routine sheet.
  - Toggle between **Combined Master View** and **My Group View**.
  - Built-in print/export styling.
- **Class Representative (CR) / Faculty Roll Call**:
  - 30-student cohort roster with Odisha roll numbers (`F24045001` to `F24045030`).
  - Fast roll call screen (Present / Absent / Late) with live strength metrics.
  - **One-click CSV Register Export** for official college submission.
- **Subject & Faculty Directory**:
  - Complete curriculum cards with course codes, weekly loads, faculty in-charge, and assigned labs/rooms.

---

## 🏛️ Subjects & Faculty Mapping (4th Sem | W.E.F. 12.12.2026 to 17.04.2027)

| Code | Subject Name | Type | Credit | Faculty In-Charge | Venue |
|---|---|---|---|---|---|
| `CSEPC 202/TH1` | Operating Systems (OS) | Theory | 3 (3-0-0) | K S Mahanta (KSM) | Room RN-13 |
| `CSEPC 204/TH2` | Database Management Systems (DBMS) | Theory | 3 (3-0-0) | J Mahanta (JM) | Room RN-13 |
| `CSEPC 206/TH3` | Computer Networks (CN) | Theory | 3 (3-0-0) | A Das (AD) | Room RN-13 |
| `CSEPE 202/Th 4(C)` | Blockchain (BC) | Theory | 3 (3-0-0) | I A Hota (IAH) | Room RN-13 |
| `CSEPE 204/Th 5(C)` | Intelligent Computing (IC) | Theory | 3 (3-0-0) | S P Panda (SPP) | Room RN-13 |
| `AU 202` | Essence of Indian Knowledge and Tradition (EIKT) | Theory | 2 (2-0-0) | A U Satapathy (AUS) | Room RN-13 |
| `CSEPC 208/PR1` | Operating Systems Lab (OS LAB) | Practical | 4 (0-0-4) | K S Mahanta (KSM) & T Patra (TP) | ACL |
| `CSEPC 210/PR2` | Database Management Lab (DBMS LAB) | Practical | 4 (0-0-4) | J Mahanta (JM) & A P Singh (AP) | CCL |
| `CSEPC 212/PR3` | Computer Networks Lab (CN LAB) | Practical | 4 (0-0-4) | A Das (AD) & S K Dhani (SKD) | CCL |
| `PR 202/PR4` | Minor Project (MP) | Practical | 4 (0-0-4) | S P Panda (SPP) & A U Satapathy (AUS) | Room RN-13 |

---

## 🛠️ Tech Stack

- **Framework**: React 19 + Vite
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Animations**: Canvas-Confetti
- **Storage**: LocalStorage with automatic state persistence

---

## 📦 Setup & Development

```bash
# Clone the repository
git clone <your-repo-url>
cd cv-raman-cse4-attendance

# Install dependencies
npm install

# Start local development server
npm run dev

# Build for production
npm run build
```

---

## 📄 License

MIT License. Designed for C.V. Raman Polytechnic, Bhubaneswar.
