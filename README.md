# BUU Dashboard — legal operations prototype

Independent prototype for management review. All bundled records are fictional, and dates describe a simulated Q1 2027. This is **not an official MyIPO system**. Do not use this public site for confidential, personal or operational case data. The public GitHub repository contains code and synthetic demonstration data only. User-entered data is processed and stored in that browser's localStorage; no central database, login, tracking scripts or Cloud MyIPO integration is supplied. Local storage is not secure enough for confidential documents.

## Quick start
1. Open the Pages site. Select Ringkasan or Daftar kerja.
2. Filter by received cohort, report date, division, category, officer. Q1 2027/March 31 is a simulated snapshot.
3. Add a fictional case. Record reference, title, category, division, assigned officer, received date, initial owner. Use status 'buu' only when the case is in BUU's hands; use waiting status if documents are incomplete. Click Buka on a case to record a date, a new responsible stage and reason. Multiple waiting periods are supported. A finished record cannot be reopened in this prototype. To correct historical dates, export JSON/full CSV, edit the relevant record and re-import after validation.
4. Under Import & eksport download the Excel-compatible CSV template. Use UTF-8 CSV, YYYY-MM-DD. You can paste Excel columns (TSV), select multiple CSV, TSV or exported JSON files and preview. Unique reference identifies each record; a matching reference replaces the entire record, including history, only after explicit confirmation. Duplicate IDs inside one batch are rejected. Export a backup first. The easy template supports a first incomplete submission and one return-to-Operations/resubmission cycle; repeated status transfers are entered in the registry or in the full CSV events column (JSON).
5. Save and export CSV or JSON. Print the currently visible summary or filtered register. To start a new dataset, first export a backup, then select the empty-set option. All state remains on that one browser/device. Clearing browser data removes saved records.

## KPI definitions
- Received: cases received in selected cohort, no later than report date. Completed: cases in that cohort completed by report date. Active = received minus completed.
- Duration is the difference in date (end exclusive). Calendar days by default; optional Mon–Fri excludes weekends only, **not Malaysian public holidays**. Each interval is assigned to the recorded owner, BUU / Operations / Procurement / Other. Total = sum; waiting outside BUU is counted in total but excluded from BUU SLA.
- SLA: completed cases whose BUU days are <= configurable target / completed cases. Active overdue cases counted independently, including cases currently waiting elsewhere if BUU already exceeded its target. Average BUU and total are among completed cases only. No claim that waiting automatically equals negligence; require documentary evidence and consider complexity.
- Annual target uses all cases completed during the report year (including carryovers), not only the filtered cohort. Quality and SST early-referral metrics are manually recorded indicators; they do not prove legal compliance.
- Demo defaults: 14 calendar days, 90% timeliness, 200 annual completions. **Proposed settings only, not official approved KPIs.** Configure under KPI & kaedah.

## Secure production roadmap (ICT approval needed)
1. Adopt common record ID and standard metadata, event log, and evidence pointers (no sensitive text in analysis extracts).
2. Use approved MyIPO Cloud or internal database as the single authoritative source. Prefer updating one shared register rather than mining individual PCs; if needed, ingest approved structured spreadsheets from an allowed folder via scheduled ICT-managed job, with validation, deduplication and reconciliation.
3. Host internally with SSO, role-based access (PUU submit/edit own cases; managers review and report; ICT admin), encryption, backups, audit trail of every event, retention rules, and access logging. Restrict exports by role. Implement server-side validations and real business-day/holiday calendar, SLA variations, supervisor corrections/reopen workflow, read-only KP/KPI dashboard and notification reminders.
4. Confirm target, scope, pause reasons and rules with BUU management; validate data completeness and accuracy before using for performance evaluations.

## Development
Static HTML, CSS and JS; no build, packages or external scripts. Serve the root directory locally or with GitHub Pages (Settings > Pages > Deploy from a branch > main > / root). Run `node test.js` to verify date arithmetic, waiting intervals, cohort metrics and CSV/JSON import tests. 
