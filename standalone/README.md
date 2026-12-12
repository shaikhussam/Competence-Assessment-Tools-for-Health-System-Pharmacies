# Standalone HTML edition

`ASHP-Competency-App.html` is the whole app in one file: all chapters, slide decks, quizzes, scoring, subscriber and admin logins, and a downloadable PDF progress report. Open it in any modern browser; no server or internet is needed.

- First sign-in: `admin@pharmacy.local` / `ChangeMe!2026` (you must set a new password).
- Admin creates subscriber accounts (one at a time or bulk paste), certifies checklists, views the staff × chapter report (CSV) and each subscriber's PDF progress report.
- Subscribers read slides, take the quiz for every chapter, review answers, and download their own progress report as PDF.
- Data is stored in that browser's local storage only. Use Admin › Settings › Download backup / Restore backup to move or protect it. For many staff on different computers, deploy the server version in the repo root instead.

`src/app.js` is the application code embedded in the HTML (with the content from `content/modules.json`, jsPDF 2 and jspdf-autotable 3).

AIONESOL | Ask Your Pharmacist
