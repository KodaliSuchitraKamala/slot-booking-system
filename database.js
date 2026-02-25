const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./appointments.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_time TEXT UNIQUE,
    is_booked INTEGER DEFAULT 0
  )`);
});

module.exports = db;
