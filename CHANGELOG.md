# Changelog

## 1.0.0

Initial public release.

- Local SQLite storage (sql.js) — time entries, clients, projects, and invoices on your machine
- Manual timer with workspace → client/project auto-tagging
- Manual time entry add/edit/delete
- Client and project management (Customer ID, billing address, hourly rates)
- Invoice generation with selectable date range (previous/current week presets or custom range)
- Preview webview to include/exclude lines before PDF generation
- PDF invoices with professional consulting layout; optional company logo
- **Edit Company Settings** and fictional example issuer defaults (Acme Consulting LLC)
- Optional copy of PDFs to a configured export folder
- Cross-machine sync via VS Code Settings Sync (`timeTracker.sync.enabled`, **Sync Now**)
- Snapshots clients, projects, entries, and invoice metadata (not PDF files)
- SOLID-oriented architecture (ports, application services, infrastructure adapters)
- Activity bar and Explorer tree views; marketplace icon (`src/images/kdcllc-icon.png`)
