import { SUBJECTS, type ScoreSheet, type Student } from './types';

export function gradeFor(score: number): number {
  if (score >= 80) return 1;
  if (score >= 70) return 2;
  if (score >= 65) return 3;
  if (score >= 60) return 4;
  if (score >= 55) return 5;
  if (score >= 50) return 6;
  if (score >= 45) return 7;
  if (score >= 40) return 8;
  return 9;
}

export function scoreSummary(scores: Partial<Record<(typeof SUBJECTS)[number], number>>) {
  const entered = SUBJECTS
    .map((subject) => scores[subject])
    .filter((score): score is number => typeof score === 'number');
  const total = entered.reduce((sum, score) => sum + score, 0);
  return {
    total,
    average: entered.length ? total / entered.length : 0,
    enteredCount: entered.length,
    overallGrade: entered.length ? gradeFor(total / entered.length) : null,
  };
}

export function aggregateFor(scores: Partial<Record<(typeof SUBJECTS)[number], number>>) {
  const compulsory = ['English', 'Math', 'Science', 'Social Studies'] as const;
  const remaining = SUBJECTS.filter((subject) => !compulsory.includes(subject as typeof compulsory[number]));
  const coreScores = compulsory.map((subject) => scores[subject]);
  const electiveGrades = remaining
    .map((subject) => scores[subject])
    .filter((score): score is number => typeof score === 'number')
    .map(gradeFor)
    .sort((a, b) => a - b);
  const coreGrades = coreScores
    .filter((score): score is number => typeof score === 'number')
    .map(gradeFor);
  if (coreGrades.length < 4 || electiveGrades.length < 2) return null;
  return coreGrades.reduce((sum, grade) => sum + grade, 0) + electiveGrades[0] + electiveGrades[1];
}

export function rankStudents(students: Student[], scoresByStudent: ScoreSheet) {
  return [...students]
    .map((student) => ({
      student,
      ...scoreSummary(scoresByStudent[student.id] ?? {}),
      scores: scoresByStudent[student.id] ?? {},
    }))
    .sort((a, b) => b.total - a.total || a.student.fullName.localeCompare(b.student.fullName));
}
