# Standalone HTML edition

`ASHP-Competency-App.html` is the whole app in one file: all chapters, slide decks, quizzes, scoring, subscriber and admin logins, and a downloadable PDF progress report. Open it in any modern browser; no server or internet is needed.

- Admin sign-in: open the **Admin sign-in** tab and enter the admin password only (default `99231`; it can be changed under Password).
- Only the admin grants access: after signing in, the admin adds each subscriber (or pastes a list) and the app generates a personal access key for each one. The admin also sets each subscriber's password, and the app downloads a signed **login file** for that person (bulk registration downloads a CSV of passwords and keys). On any computer the subscriber clicks **Load my login file** and enters their password; after that, email and password work in that browser. There is no self sign-up.
- Admin creates subscriber accounts (one at a time or bulk paste), certifies checklists, views the staff × chapter report (CSV) and each subscriber's PDF progress report.
- Subscribers read slides, take the quiz for every chapter, review answers, and download their own progress report as PDF.
- **Personal access keys:** the admin issues each subscriber a key under Users (admins use email and password). A key works on any computer that has this HTML file. Keys can expire, be regenerated or be revoked, and all keys can be exported as CSV.
- **Complete chapters:** all 40 chapter PDFs from this repository, shown page by page in a read-only viewer with a name watermark. Download, print, copy and right-click are switched off.
- **Save & resume:** subscribers save a progress file at any time (attempts, slide position, unfinished quiz answers) and load it later, on any browser, to continue from that point. The admin imports these files to update reports. Edited files are rejected.
- Limits: this is a file that runs in the browser, so keys and the read-only viewer discourage misuse but are not strong security. A determined user can still screenshot pages or inspect the file.
- Data is stored in that browser's local storage only. Use Admin › Settings › Download backup / Restore backup to move or protect it. For many staff on different computers, deploy the server version in the repo root instead.

`src/app.js` is the application code. `build.py` assembles the HTML from it, the packed content, the chapter PDFs, jsPDF 2, jspdf-autotable 3 and pdf.js 3 (legacy build).

AIONESOL | Ask Your Pharmacist
