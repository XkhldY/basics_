const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

function ensureDirectoryExists(directoryPath) {
  if (!fs.existsSync(directoryPath)) {
    fs.mkdirSync(directoryPath, { recursive: true });
  }
}

ensureDirectoryExists(PUBLIC_DIR);
ensureDirectoryExists(DATA_DIR);

const COLLECTION_FILES = {
  jobs: path.join(DATA_DIR, 'jobs.json'),
  candidates: path.join(DATA_DIR, 'candidates.json'),
  applications: path.join(DATA_DIR, 'applications.json'),
  notes: path.join(DATA_DIR, 'notes.json'),
};

function initializeCollectionFiles() {
  Object.values(COLLECTION_FILES).forEach((filePath) => {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, '[]', 'utf-8');
    }
  });
}

initializeCollectionFiles();

function readCollection(collectionName) {
  const filePath = COLLECTION_FILES[collectionName];
  if (!filePath) throw new Error(`Unknown collection: ${collectionName}`);
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error(`Failed to read collection ${collectionName}:`, error);
    return [];
  }
}

function writeCollection(collectionName, items) {
  const filePath = COLLECTION_FILES[collectionName];
  if (!filePath) throw new Error(`Unknown collection: ${collectionName}`);
  const data = JSON.stringify(items, null, 2);
  fs.writeFileSync(filePath, data, 'utf-8');
}

function generateId(items) {
  const maxId = items.reduce((max, item) => (item.id > max ? item.id : max), 0);
  return maxId + 1;
}

function respondJson(res, statusCode, payload) {
  const data = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function respondText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function serveStaticFile(res, localPath) {
  try {
    const ext = path.extname(localPath).toLowerCase();
    const mime = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.ico': 'image/x-icon',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.svg': 'image/svg+xml; charset=utf-8',
    }[ext] || 'application/octet-stream';

    const data = fs.readFileSync(localPath);
    res.writeHead(200, { 'Content-Type': mime, 'Content-Length': data.length });
    res.end(data);
  } catch (error) {
    respondText(res, 404, 'Not Found');
  }
}

function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.connection.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        const parsed = JSON.parse(body);
        resolve(parsed);
      } catch (error) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function nowIso() {
  return new Date().toISOString();
}

function getPathSegments(pathname) {
  return pathname.split('/').filter(Boolean);
}

