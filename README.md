# Competence Assessment Tools for Health-System Pharmacies — Staff Learning App

A web application for **pharmacy staff only** that turns the ASHP *Competence Assessment Tools for Health-System Pharmacies* chapters in this repository into an LMS-style training and assessment program:

- **Reading material as slide presentations** for every chapter (learning objectives, study guide, and the competence checklist), with the full study-guide text available as slide notes.
- **Quizzes** built from each chapter's written test and answer key, with automatic scoring, a pass mark, per-module and overall scores, and full attempt history.
- **Staff (subscriber) login** with a personal dashboard, progress tracking and answer review.
- **Admin section**: manage users (single or bulk CSV import, password reset, deactivate), manage modules and questions, certify the "Knowledge and Skills" competence checklist for each staff member, staff × module report with CSV export, and global settings.

> AIONESOL | Ask Your Pharmacist
> Shaikh Hussam Lateef — BS-Pharm, PharmD, MSc Pharmacotherapy & Medicines Management · Chief Pharmacist, Department of Pharmacy Services, Tabba Heart Institute, Karachi

## Screenshots

| Staff dashboard | Slides with study-guide notes |
|---|---|
| ![](docs/screenshots/staff-dashboard.png) | ![](docs/screenshots/slides.png) |
| **Quiz** | **Result and answer review** |
| ![](docs/screenshots/quiz.png) | ![](docs/screenshots/result.png) |

## Content

`content/modules.json` is generated from the chapter PDFs in the repository root by `tools/extract_content.py`. Nothing clinical is written by hand: slides, checklists, questions, options, answers and explanations all come from the PDFs.

| | |
|---|---|
| Modules | 33 (chapters 1–2, 10–11, 13–41; chapter 9 orientation form and the chapter 12 fragment are left out) |
| Slides | 764 across all modules |
| Scored questions | 492 across **all 33 modules** (every chapter has a scored quiz): 388 from the book's written tests (353 multiple choice, 10 true/false, 25 single-value calculations) plus 104 supplementary multiple-choice questions |
| Self-review questions | 120 short-answer items shown with the model answer, not scored |
| Left out | Questions the answer key marks as facility-specific |

**Supplementary questions** (`content/supplementary_questions.json`) cover chapters whose written test had few or no scorable items (chapters 1, 2, 14–19, 32, 33, 39, 41). Each correct answer is taken from that chapter's study guide, competence checklist or answer key, and the result page cites the source. They are labelled "Supplementary" in Admin → Modules → Questions and can be edited or hidden there.

One typo in the source is corrected: chapter 18, question 2, option d is printed as "a and d" and is shown as "a and b" to match the answer key.

Facility placeholders in the book such as "(insert name of facility)" are replaced with the facility name from Settings; other placeholders such as "(insert location)" are highlighted as **local policy** so staff follow the department's own procedures.

Chapter 26 (Oncology Patients) is only partly present in the repository (test pages 318–319 and the answer key), so its quiz has the 9 scorable questions from those pages and there are no slides. Add the missing pages and re-run the extractor to complete it.

To regenerate content after adding or replacing PDFs:

```bash
pip install pymupdf
python3 tools/extract_content.py
```

Then use **Admin → Modules → Refresh content** (or start the server with `REIMPORT_CONTENT=1`). Refreshing keeps staff results, pass marks, module visibility, and any custom or edited questions.

## Scoring

- Auto-scored: multiple choice, true/false, and calculations with one numeric answer (accepted within ±2% of the answer key).
- Module score = correct scored answers ÷ scored questions × 100.
- Pass when score ≥ pass mark. Default **75%** (the book's example), configurable globally and per module.
- A staff member's module result is their best attempt; all attempts are kept.
- Overall score = average of best scores across attempted modules. Completion = modules passed ÷ modules with a quiz.
- Optional: questions per quiz (random selection), shuffling (case-study groups stay together), attempt limit, and whether staff see correct answers after submitting.
- Competence checklist: an admin marks each Knowledge and Skills item Yes/No; the result is "Competent" only when all items are Yes.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm start            # http://localhost:3000
```

On first start the app creates the database in `./data/` and an admin account:

- Email `admin@pharmacy.local`, password `ChangeMe!2026` (you must change it at first sign-in), or
- set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first start to choose your own.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000) |
| `DATA_DIR` | Folder for the SQLite database (default `./data`) |
| `SESSION_SECRET` | Long random string; required in production so sign-ins survive restarts |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | First admin account (only used when no admin exists) |
| `REIMPORT_CONTENT=1` | Refresh modules/questions from `content/modules.json` at start-up |
| `NODE_ENV=production` | Secure (HTTPS-only) cookies |

Run the tests with `npm test`.

## Deploy

- **Docker**: `docker build -t ashp-lms . && docker run -p 3000:3000 -v ashp-data:/data -e SESSION_SECRET=change-me ashp-lms`
- **Render**: New → Blueprint → select this repository. `render.yaml` provisions the service, a persistent disk for the database and a generated `SESSION_SECRET`; set `ADMIN_EMAIL`/`ADMIN_PASSWORD` in the dashboard.
- Any Node host with a persistent disk works (`npm ci --omit=dev && npm start`). Serve it over HTTPS.

## Stack

Node.js + Express, server-rendered EJS views, SQLite (better-sqlite3) for users, results, sessions and content, bcrypt password hashing, CSRF protection on every form, and login throttling. No external services.

## Note on the source material

The chapter PDFs are copyrighted ASHP material. Keep this repository and the deployed app restricted to your pharmacy staff.
