const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'estagiario.db');

let db = null;

async function initDatabase() {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      video_id TEXT NOT NULL,
      video_title TEXT DEFAULT '',
      author TEXT NOT NULL,
      author_channel TEXT DEFAULT '',
      text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'simple',
      status TEXT NOT NULL DEFAULT 'new',
      response TEXT DEFAULT '',
      likes INTEGER DEFAULT 0,
      published_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      responded_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comment_id TEXT NOT NULL,
      content_name TEXT NOT NULL,
      content_type TEXT DEFAULT 'desconhecido',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (comment_id) REFERENCES comments(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comment_id TEXT NOT NULL,
      text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      sent_at TEXT,
      FOREIGN KEY (comment_id) REFERENCES comments(id)
    )
  `);

  saveDatabase();
  console.log('✅ Banco de dados inicializado');
  return db;
}

function saveDatabase() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, buffer);
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
  return db;
}

// --- Comment operations ---

function saveComment(comment) {
  const db = getDb();
  const existing = db.exec(`SELECT id FROM comments WHERE id = '${comment.id}'`);
  if (existing.length > 0 && existing[0].values.length > 0) return false;

  db.run(
    `INSERT INTO comments (id, video_id, video_title, author, author_channel, text, category, status, likes, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`,
    [comment.id, comment.videoId, comment.videoTitle || '', comment.author, comment.authorChannel || '',
     comment.text, comment.category || 'simple', comment.likes || 0, comment.publishedAt || '']
  );
  saveDatabase();
  return true;
}

function updateCommentStatus(commentId, status, response) {
  const db = getDb();
  if (response) {
    db.run(`UPDATE comments SET status = ?, response = ?, responded_at = datetime('now') WHERE id = ?`,
      [status, response, commentId]);
  } else {
    db.run(`UPDATE comments SET status = ? WHERE id = ?`, [status, commentId]);
  }
  saveDatabase();
}

function getCommentsByStatus(status) {
  const db = getDb();
  const result = db.exec(`SELECT * FROM comments WHERE status = ? ORDER BY created_at DESC`, [status]);
  return resultToObjects(result);
}

function getAllComments(limit = 100) {
  const db = getDb();
  const result = db.exec(`SELECT * FROM comments ORDER BY created_at DESC LIMIT ?`, [limit]);
  return resultToObjects(result);
}

function isCommentProcessed(commentId) {
  const db = getDb();
  const result = db.exec(`SELECT id FROM comments WHERE id = ?`, [commentId]);
  return result.length > 0 && result[0].values.length > 0;
}

// --- Request operations ---

function saveRequest(commentId, contentName, contentType) {
  const db = getDb();
  db.run(
    `INSERT INTO requests (comment_id, content_name, content_type) VALUES (?, ?, ?)`,
    [commentId, contentName, contentType || 'desconhecido']
  );
  saveDatabase();
}

function getAllRequests() {
  const db = getDb();
  const result = db.exec(`
    SELECT r.*, c.author, c.text as comment_text, c.video_title
    FROM requests r
    LEFT JOIN comments c ON r.comment_id = c.id
    ORDER BY r.created_at DESC
  `);
  return resultToObjects(result);
}

// --- Response operations ---

function saveResponse(commentId, text, status = 'pending') {
  const db = getDb();
  db.run(
    `INSERT INTO responses (comment_id, text, status) VALUES (?, ?, ?)`,
    [commentId, text, status]
  );
  saveDatabase();
}

function getPendingResponses() {
  const db = getDb();
  const result = db.exec(`
    SELECT r.*, c.author, c.text as comment_text, c.video_title, c.video_id, c.category
    FROM responses r
    LEFT JOIN comments c ON r.comment_id = c.id
    WHERE r.status = 'pending'
    ORDER BY r.created_at ASC
  `);
  return resultToObjects(result);
}

function getApprovedResponses() {
  const db = getDb();
  const result = db.exec(`
    SELECT r.*, c.author, c.text as comment_text, c.video_title, c.video_id
    FROM responses r
    LEFT JOIN comments c ON r.comment_id = c.id
    WHERE r.status = 'approved'
    ORDER BY r.created_at ASC
  `);
  return resultToObjects(result);
}

function updateResponseStatus(responseId, status, newText) {
  const db = getDb();
  if (newText) {
    db.run(`UPDATE responses SET status = ?, text = ? WHERE id = ?`, [status, newText, responseId]);
  } else {
    db.run(`UPDATE responses SET status = ? WHERE id = ?`, [status, responseId]);
  }
  if (status === 'sent') {
    db.run(`UPDATE responses SET sent_at = datetime('now') WHERE id = ?`, [responseId]);
  }
  saveDatabase();
}

// --- Stats ---

function getStats() {
  const db = getDb();
  const total = db.exec(`SELECT COUNT(*) as c FROM comments`);
  const responded = db.exec(`SELECT COUNT(*) as c FROM comments WHERE status = 'responded'`);
  const pending = db.exec(`SELECT COUNT(*) as c FROM responses WHERE status = 'pending'`);
  const requests = db.exec(`SELECT COUNT(*) as c FROM requests`);
  const today = db.exec(`SELECT COUNT(*) as c FROM responses WHERE status = 'sent' AND date(sent_at) = date('now')`);

  return {
    totalComments: total[0]?.values[0]?.[0] || 0,
    responded: responded[0]?.values[0]?.[0] || 0,
    pendingApproval: pending[0]?.values[0]?.[0] || 0,
    totalRequests: requests[0]?.values[0]?.[0] || 0,
    respondedToday: today[0]?.values[0]?.[0] || 0
  };
}

// --- Helpers ---

function resultToObjects(result) {
  if (!result || result.length === 0) return [];
  const columns = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

module.exports = {
  initDatabase, saveDatabase, getDb,
  saveComment, updateCommentStatus, getCommentsByStatus, getAllComments, isCommentProcessed,
  saveRequest, getAllRequests,
  saveResponse, getPendingResponses, getApprovedResponses, updateResponseStatus,
  getStats
};
