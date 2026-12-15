import express from 'express';
import { resolve } from 'node:path';
import { db } from './database.ts';

const app = express();
const port = Number(process.env.PORT ?? 3001);
const subjects = [
  'English',
  'Math',
  'Science',
  'Social Studies',
  'Dangme',
  'RME',
  'Career Tech',
  'French',
  'Computing',
  'Creative Arts and Design',
];

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.get('/api/students', (request, response) => {
  const search = String(request.query.search ?? '').trim();
  const gender = String(request.query.gender ?? '').trim();
  const program = String(request.query.program ?? '').trim();
  const students = db.prepare(`
    SELECT id, student_id AS studentId, full_name AS fullName, gender,
           class_name AS className, program
    FROM students
    WHERE (? = '' OR full_name LIKE ? OR student_id LIKE ? OR program LIKE ?)
      AND (? = '' OR gender = ?)
      AND (? = '' OR program = ?)
    ORDER BY full_name COLLATE NOCASE
  `).all(search, `%${search}%`, `%${search}%`, `%${search}%`, gender, gender, program, program);
  response.json(students);
});

app.post('/api/students', (request, response) => {
  const { fullName, gender, program } = request.body as Record<string, unknown>;
  if (typeof fullName !== 'string' || !fullName.trim() ||
      !['Male', 'Female', 'Other'].includes(String(gender)) ||
      typeof program !== 'string' || !program.trim()) {
    response.status(400).json({ error: 'Enter a name, gender, and program.' });
    return;
  }

  const addStudent = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO students (student_id, full_name, gender, class_name, program)
      VALUES (NULL, ?, ?, 'Form 3', ?)
    `).run(fullName.trim(), gender, program.trim());
    const id = Number(result.lastInsertRowid);
    const studentId = `STU-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
    db.prepare('UPDATE students SET student_id = ? WHERE id = ?').run(studentId, id);
    return db.prepare(`
      SELECT id, student_id AS studentId, full_name AS fullName, gender,
             class_name AS className, program
      FROM students WHERE id = ?
    `).get(id);
  });

  response.status(201).json(addStudent());
});

app.put('/api/students/:id', (request, response) => {
  const { fullName, gender, program } = request.body as Record<string, unknown>;
  if (typeof fullName !== 'string' || !fullName.trim() ||
      !['Male', 'Female', 'Other'].includes(String(gender)) ||
      typeof program !== 'string' || !program.trim()) {
    response.status(400).json({ error: 'Enter a name, gender, and program.' });
    return;
  }

  const result = db.prepare(`
    UPDATE students SET full_name = ?, gender = ?, program = ?
    WHERE id = ?
  `).run(fullName.trim(), gender, program.trim(), request.params.id);
  if (!result.changes) {
    response.status(404).json({ error: 'Student not found.' });
    return;
  }
  response.json({ success: true });
});

app.delete('/api/students/:id', (request, response) => {
  const result = db.prepare('DELETE FROM students WHERE id = ?').run(request.params.id);
  if (!result.changes) {
    response.status(404).json({ error: 'Student not found.' });
    return;
  }
  response.status(204).end();
});

app.get('/api/results', (_request, response) => {
  const rows = db.prepare(`
    SELECT student_id AS studentId, subject, score FROM scores
  `).all() as { studentId: number; subject: string; score: number }[];
  const results: Record<number, Record<string, number>> = {};
  for (const row of rows) {
    if (!results[row.studentId]) results[row.studentId] = {};
    results[row.studentId][row.subject] = row.score;
  }
  response.json(results);
});

app.put('/api/results/:studentId', (request, response) => {
  const studentId = Number(request.params.studentId);
  const submittedScores = request.body.scores as Record<string, unknown> | undefined;
  if (!Number.isInteger(studentId) || !submittedScores || typeof submittedScores !== 'object') {
    response.status(400).json({ error: 'A valid score sheet is required.' });
    return;
  }
  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(studentId);
  if (!student) {
    response.status(404).json({ error: 'Student not found.' });
    return;
  }
  const entries = Object.entries(submittedScores);
  if (entries.some(([subject, score]) =>
    !subjects.includes(subject) ||
    (score !== null && score !== '' &&
      (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100)))) {
    response.status(400).json({ error: 'Scores must be between 0 and 100.' });
    return;
  }
  const saveScores = db.transaction(() => {
    db.prepare('DELETE FROM scores WHERE student_id = ?').run(studentId);
    const upsert = db.prepare(`
      INSERT INTO scores (student_id, subject, score) VALUES (?, ?, ?)
      ON CONFLICT(student_id, subject) DO UPDATE SET score = excluded.score
    `);
    for (const [subject, score] of entries) {
      if (score !== null && score !== '') upsert.run(studentId, subject, score);
    }
  });
  saveScores();
  response.json({ success: true });
});

app.get('/api/settings', (_request, response) => {
  const settings = db.prepare(`
    SELECT school_name AS schoolName, mock_type AS mockType,
           mock_number AS mockNumber, academic_year AS academicYear,
           address, motto, extra_info AS extraInfo
    FROM school_settings WHERE id = 1
  `).get();
  response.json(settings);
});

app.put('/api/settings', (request, response) => {
  const values = request.body as Record<string, unknown>;
  const fields = ['schoolName', 'mockType', 'mockNumber', 'academicYear', 'address', 'motto', 'extraInfo'];
  if (fields.some((field) => typeof values[field] !== 'string')) {
    response.status(400).json({ error: 'All school settings must be text values.' });
    return;
  }
  db.prepare(`
    UPDATE school_settings SET school_name = ?, mock_type = ?, mock_number = ?,
      academic_year = ?, address = ?, motto = ?, extra_info = ? WHERE id = 1
  `).run(
    values.schoolName, values.mockType, values.mockNumber,
    values.academicYear, values.address, values.motto, values.extraInfo,
  );
  response.json({ success: true });
});

if (process.env.NODE_ENV === 'production') {
  const clientPath = resolve('dist');
  app.use(express.static(clientPath));
  app.get('/{*path}', (_request, response) => response.sendFile(resolve(clientPath, 'index.html')));
}

app.listen(port, () => {
  console.log(`Mockly API listening on http://localhost:${port}`);
});
