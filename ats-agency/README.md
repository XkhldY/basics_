# ATS Agency (Zero-dependency Node.js)

A minimal Applicant Tracking System for a recruitment agency. Runs with Node.js core modules only. Stores data in JSON files in `data/`.

## Features
- Jobs CRUD
- Candidates CRUD
- Applications CRUD (links candidate <-> job, stages)
- Notes CRUD (attach notes to any entity)
- Simple SPA frontend

## Run

```bash
node server.js
```

Then open `http://localhost:3000`.

## API
- `GET/POST /api/jobs`, `GET/PUT/DELETE /api/jobs/:id`
- `GET/POST /api/candidates`, `GET/PUT/DELETE /api/candidates/:id`
- `GET/POST /api/applications`, `GET/PUT/DELETE /api/applications/:id`
- `GET/POST /api/notes`, `GET/PUT/DELETE /api/notes/:id`

Data persists under `data/`.