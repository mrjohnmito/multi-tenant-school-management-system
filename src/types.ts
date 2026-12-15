export const SUBJECTS = [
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
] as const;

export type Subject = (typeof SUBJECTS)[number];
export type Gender = 'Male' | 'Female' | 'Other';

export interface Student {
  id: number;
  studentId: string;
  fullName: string;
  gender: Gender;
  className: string;
  program: string;
}

export type ScoreSheet = Record<number, Partial<Record<Subject, number>>>;

export interface SchoolSettings {
  schoolName: string;
  mockType: string;
  mockNumber: string;
  academicYear: string;
  address: string;
  motto: string;
  extraInfo: string;
}

export const DEFAULT_SETTINGS: SchoolSettings = {
  schoolName: '',
  mockType: 'Mock Examination',
  mockNumber: '1',
  academicYear: '',
  address: '',
  motto: '',
  extraInfo: '',
};