function handleJobs(req, res, segments) {
  const method = req.method;
  const items = readCollection('jobs');

  // /api/jobs
  if (segments.length === 2) {
    if (method === 'GET') {
      return respondJson(res, 200, items);
    }
    if (method === 'POST') {
      return parseRequestBody(req)
        .then((payload) => {
          const newItem = {
            id: generateId(items),
            title: String(payload.title || '').trim(),
            company: String(payload.company || '').trim(),
            location: String(payload.location || '').trim(),
            status: String(payload.status || 'open'),
            description: String(payload.description || '').trim(),
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
          if (!newItem.title) {
            return respondJson(res, 400, { error: 'title is required' });
          }
          items.push(newItem);
          writeCollection('jobs', items);
          return respondJson(res, 201, newItem);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
  }

  // /api/jobs/:id
  if (segments.length === 3) {
    const id = Number(segments[2]);
    const index = items.findIndex((j) => j.id === id);
    const found = index >= 0 ? items[index] : null;
    if (!found) {
      return respondJson(res, 404, { error: 'Job not found' });
    }

    if (method === 'GET') {
      return respondJson(res, 200, found);
    }
    if (method === 'PUT') {
      return parseRequestBody(req)
        .then((payload) => {
          const updated = {
            ...found,
            title: payload.title !== undefined ? String(payload.title) : found.title,
            company: payload.company !== undefined ? String(payload.company) : found.company,
            location: payload.location !== undefined ? String(payload.location) : found.location,
            status: payload.status !== undefined ? String(payload.status) : found.status,
            description: payload.description !== undefined ? String(payload.description) : found.description,
            updatedAt: nowIso(),
          };
          items[index] = updated;
          writeCollection('jobs', items);
          return respondJson(res, 200, updated);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
    if (method === 'DELETE') {
      items.splice(index, 1);
      writeCollection('jobs', items);
      return respondJson(res, 204, {});
    }
  }

  return respondJson(res, 405, { error: 'Method Not Allowed' });
}

function handleCandidates(req, res, segments) {
  const method = req.method;
  const items = readCollection('candidates');

  // /api/candidates
  if (segments.length === 2) {
    if (method === 'GET') {
      return respondJson(res, 200, items);
    }
    if (method === 'POST') {
      return parseRequestBody(req)
        .then((payload) => {
          const newItem = {
            id: generateId(items),
            firstName: String(payload.firstName || '').trim(),
            lastName: String(payload.lastName || '').trim(),
            email: String(payload.email || '').trim(),
            phone: String(payload.phone || '').trim(),
            skills: Array.isArray(payload.skills)
              ? payload.skills.map((s) => String(s))
              : String(payload.skills || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
            resumeUrl: String(payload.resumeUrl || '').trim(),
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
          if (!newItem.firstName || !newItem.lastName) {
            return respondJson(res, 400, { error: 'firstName and lastName are required' });
          }
          items.push(newItem);
          writeCollection('candidates', items);
          return respondJson(res, 201, newItem);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
  }

  // /api/candidates/:id
  if (segments.length === 3) {
    const id = Number(segments[2]);
    const index = items.findIndex((j) => j.id === id);
    const found = index >= 0 ? items[index] : null;
    if (!found) {
      return respondJson(res, 404, { error: 'Candidate not found' });
    }

    if (method === 'GET') {
      return respondJson(res, 200, found);
    }
    if (method === 'PUT') {
      return parseRequestBody(req)
        .then((payload) => {
          const updated = {
            ...found,
            firstName: payload.firstName !== undefined ? String(payload.firstName) : found.firstName,
            lastName: payload.lastName !== undefined ? String(payload.lastName) : found.lastName,
            email: payload.email !== undefined ? String(payload.email) : found.email,
            phone: payload.phone !== undefined ? String(payload.phone) : found.phone,
            skills: payload.skills !== undefined
              ? (Array.isArray(payload.skills)
                  ? payload.skills.map((s) => String(s))
                  : String(payload.skills || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean))
              : found.skills,
            resumeUrl: payload.resumeUrl !== undefined ? String(payload.resumeUrl) : found.resumeUrl,
            updatedAt: nowIso(),
          };
          items[index] = updated;
          writeCollection('candidates', items);
          return respondJson(res, 200, updated);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
    if (method === 'DELETE') {
      items.splice(index, 1);
      writeCollection('candidates', items);
      return respondJson(res, 204, {});
    }
  }

  return respondJson(res, 405, { error: 'Method Not Allowed' });
}

function handleApplications(req, res, segments) {
  const method = req.method;
  const items = readCollection('applications');
  const candidates = readCollection('candidates');
  const jobs = readCollection('jobs');

  // /api/applications
  if (segments.length === 2) {
    if (method === 'GET') {
      return respondJson(res, 200, items);
    }
    if (method === 'POST') {
      return parseRequestBody(req)
        .then((payload) => {
          const candidateId = Number(payload.candidateId);
          const jobId = Number(payload.jobId);
          const stage = String(payload.stage || 'applied');
          const source = String(payload.source || '').trim();
          if (!candidateId || !jobId) {
            return respondJson(res, 400, { error: 'candidateId and jobId are required' });
          }
          if (!candidates.find((c) => c.id === candidateId)) {
            return respondJson(res, 400, { error: 'candidateId does not exist' });
          }
          if (!jobs.find((j) => j.id === jobId)) {
            return respondJson(res, 400, { error: 'jobId does not exist' });
          }

          const newItem = {
            id: generateId(items),
            candidateId,
            jobId,
            stage,
            source,
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
          items.push(newItem);
          writeCollection('applications', items);
          return respondJson(res, 201, newItem);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
  }

  // /api/applications/:id
  if (segments.length === 3) {
    const id = Number(segments[2]);
    const index = items.findIndex((j) => j.id === id);
    const found = index >= 0 ? items[index] : null;
    if (!found) {
      return respondJson(res, 404, { error: 'Application not found' });
    }

    if (method === 'GET') {
      return respondJson(res, 200, found);
    }
    if (method === 'PUT') {
      return parseRequestBody(req)
        .then((payload) => {
          const updated = {
            ...found,
            candidateId: payload.candidateId !== undefined ? Number(payload.candidateId) : found.candidateId,
            jobId: payload.jobId !== undefined ? Number(payload.jobId) : found.jobId,
            stage: payload.stage !== undefined ? String(payload.stage) : found.stage,
            source: payload.source !== undefined ? String(payload.source) : found.source,
            updatedAt: nowIso(),
          };
          if (!candidates.find((c) => c.id === updated.candidateId)) {
            return respondJson(res, 400, { error: 'candidateId does not exist' });
          }
          if (!jobs.find((j) => j.id === updated.jobId)) {
            return respondJson(res, 400, { error: 'jobId does not exist' });
          }
          items[index] = updated;
          writeCollection('applications', items);
          return respondJson(res, 200, updated);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
    if (method === 'DELETE') {
      items.splice(index, 1);
      writeCollection('applications', items);
      return respondJson(res, 204, {});
    }
  }

  return respondJson(res, 405, { error: 'Method Not Allowed' });
}

function handleNotes(req, res, segments) {
  const method = req.method;
  const items = readCollection('notes');

  // /api/notes
  if (segments.length === 2) {
    if (method === 'GET') {
      return respondJson(res, 200, items);
    }
    if (method === 'POST') {
      return parseRequestBody(req)
        .then((payload) => {
          const subjectType = String(payload.subjectType || '').trim();
          const subjectId = Number(payload.subjectId);
          const author = String(payload.author || '').trim();
          const content = String(payload.content || '').trim();

          if (!subjectType || !subjectId || !content) {
            return respondJson(res, 400, { error: 'subjectType, subjectId, and content are required' });
          }

          const newItem = {
            id: generateId(items),
            subjectType,
            subjectId,
            author,
            content,
            createdAt: nowIso(),
          };
          items.push(newItem);
          writeCollection('notes', items);
          return respondJson(res, 201, newItem);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
  }

  // /api/notes/:id
  if (segments.length === 3) {
    const id = Number(segments[2]);
    const index = items.findIndex((j) => j.id === id);
    const found = index >= 0 ? items[index] : null;
    if (!found) {
      return respondJson(res, 404, { error: 'Note not found' });
    }

    if (method === 'GET') {
      return respondJson(res, 200, found);
    }
    if (method === 'PUT') {
      return parseRequestBody(req)
        .then((payload) => {
          const updated = {
            ...found,
            subjectType: payload.subjectType !== undefined ? String(payload.subjectType) : found.subjectType,
            subjectId: payload.subjectId !== undefined ? Number(payload.subjectId) : found.subjectId,
            author: payload.author !== undefined ? String(payload.author) : found.author,
            content: payload.content !== undefined ? String(payload.content) : found.content,
          };
          items[index] = updated;
          writeCollection('notes', items);
          return respondJson(res, 200, updated);
        })
        .catch((err) => respondJson(res, 400, { error: err.message }));
    }
    if (method === 'DELETE') {
      items.splice(index, 1);
      writeCollection('notes', items);
      return respondJson(res, 204, {});
    }
  }

  return respondJson(res, 405, { error: 'Method Not Allowed' });
}

function requestHandler(req, res) {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname || '/';
  const segments = getPathSegments(pathname);

  // API routes
  if (segments[0] === 'api') {
    // Standard headers for API responses
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    if (segments[1] === 'jobs') return handleJobs(req, res, segments);
    if (segments[1] === 'candidates') return handleCandidates(req, res, segments);
    if (segments[1] === 'applications') return handleApplications(req, res, segments);
    if (segments[1] === 'notes') return handleNotes(req, res, segments);
    return respondJson(res, 404, { error: 'Not Found' });
  }

  // Static assets
  if (pathname === '/' || pathname === '/index.html') {
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    return serveStaticFile(res, indexPath);
  }

  if (pathname === '/app.js') {
    return serveStaticFile(res, path.join(PUBLIC_DIR, 'app.js'));
  }
  if (pathname === '/styles.css') {
    return serveStaticFile(res, path.join(PUBLIC_DIR, 'styles.css'));
  }
  if (pathname === '/favicon.ico') {
    const favPath = path.join(PUBLIC_DIR, 'favicon.ico');
    if (fs.existsSync(favPath)) {
      return serveStaticFile(res, favPath);
    }
    return respondText(res, 204, '');
  }

  return respondText(res, 404, 'Not Found');
}

const server = http.createServer(requestHandler);

server.listen(PORT, () => {
  console.log(`ATS server running at http://localhost:${PORT}`);
});