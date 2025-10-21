
export enum Role {
  Admin = 'admin',
  Teacher = 'teacher',
  Principal = 'principal',
  Student = 'student',
}

export interface User {
  id: number;
  username: string;
  password?: string;
  role: Role;
  studentId?: number;
  teacherId?: number;
}

export interface Course {
  id: string;
  name: string;
  type: 'yearly' | 'semester';
  maxMarks: number;
  passingMarks: number;
}

export interface Class {
  id: string;
  name: string;
  courseId: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  classId: string;
  type: 'theory' | 'practical';
  batches?: string[];
}

export interface Student {
  id: number;
  name:string;
  enrollmentNo: string;
  email: string;
  phoneNo: string;
  classId: string;
  batch: string;
}

export interface Teacher {
  id: number;
  name: string;
  designation: string;
  joiningDate: string; // YYYY-MM-DD
}

export interface AttendanceRecord {
  id: number;
  studentId: number;
  subjectId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  topic: string;
  status: 'present' | 'absent';
  batch?: string;
  locked: boolean;
}

export interface MarksRecord {
  id: number;
  studentId: number;
  subjectId: string;
  internal1?: number;
  internal2?: number;
  internal3?: number;
  remedial1?: number;
  remedial2?: number;
  locked: boolean;
}
