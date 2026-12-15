import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const databasePath = resolve(process.env.DATABASE_PATH ?? 'data/mockly.sqlite');
mkdirSync(dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT UNIQUE,
    full_name TEXT NOT NULL,
    gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
    class_name TEXT NOT NULL DEFAULT 'Form 3',
    program TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS scores (
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    score REAL NOT NULL CHECK (score >= 0 AND score <= 100),
    PRIMARY KEY (student_id, subject)
  );

  CREATE TABLE IF NOT EXISTS school_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    school_name TEXT NOT NULL DEFAULT '',
    mock_type TEXT NOT NULL DEFAULT 'Mock Examination',
    mock_number TEXT NOT NULL DEFAULT '1',
    academic_year TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    motto TEXT NOT NULL DEFAULT '',
    extra_info TEXT NOT NULL DEFAULT ''
  );

  INSERT OR IGNORE INTO school_settings (id) VALUES (1);
`);
