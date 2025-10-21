import React, { useState, createContext, useContext, useMemo, FC, useRef, useEffect } from 'react';
import { Role, User, Course, Class, Subject, Student, Teacher, AttendanceRecord, MarksRecord } from './types';
import { initialCourses, initialClasses, initialSubjects, initialStudents, initialTeachers, initialUsers, initialAttendance, initialMarks } from './services/mockData';

// This is required because jspdf is loaded from a script tag and not as a module
declare global {
    interface Window {
        jspdf: any;
    }
}

// --- UTILITY FUNCTIONS ---
const calculateFinalMark = (marks: MarksRecord | undefined, course: Course): { finalMark: number | null, status: 'PASS' | 'FAIL' | 'N/A' } => {
    if (!marks) return { finalMark: null, status: 'N/A' };

    let finalMark: number | null = null;
    const { internal1, internal2, internal3, remedial1, remedial2 } = marks;

    // Rule: If a remedial mark exists, it is the final mark.
    const remedialMarks = [remedial1, remedial2].filter(m => m !== undefined && m !== null) as number[];
    if (remedialMarks.length > 0) {
        finalMark = Math.max(...remedialMarks);
    } else {
        const internals = [internal1, internal2, internal3].filter(m => m !== undefined && m !== null) as number[];
        if (internals.length === 0) return { finalMark: null, status: 'N/A' };

        // Rule: For Pharm.D (3 internals), average of best 2.
        if (course.type === 'yearly' && internals.length >= 2) {
            const sorted = internals.sort((a, b) => b - a);
            finalMark = (sorted[0] + sorted[1]) / 2;
        }
        // Rule: For B.Pharm (2 internals), best of 2.
        else if (course.type === 'semester' && internals.length > 0) {
            finalMark = Math.max(...internals);
        }
    }

    if (finalMark === null) return { finalMark: null, status: 'N/A' };

    const status = finalMark >= course.passingMarks ? 'PASS' : 'FAIL';
    return { finalMark: Math.round(finalMark * 100) / 100, status };
};

const exportToCsv = (filename: string, headers: string[], data: (string | number | null)[][]) => {
    const csvContent = "data:text/csv;charset=utf-8,"
        + [headers.join(","), ...data.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

const exportToPdf = (filename: string, title: string, headers: string[], data: (string | number | null)[][]) => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.text(title, 14, 15);
    doc.autoTable({
        startY: 20,
        head: [headers],
        body: data,
    });
    doc.save(`${filename}.pdf`);
};

// --- DATA CONTEXT ---
interface AppDataContextType {
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    courses: Course[];
    setCourses: React.Dispatch<React.SetStateAction<Course[]>>;
    classes: Class[];
    setClasses: React.Dispatch<React.SetStateAction<Class[]>>;
    subjects: Subject[];
    setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
    students: Student[];
    setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
    teachers: Teacher[];
    setTeachers: React.Dispatch<React.SetStateAction<Teacher[]>>;
    attendanceRecords: AttendanceRecord[];
    setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
    marksRecords: MarksRecord[];
    setMarksRecords: React.Dispatch<React.SetStateAction<MarksRecord[]>>;
    loggedInUser: User | null;
    setLoggedInUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AppDataContext = createContext<AppDataContextType | null>(null);

const useAppData = () => {
    const context = useContext(AppDataContext);
    if (!context) {
        throw new Error('useAppData must be used within an AppDataProvider');
    }
    return context;
};

const AppDataProvider: FC<{ children: React.ReactNode }> = ({ children }) => {
    const [users, setUsers] = useState<User[]>(initialUsers);
    const [courses, setCourses] = useState<Course[]>(initialCourses);
    const [classes, setClasses] = useState<Class[]>(initialClasses);
    const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
    const [students, setStudents] = useState<Student[]>(initialStudents);
    const [teachers, setTeachers] = useState<Teacher[]>(initialTeachers);
    const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(initialAttendance);
    const [marksRecords, setMarksRecords] = useState<MarksRecord[]>(initialMarks);
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);

    const value = {
        users, setUsers, courses, setCourses, classes, setClasses, subjects, setSubjects,
        students, setStudents, teachers, setTeachers, attendanceRecords, setAttendanceRecords,
        marksRecords, setMarksRecords, loggedInUser, setLoggedInUser
    };

    return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

// --- ICON COMPONENT ---
const Icon: FC<{ name: string; className?: string }> = ({ name, className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-5 h-5 ${className}`}>
      <path strokeLinecap="round" strokeLinejoin="round" d={`M${name}`} />
    </svg>
);
// Example usage: <Icon name="M...path data..." /> - Heroicons path data will be used.


// --- MODAL COMPONENTS ---

const Modal: FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode, size?: 'md' | 'lg' | 'xl' }> = ({ isOpen, onClose, title, children, size = 'lg' }) => {
    if (!isOpen) return null;
    const sizeClasses = {
        md: 'max-w-md',
        lg: 'max-w-lg',
        xl: 'max-w-xl'
    };
    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4 transition-opacity duration-300 ease-in-out">
            <div className={`bg-white rounded-lg shadow-2xl w-full ${sizeClasses[size]} max-h-[90vh] overflow-y-auto transform transition-all duration-300 ease-in-out scale-95 opacity-0 animate-fade-in-scale`}>
                <div className="p-5 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                    <h3 className="text-xl font-semibold text-gray-800">{title}</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="p-6">{children}</div>
            </div>
            <style>{`
                @keyframes fade-in-scale {
                    0% { transform: scale(0.95); opacity: 0; }
                    100% { transform: scale(1); opacity: 1; }
                }
                .animate-fade-in-scale { animation: fade-in-scale 0.2s forwards; }
            `}</style>
        </div>
    );
};


const ChangePasswordModal: FC<{ user: User; onClose: () => void }> = ({ user, onClose }) => {
    const { users, setUsers } = useAppData();
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (newPassword.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }
        setUsers(users.map(u => u.id === user.id ? { ...u, password: newPassword } : u));
        alert('Password changed successfully!');
        onClose();
    };

    return (
        <Modal isOpen={true} onClose={onClose} title="Change Password">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700">New Password</label>
                    <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                        required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
                    <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                        required
                    />
                </div>
                {error && <p className="text-red-500 text-sm">{error}</p>}
                <div className="flex justify-end pt-2">
                    <button type="button" onClick={onClose} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md mr-2 hover:bg-gray-300">Cancel</button>
                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Save</button>
                </div>
            </form>
        </Modal>
    );
};

// --- LOGIN PAGE ---

const LoginPage: FC = () => {
    const { users, setLoggedInUser } = useAppData();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [showForgotPassword, setShowForgotPassword] = useState(false);

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        const user = users.find(u => u.username === username && u.password === password);
        if (user) {
            setLoggedInUser(user);
        } else {
            setError('Invalid username or password.');
        }
    };

    const handleForgotPassword = (inputUsername: string) => {
        const userExists = users.some(u => u.username === inputUsername);
        if (userExists) {
            alert(`For demo purposes, the password for "${inputUsername}" has been reset to "password123".`);
            setShowForgotPassword(false);
        } else {
            alert('Username not found.');
        }
    };
    
    const quickLogin = (user: User) => {
        setUsername(user.username);
        setPassword(user.password || '');
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-md w-full space-y-8">
                <div>
                    <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
                        College Management System
                    </h2>
                </div>
                <div className="bg-white p-8 shadow-xl rounded-2xl">
                    <form className="space-y-6" onSubmit={handleLogin}>
                        <div className="rounded-md -space-y-px">
                            <div>
                                <label htmlFor="username" className="sr-only">Username</label>
                                <input id="username" name="username" type="text" required className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
                            </div>
                            <div>
                                <label htmlFor="password-input" className="sr-only">Password</label>
                                <input id="password-input" name="password" type="password" required className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
                            </div>
                        </div>

                        {error && <p className="text-red-500 text-xs italic text-center">{error}</p>}
                        
                        <div className="flex items-center justify-end">
                            <div className="text-sm">
                                <button type="button" onClick={() => setShowForgotPassword(true)} className="font-medium text-indigo-600 hover:text-indigo-500">
                                    Forgot your password?
                                </button>
                            </div>
                        </div>

                        <div>
                            <button type="submit" className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                                Sign in
                            </button>
                        </div>
                    </form>
                    <div className="mt-6">
                        <div className="relative">
                            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300" /></div>
                            <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">Quick Login</span></div>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                            {users.filter(u => ['admin', 'teacher', 'principal', 'student'].includes(u.username)).slice(0,4).map(user => (
                                <button key={user.id} onClick={() => quickLogin(user)} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 capitalize">{user.role}</button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            <Modal isOpen={showForgotPassword} onClose={() => setShowForgotPassword(false)} title="Forgot Password">
                <form onSubmit={(e) => { e.preventDefault(); handleForgotPassword((e.target as any).elements.forgotUsername.value); }} className="space-y-4">
                    <p className="text-sm text-gray-600">Enter your username to reset your password. For demo, it will be reset to a default value.</p>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Username</label>
                        <input name="forgotUsername" type="text" className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button type="button" onClick={() => setShowForgotPassword(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md mr-2 hover:bg-gray-300">Cancel</button>
                        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Reset Password</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};


// --- LAYOUT ---
const AppShell: FC<{ children: React.ReactNode }> = ({ children }) => {
    const { loggedInUser, setLoggedInUser } = useAppData();
    const [showPasswordModal, setShowPasswordModal] = useState(false);

    if (!loggedInUser) return <LoginPage />;
    
    const student = useAppData().students.find(s => s.id === loggedInUser.studentId);
    const teacher = useAppData().teachers.find(t => t.id === loggedInUser.teacherId);
    
    const displayName = student?.name || teacher?.name || loggedInUser.username;


    return (
        <div className="min-h-screen bg-gray-50">
            <header className="bg-white shadow-sm sticky top-0 z-40">
                <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center py-4">
                        <h1 className="text-2xl font-bold text-indigo-600">College Portal</h1>
                        <div className="flex items-center space-x-4">
                            <div className="text-right hidden sm:block">
                               <span className="text-gray-800 font-medium">Welcome, {displayName}</span>
                               <p className="text-sm text-gray-500 capitalize">{loggedInUser.role} Dashboard</p>
                            </div>
                            <button onClick={() => setShowPasswordModal(true)} className="text-sm text-gray-500 hover:text-indigo-600 p-2 rounded-full hover:bg-gray-100 transition-colors" title="Change Password">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H5v-2H3v-2H1.75a1 1 0 01-.96-1.28l.72-4.34a1 1 0 01.96-1.28H3v-2h2v-2h2v2h4a6 6 0 014-2z" /></svg>
                            </button>
                            <button onClick={() => setLoggedInUser(null)} className="text-sm text-gray-500 hover:text-indigo-600 p-2 rounded-full hover:bg-gray-100 transition-colors" title="Logout">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                            </button>
                        </div>
                    </div>
                </nav>
            </header>
            <main className="container mx-auto p-4 sm:p-6 lg:p-8">
                {children}
            </main>
            {showPasswordModal && <ChangePasswordModal user={loggedInUser} onClose={() => setShowPasswordModal(false)} />}
        </div>
    );
};

// --- SHARED COMPONENTS ---

const Card: FC<{ title: string; children: React.ReactNode, className?: string, titleAction?: React.ReactNode }> = ({ title, children, className, titleAction }) => (
    <div className={`bg-white shadow-lg rounded-xl overflow-hidden ${className}`}>
        <div className="p-5 bg-white flex justify-between items-center border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
            <div>{titleAction}</div>
        </div>
        <div className="p-6">{children}</div>
    </div>
);


// --- ADMIN COMPONENTS ---

const ManageCourses: FC = () => {
    const { courses, setCourses, classes, setClasses, subjects, setSubjects, attendanceRecords, setAttendanceRecords, marksRecords, setMarksRecords } = useAppData();
    const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
    const [isClassModalOpen, setIsClassModalOpen] = useState(false);
    const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
    const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);

    const [currentCourseId, setCurrentCourseId] = useState<string | null>(null);
    const [currentClassId, setCurrentClassId] = useState<string | null>(null);

    const handleAddCourse = (course: Omit<Course, 'id'>) => {
        setCourses([...courses, { ...course, id: `c${courses.length + 1}` }]);
    };
    const handleAddClass = (cls: Omit<Class, 'id'>) => {
        setClasses([...classes, { ...cls, id: `cl${classes.length + 1}` }]);
    };
    const handleAddSubject = (subject: Omit<Subject, 'id'>) => {
        setSubjects([...subjects, { ...subject, id: `s${subjects.length + 1}` }]);
    };
    const handleUpdateSubject = (subject: Subject) => {
        setSubjects(subjects.map(s => s.id === subject.id ? subject : s));
        setEditingSubject(null);
        setIsSubjectModalOpen(false);
    };

    const handleRemoveSubject = () => {
        if (!subjectToDelete) return;
        setSubjects(subjects.filter(s => s.id !== subjectToDelete.id));
        setAttendanceRecords(attendanceRecords.filter(r => r.subjectId !== subjectToDelete.id));
        setMarksRecords(marksRecords.filter(r => r.subjectId !== subjectToDelete.id));
        setSubjectToDelete(null);
    };


    const openClassModal = (courseId: string) => {
        setCurrentCourseId(courseId);
        setIsClassModalOpen(true);
    };

    const openSubjectModal = (classId: string) => {
        setCurrentClassId(classId);
        setIsSubjectModalOpen(true);
        setEditingSubject(null);
    };
    
    const openEditSubjectModal = (subject: Subject) => {
        setCurrentClassId(subject.classId);
        setEditingSubject(subject);
        setIsSubjectModalOpen(true);
    };


    return (
        <Card title="Manage Courses & Subjects" titleAction={<button onClick={() => setIsCourseModalOpen(true)} className="flex items-center space-x-1 bg-indigo-600 text-white px-3 py-1.5 rounded-md text-sm hover:bg-indigo-700 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg><span>Add Course</span></button>}>
            <div className="space-y-6">
                {courses.map(course => (
                    <div key={course.id} className="p-4 border rounded-lg bg-gray-50/70">
                        <div className="flex justify-between items-center">
                            <h4 className="text-lg font-bold text-gray-700">{course.name} <span className="text-sm font-normal text-gray-500">({course.type}, Max Marks: {course.maxMarks})</span></h4>
                            <button onClick={() => openClassModal(course.id)} className="text-sm bg-green-500 text-white px-3 py-1 rounded-md hover:bg-green-600">Add Class</button>
                        </div>
                        <div className="pl-4 mt-2 space-y-3">
                            {classes.filter(c => c.courseId === course.id).map(cls => (
                                <div key={cls.id} className="p-3 border-l-4 border-indigo-300 bg-white rounded-r-lg shadow-sm">
                                    <div className="flex justify-between items-center">
                                      <h5 className="font-semibold text-gray-600">{cls.name}</h5>
                                      <button onClick={() => openSubjectModal(cls.id)} className="text-xs bg-purple-500 text-white px-2 py-1 rounded-md hover:bg-purple-600">Add Subject</button>
                                    </div>
                                     <ul className="mt-2 space-y-2 text-sm">
                                        {subjects.filter(s => s.classId === cls.id).map(sub => (
                                            <li key={sub.id} className="flex justify-between items-center group p-1 rounded hover:bg-gray-100">
                                                <div>
                                                    <span className="font-semibold text-gray-700">{sub.code}:</span> {sub.name} <span className="text-gray-500 text-xs">({sub.type}{sub.batches ? ` - ${sub.batches.join(', ')}` : ''})</span>
                                                </div>
                                                <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                   <button onClick={() => openEditSubjectModal(sub)} className="text-blue-600 hover:text-blue-800" title="Edit Subject">
                                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                                   </button>
                                                   <button onClick={() => setSubjectToDelete(sub)} className="text-red-600 hover:text-red-800" title="Remove Subject">
                                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                                   </button>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {isCourseModalOpen && <CourseFormModal onClose={() => setIsCourseModalOpen(false)} onSave={handleAddCourse} />}
            {isClassModalOpen && currentCourseId && <ClassFormModal courseId={currentCourseId} onClose={() => setIsClassModalOpen(false)} onSave={handleAddClass} />}
            {isSubjectModalOpen && currentClassId && <SubjectFormModal classId={currentClassId} subject={editingSubject} onClose={() => {setIsSubjectModalOpen(false); setEditingSubject(null);}} onSaveAdd={handleAddSubject} onSaveUpdate={handleUpdateSubject} />}
            
            <Modal isOpen={!!subjectToDelete} onClose={() => setSubjectToDelete(null)} title="Confirm Deletion" size="md">
                <p>Are you sure you want to delete the subject "<strong>{subjectToDelete?.name}</strong>"? This will also remove all associated attendance and marks records. This action cannot be undone.</p>
                <div className="flex justify-end pt-4 space-x-2">
                    <button onClick={() => setSubjectToDelete(null)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancel</button>
                    <button onClick={handleRemoveSubject} className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700">Delete Subject</button>
                </div>
            </Modal>

        </Card>
    );
};

const CourseFormModal: FC<{ onClose: () => void, onSave: (course: Omit<Course, 'id'>) => void }> = ({ onClose, onSave }) => {
    const [formData, setFormData] = useState({ name: '', type: 'yearly' as 'yearly' | 'semester', maxMarks: 100, passingMarks: 40 });
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData);
        onClose();
    };
    return (
        <Modal isOpen={true} onClose={onClose} title="Add New Course">
            <form onSubmit={handleSubmit} className="space-y-4">
                <input type="text" placeholder="Course Name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full p-2 border rounded" required/>
                <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value as any })} className="w-full p-2 border rounded">
                    <option value="yearly">Yearly</option>
                    <option value="semester">Semester</option>
                </select>
                <input type="number" placeholder="Max Marks" value={formData.maxMarks} onChange={e => setFormData({ ...formData, maxMarks: +e.target.value })} className="w-full p-2 border rounded" required />
                <input type="number" placeholder="Passing Marks" value={formData.passingMarks} onChange={e => setFormData({ ...formData, passingMarks: +e.target.value })} className="w-full p-2 border rounded" required />
                <div className="flex justify-end pt-2">
                     <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Course</button>
                </div>
            </form>
        </Modal>
    );
};

const ClassFormModal: FC<{ courseId: string, onClose: () => void, onSave: (cls: Omit<Class, 'id'>) => void }> = ({ courseId, onClose, onSave }) => {
    const [name, setName] = useState('');
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ name, courseId });
        onClose();
    };
    return (
        <Modal isOpen={true} onClose={onClose} title="Add New Class">
             <form onSubmit={handleSubmit} className="space-y-4">
                 <input type="text" placeholder="Class Name (e.g., 1st Year, Semester 1)" value={name} onChange={e => setName(e.target.value)} className="w-full p-2 border rounded" required/>
                 <div className="flex justify-end pt-2">
                     <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Class</button>
                </div>
             </form>
        </Modal>
    );
};

const SubjectFormModal: FC<{ classId: string, subject: Subject | null, onClose: () => void, onSaveAdd: (sub: Omit<Subject, 'id'>) => void, onSaveUpdate: (sub: Subject) => void }> = ({ classId, subject, onClose, onSaveAdd, onSaveUpdate }) => {
    const [formData, setFormData] = useState({
        code: subject?.code || '',
        name: subject?.name || '',
        type: subject?.type || 'theory' as 'theory' | 'practical',
        batches: subject?.batches?.join(', ') || ''
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const finalSubjectData = {
            ...formData,
            classId,
            batches: formData.type === 'practical' ? formData.batches.split(',').map(b => b.trim()).filter(Boolean) : undefined,
        };
        if (subject) {
            onSaveUpdate({ ...finalSubjectData, id: subject.id });
        } else {
            onSaveAdd(finalSubjectData);
        }
        onClose();
    };

    return (
        <Modal isOpen={true} onClose={onClose} title={subject ? "Edit Subject" : "Add New Subject"}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <input type="text" placeholder="Subject Code (e.g., PC101)" value={formData.code} onChange={e => setFormData({ ...formData, code: e.target.value })} className="w-full p-2 border rounded" required/>
                <input type="text" placeholder="Subject Name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full p-2 border rounded" required/>
                <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value as any })} className="w-full p-2 border rounded">
                    <option value="theory">Theory</option>
                    <option value="practical">Practical</option>
                </select>
                {formData.type === 'practical' && (
                     <input type="text" placeholder="Batches (comma-separated, e.g., Batch A, Batch B)" value={formData.batches} onChange={e => setFormData({ ...formData, batches: e.target.value })} className="w-full p-2 border rounded"/>
                )}
                <div className="flex justify-end pt-2">
                     <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">{subject ? "Update Subject" : "Add Subject"}</button>
                </div>
            </form>
        </Modal>
    );
};

const ManageUsers: FC = () => {
    const { users, setUsers, students, setStudents, teachers, setTeachers, courses, classes } = useAppData();
    const [view, setView] = useState<'students' | 'teachers'>('students');
    const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
    const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
    const [newUserCreds, setNewUserCreds] = useState<{ username: string, password: string} | null>(null);

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>, userType: 'student' | 'teacher') => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const lines = text.split('\n').slice(1); // Skip header
            let importedCount = 0;

            if (userType === 'student') {
                const newStudents: Student[] = [];
                const newUsers: User[] = [];
                lines.forEach((line, index) => {
                    const [name, enrollmentNo, email, phoneNo, classId, batch] = line.split(',').map(s => s.trim());
                    if (name && enrollmentNo && classId) {
                        const newStudentId = students.length + newStudents.length + 1;
                        newStudents.push({ id: newStudentId, name, enrollmentNo, email, phoneNo, classId, batch });
                        const username = `${name.split(' ')[0].toLowerCase()}${newStudentId}`;
                        newUsers.push({ id: users.length + newUsers.length + 1, username, password: 'password123', role: Role.Student, studentId: newStudentId });
                        importedCount++;
                    }
                });
                setStudents([...students, ...newStudents]);
                setUsers([...users, ...newUsers]);
            } else { // Teacher
                const newTeachers: Teacher[] = [];
                const newUsers: User[] = [];
                lines.forEach((line, index) => {
                    const [name, designation, joiningDate] = line.split(',').map(s => s.trim());
                    if(name && designation && joiningDate) {
                        const newTeacherId = teachers.length + newTeachers.length + 1;
                        newTeachers.push({ id: newTeacherId, name, designation, joiningDate });
                        const username = `${name.split(' ')[0].toLowerCase()}${newTeacherId}`;
                        newUsers.push({ id: users.length + newUsers.length + 1, username, password: 'password123', role: Role.Teacher, teacherId: newTeacherId });
                        importedCount++;
                    }
                });
                setTeachers([...teachers, ...newTeachers]);
                setUsers([...users, ...newUsers]);
            }
            alert(`${importedCount} ${userType}(s) imported successfully! Default password is "password123".`);
        };
        reader.readAsText(file);
    };

    const handleAddStudent = (studentData: Omit<Student, 'id'>) => {
        const newStudentId = (students[students.length - 1]?.id || 0) + 1;
        const newUserId = (users[users.length-1]?.id || 0) + 1;
        const newStudent = { ...studentData, id: newStudentId };
        const username = `${studentData.name.split(' ')[0].toLowerCase()}${newStudentId}`;
        const password = 'password123';
        const newUser: User = { id: newUserId, username, password, role: Role.Student, studentId: newStudentId };
        
        setStudents([...students, newStudent]);
        setUsers([...users, newUser]);
        setNewUserCreds({username, password});
    };

    const handleAddTeacher = (teacherData: Omit<Teacher, 'id'>) => {
        const newTeacherId = (teachers[teachers.length - 1]?.id || 0) + 1;
        const newUserId = (users[users.length-1]?.id || 0) + 1;
        const newTeacher = { ...teacherData, id: newTeacherId };
        const username = `${teacherData.name.split(' ')[0].toLowerCase()}${newTeacherId}`;
        const password = 'password123';
        const newUser: User = { id: newUserId, username, password, role: Role.Teacher, teacherId: newTeacherId };

        setTeachers([...teachers, newTeacher]);
        setUsers([...users, newUser]);
        setNewUserCreds({username, password});
    };


    const studentList = useMemo(() => students.map(s => {
        const cls = classes.find(c => c.id === s.classId);
        const course = courses.find(c => c.id === cls?.courseId);
        return { ...s, className: cls?.name, courseName: course?.name };
    }), [students, classes, courses]);

    return (
        <Card title="Manage Users">
            <div className="flex space-x-2 border-b mb-4">
                <button onClick={() => setView('students')} className={`px-4 py-2 text-sm font-medium ${view === 'students' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}>Students</button>
                <button onClick={() => setView('teachers')} className={`px-4 py-2 text-sm font-medium ${view === 'teachers' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}>Teachers</button>
            </div>
            {view === 'students' && (
                <div>
                    <div className="md:flex items-center justify-between mb-4 space-y-2 md:space-y-0">
                       <button onClick={() => setIsStudentModalOpen(true)} className="flex items-center space-x-1 bg-indigo-600 text-white px-3 py-1.5 rounded-md text-sm hover:bg-indigo-700 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg><span>Add Student</span></button>
                        <div className="border p-2 rounded-md bg-gray-50 text-sm">
                            <label className="font-medium text-gray-700">Import Students (CSV): </label>
                            <input type="file" accept=".csv" onChange={(e) => handleImport(e, 'student')} className="text-sm file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
                            <p className="text-xs text-gray-500 mt-1">Columns: name,enrollmentNo,email,phoneNo,classId,batch</p>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-full bg-white text-sm">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Enrollment No</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Name</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Email</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Phone</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Course</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Class</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Batch</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {studentList.map(s => (
                                    <tr key={s.id}>
                                        <td className="py-2 px-4 text-gray-700">{s.enrollmentNo}</td>
                                        <td className="py-2 px-4 font-medium text-gray-800">{s.name}</td>
                                        <td className="py-2 px-4 text-gray-700">{s.email}</td>
                                        <td className="py-2 px-4 text-gray-700">{s.phoneNo}</td>
                                        <td className="py-2 px-4 text-gray-700">{s.courseName}</td>
                                        <td className="py-2 px-4 text-gray-700">{s.className}</td>
                                        <td className="py-2 px-4 text-gray-700">{s.batch}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {view === 'teachers' && (
                <div>
                     <div className="md:flex items-center justify-between mb-4 space-y-2 md:space-y-0">
                       <button onClick={() => setIsTeacherModalOpen(true)} className="flex items-center space-x-1 bg-indigo-600 text-white px-3 py-1.5 rounded-md text-sm hover:bg-indigo-700 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg><span>Add Teacher</span></button>
                        <div className="border p-2 rounded-md bg-gray-50 text-sm">
                            <label className="font-medium text-gray-700">Import Teachers (CSV): </label>
                            <input type="file" accept=".csv" onChange={(e) => handleImport(e, 'teacher')} className="text-sm file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
                             <p className="text-xs text-gray-500 mt-1">Columns: name,designation,joiningDate(YYYY-MM-DD)</p>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-full bg-white text-sm">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Name</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Designation</th>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Joining Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {teachers.map(t => (
                                    <tr key={t.id}>
                                        <td className="py-2 px-4 font-medium text-gray-800">{t.name}</td>
                                        <td className="py-2 px-4 text-gray-700">{t.designation}</td>
                                        <td className="py-2 px-4 text-gray-700">{t.joiningDate}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {isStudentModalOpen && <StudentFormModal onClose={() => setIsStudentModalOpen(false)} onSave={handleAddStudent} />}
            {isTeacherModalOpen && <TeacherFormModal onClose={() => setIsTeacherModalOpen(false)} onSave={handleAddTeacher} />}

            <Modal isOpen={!!newUserCreds} onClose={() => setNewUserCreds(null)} title="User Created Successfully">
                <div className="space-y-2">
                    <p>The user has been created with the following credentials. Please provide these to them.</p>
                    <p><strong>Username:</strong> {newUserCreds?.username}</p>
                    <p><strong>Password:</strong> {newUserCreds?.password}</p>
                    <div className="flex justify-end pt-4">
                       <button onClick={() => setNewUserCreds(null)} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">OK</button>
                    </div>
                </div>
            </Modal>
        </Card>
    );
};

const StudentFormModal: FC<{ onClose: () => void, onSave: (student: Omit<Student, 'id'>) => void }> = ({ onClose, onSave }) => {
    const { courses, classes } = useAppData();
    const [formData, setFormData] = useState({ name: '', enrollmentNo: '', email: '', phoneNo: '', courseId: '', classId: '', batch: '' });
    const availableClasses = useMemo(() => classes.filter(c => c.courseId === formData.courseId), [classes, formData.courseId]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const { courseId, ...studentData } = formData;
        onSave(studentData);
        onClose();
    };

    return (
        <Modal isOpen={true} onClose={onClose} title="Add New Student">
            <form onSubmit={handleSubmit} className="space-y-4">
                <input type="text" placeholder="Full Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full p-2 border rounded" required />
                <input type="text" placeholder="Enrollment No" value={formData.enrollmentNo} onChange={e => setFormData({...formData, enrollmentNo: e.target.value})} className="w-full p-2 border rounded" required />
                <input type="email" placeholder="Email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-2 border rounded" required />
                <input type="tel" placeholder="Phone No" value={formData.phoneNo} onChange={e => setFormData({...formData, phoneNo: e.target.value})} className="w-full p-2 border rounded" required />
                <select value={formData.courseId} onChange={e => setFormData({...formData, courseId: e.target.value, classId: ''})} className="w-full p-2 border rounded" required>
                    <option value="">Select Course</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={formData.classId} onChange={e => setFormData({...formData, classId: e.target.value})} className="w-full p-2 border rounded" required disabled={!formData.courseId}>
                    <option value="">Select Class</option>
                    {availableClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="text" placeholder="Batch (e.g., Batch A)" value={formData.batch} onChange={e => setFormData({...formData, batch: e.target.value})} className="w-full p-2 border rounded" required />
                <div className="flex justify-end pt-2">
                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Student</button>
                </div>
            </form>
        </Modal>
    );
};

const TeacherFormModal: FC<{ onClose: () => void, onSave: (teacher: Omit<Teacher, 'id'>) => void }> = ({ onClose, onSave }) => {
    const [formData, setFormData] = useState({ name: '', designation: '', joiningDate: '' });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(formData);
        onClose();
    };

    return (
        <Modal isOpen={true} onClose={onClose} title="Add New Teacher">
            <form onSubmit={handleSubmit} className="space-y-4">
                <input type="text" placeholder="Full Name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full p-2 border rounded" required />
                <input type="text" placeholder="Designation" value={formData.designation} onChange={e => setFormData({ ...formData, designation: e.target.value })} className="w-full p-2 border rounded" required />
                <input type="date" placeholder="Joining Date" value={formData.joiningDate} onChange={e => setFormData({ ...formData, joiningDate: e.target.value })} className="w-full p-2 border rounded" required />
                 <div className="flex justify-end pt-2">
                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Add Teacher</button>
                </div>
            </form>
        </Modal>
    );
};

const EditRecords: FC = () => {
    const { courses, classes, subjects, students, attendanceRecords, setAttendanceRecords, marksRecords, setMarksRecords } = useAppData();
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedClass, setSelectedClass] = useState('');
    const [view, setView] = useState<'attendance' | 'marks'>('attendance');

    const [selectedSubject, setSelectedSubject] = useState('');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedBatch, setSelectedBatch] = useState('');

    const classOptions = useMemo(() => classes.filter(c => c.courseId === selectedCourse), [classes, selectedCourse]);
    const subjectOptions = useMemo(() => subjects.filter(s => s.classId === selectedClass), [subjects, selectedClass]);
    const currentSubject = useMemo(() => subjects.find(s => s.id === selectedSubject), [subjects, selectedSubject]);
    
    const studentOptions = useMemo(() => {
        let filtered = students.filter(s => s.classId === selectedClass);
        if (currentSubject?.type === 'practical' && selectedBatch) {
            filtered = filtered.filter(s => s.batch === selectedBatch);
        }
        return filtered;
    }, [students, selectedClass, currentSubject, selectedBatch]);
    
// FIX: Using a strongly-typed constant for mark types to prevent type errors.
    const markTypes = ['internal1', 'internal2', 'internal3', 'remedial1', 'remedial2'] as const;

    const handleAttendanceChange = (studentId: number, status: 'present' | 'absent') => {
        const record = attendanceRecords.find(r => r.studentId === studentId && r.subjectId === selectedSubject && r.date === selectedDate && r.batch === (selectedBatch || undefined));
        if (record) {
             setAttendanceRecords(attendanceRecords.map(r => r.id === record.id ? { ...r, status } : r));
        } else {
            // This case should ideally not happen if form is controlled properly, but as a fallback
            const newRecord = {
                id: attendanceRecords.length + 1,
                studentId,
                subjectId: selectedSubject,
                date: selectedDate,
                topic: 'Admin Edit',
                status,
                batch: selectedBatch || undefined,
                locked: false,
            };
            setAttendanceRecords([...attendanceRecords, newRecord]);
        }
    };
    
    const handleUnlock = (recordId: number, type: 'attendance' | 'marks') => {
        if (type === 'attendance') {
            setAttendanceRecords(attendanceRecords.map(r => r.id === recordId ? { ...r, locked: false } : r));
        } else {
            setMarksRecords(marksRecords.map(r => r.id === recordId ? { ...r, locked: false } : r));
        }
        alert('Record unlocked.');
    };
    
     const handleMarksChange = (studentId: number, markType: keyof MarksRecord, value: string) => {
        const record = marksRecords.find(r => r.studentId === studentId && r.subjectId === selectedSubject);
        const numValue = value === '' ? undefined : parseInt(value, 10);

        if (record) {
            setMarksRecords(marksRecords.map(r => r.id === record.id ? { ...r, [markType]: numValue } : r));
        } else {
            const newRecord: MarksRecord = {
                id: marksRecords.length + 1,
                studentId,
                subjectId: selectedSubject,
                locked: false,
                [markType]: numValue
            };
            setMarksRecords([...marksRecords, newRecord]);
        }
    };


    return (
         <Card title="Edit Student Records">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <select value={selectedCourse} onChange={e => { setSelectedCourse(e.target.value); setSelectedClass(''); setSelectedSubject('');}} className="p-2 border rounded">
                    <option value="">Select Course</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedSubject(''); }} className="p-2 border rounded" disabled={!selectedCourse}>
                    <option value="">Select Class</option>
                    {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <div className="flex space-x-2 border rounded p-1 bg-gray-100 justify-center">
                    <button onClick={() => setView('attendance')} className={`w-full px-3 py-1 text-sm rounded ${view === 'attendance' ? 'bg-indigo-600 text-white shadow' : 'bg-transparent text-gray-600'}`}>Attendance</button>
                    <button onClick={() => setView('marks')} className={`w-full px-3 py-1 text-sm rounded ${view === 'marks' ? 'bg-indigo-600 text-white shadow' : 'bg-transparent text-gray-600'}`}>Marks</button>
                </div>
            </div>
             {selectedClass && (
                 <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        {view === 'attendance' && <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="p-2 border rounded" />}
                        <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} className="p-2 border rounded">
                           <option value="">Select Subject</option>
                           {subjectOptions.map(s => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}
                        </select>
                         {currentSubject?.type === 'practical' && (
                             <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)} className="p-2 border rounded">
                                 <option value="">Select Batch</option>
                                 {currentSubject.batches?.map(b => <option key={b} value={b}>{b}</option>)}
                             </select>
                         )}
                    </div>
                    {selectedSubject && (
                        <div className="overflow-x-auto mt-4">
                            {view === 'attendance' ? (
                                <table className="min-w-full bg-white text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Student</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Status</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                    {studentOptions.map(student => {
                                        const record = attendanceRecords.find(r => r.studentId === student.id && r.subjectId === selectedSubject && r.date === selectedDate && r.batch === (selectedBatch || undefined));
                                        return (
                                            <tr key={student.id}>
                                                <td className="py-2 px-4 text-gray-800 font-medium">{student.name}</td>
                                                <td className="py-2 px-4">
                                                    <select
                                                        value={record?.status || 'absent'}
                                                        onChange={e => handleAttendanceChange(student.id, e.target.value as 'present' | 'absent')}
                                                        className="p-1 border rounded"
                                                    >
                                                        <option value="present">Present</option>
                                                        <option value="absent">Absent</option>
                                                    </select>
                                                </td>
                                                <td className="py-2 px-4">
                                                    {record?.locked && <button onClick={() => handleUnlock(record.id, 'attendance')} className="bg-yellow-500 text-white px-2 py-1 text-xs rounded hover:bg-yellow-600">Unlock</button>}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    </tbody>
                                </table>
                            ) : (
                                <table className="min-w-full bg-white text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Student</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Internal 1</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Internal 2</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Internal 3</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Remedial 1</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Remedial 2</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                      {studentOptions.map(student => {
                                          const record = marksRecords.find(r => r.studentId === student.id && r.subjectId === selectedSubject);
                                          return (
                                              <tr key={student.id}>
                                                  <td className="py-2 px-4 text-gray-800 font-medium">{student.name}</td>
                                                   {markTypes.map(mt => (
                                                        <td key={mt} className="py-2 px-4">
                                                          <input 
                                                              type="number" 
                                                              value={record?.[mt] ?? ''} 
                                                              onChange={e => handleMarksChange(student.id, mt, e.target.value)}
                                                              className="w-20 p-1 border rounded"
                                                          />
                                                        </td>
                                                   ))}
                                                  <td className="py-2 px-4">
                                                     {record?.locked && <button onClick={() => handleUnlock(record.id, 'marks')} className="bg-yellow-500 text-white px-2 py-1 text-xs rounded hover:bg-yellow-600">Unlock</button>}
                                                  </td>
                                              </tr>
                                          );
                                      })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}
                 </>
             )}
        </Card>
    );
};


const ManageAcademicYear: FC = () => {
    const { courses, classes, students, setStudents } = useAppData();
    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [selectedClassId, setSelectedClassId] = useState('');
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    
    const courseOptions = useMemo(() => courses, [courses]);
    const classOptions = useMemo(() => classes.filter(c => c.courseId === selectedCourseId), [classes, selectedCourseId]);
    const studentsInClass = useMemo(() => students.filter(s => s.classId === selectedClassId), [students, selectedClassId]);

    const { nextClass, currentClass } = useMemo(() => {
        const currentClass = classes.find(c => c.id === selectedClassId);
        if (!currentClass) return { nextClass: null, currentClass: null };

        const course = courses.find(c => c.id === currentClass.courseId);
        if (!course) return { nextClass: null, currentClass };

        let currentNumber = 0;
        let nextNumber = 0;
        
        if (course.type === 'semester') {
            currentNumber = parseInt(currentClass.name.split(' ')[1]);
            nextNumber = currentNumber + 1;
            const nextClassName = `Semester ${nextNumber}`;
            const nextClass = classes.find(c => c.courseId === currentClass.courseId && c.name === nextClassName);
            return { nextClass, currentClass };
        } else { // yearly
            currentNumber = parseInt(currentClass.name);
            nextNumber = currentNumber + 1;
            const suffix = nextNumber === 1 ? 'st' : nextNumber === 2 ? 'nd' : nextNumber === 3 ? 'rd' : 'th';
            const nextClassName = `${nextNumber}${suffix} Year`;
            const nextClass = classes.find(c => c.courseId === currentClass.courseId && c.name === nextClassName);
            return { nextClass, currentClass };
        }
    }, [selectedClassId, classes, courses]);


    const handlePromote = () => {
        if (!nextClass || studentsInClass.length === 0) return;

        setStudents(currentStudents => 
            currentStudents.map(student => 
                studentsInClass.some(s => s.id === student.id)
                    ? { ...student, classId: nextClass.id }
                    : student
            )
        );
        setFeedback(`Successfully promoted ${studentsInClass.length} students to ${nextClass.name}.`);
        setIsConfirmModalOpen(false);
        setSelectedClassId(''); // Reset selection
        setTimeout(() => setFeedback(null), 5000);
    };

    return (
        <Card title="Academic Promotion">
            {feedback && <div className="p-3 mb-4 rounded-lg text-center text-sm bg-green-100 text-green-800">{feedback}</div>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <select value={selectedCourseId} onChange={e => { setSelectedCourseId(e.target.value); setSelectedClassId(''); }} className="p-2 border rounded">
                    <option value="">Select Course</option>
                    {courseOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selectedClassId} onChange={e => setSelectedClassId(e.target.value)} className="p-2 border rounded" disabled={!selectedCourseId}>
                    <option value="">Select Class to Promote</option>
                    {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </div>
            {selectedClassId && (
                <div>
                    <h4 className="font-semibold text-gray-700">Students in {currentClass?.name} ({studentsInClass.length})</h4>
                    <ul className="text-sm text-gray-600 mt-2 max-h-40 overflow-y-auto border p-2 rounded-md">
                        {studentsInClass.map(s => <li key={s.id}>{s.name} ({s.enrollmentNo})</li>)}
                        {studentsInClass.length === 0 && <li className="text-gray-400">No students in this class.</li>}
                    </ul>
                    <div className="mt-4 text-center">
                        {nextClass ? (
                            <button 
                                onClick={() => setIsConfirmModalOpen(true)}
                                className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 disabled:bg-gray-300"
                                disabled={studentsInClass.length === 0}
                            >
                                Promote Students to {nextClass.name}
                            </button>
                        ) : (
                            <p className="font-semibold text-gray-500">This is the final class. No further promotion available.</p>
                        )}
                    </div>
                </div>
            )}
            <Modal isOpen={isConfirmModalOpen} onClose={() => setIsConfirmModalOpen(false)} title="Confirm Promotion" size="md">
                <p>Are you sure you want to promote all {studentsInClass.length} students from <strong>{currentClass?.name}</strong> to <strong>{nextClass?.name}</strong>? This action cannot be undone.</p>
                <div className="flex justify-end pt-4 space-x-2">
                    <button onClick={() => setIsConfirmModalOpen(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancel</button>
                    <button onClick={handlePromote} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Confirm & Promote</button>
                </div>
            </Modal>
        </Card>
    );
};


const AdminDashboard: FC = () => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                <ManageCourses />
                <ManageAcademicYear />
                <EditRecords />
            </div>
            <div className="lg:col-span-1">
                 <ManageUsers />
            </div>
        </div>
    );
};

// --- TEACHER COMPONENTS ---
const ManageAttendance: FC = () => {
    // FIX: Add `teachers` to the destructuring from useAppData to access teacher data.
    const { courses, classes, subjects, students, attendanceRecords, setAttendanceRecords, loggedInUser, teachers } = useAppData();
    const [selected, setSelected] = useState({ course: '', class: '', subject: '', subjectType: '', batch: '' });
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [time, setTime] = useState(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    const [topic, setTopic] = useState('');
    const [attendanceData, setAttendanceData] = useState<Record<number, 'present' | 'absent'>>({});
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error', message: string } | null>(null);
    const [showConfirm, setShowConfirm] = useState(false);
    const [confirmAction, setConfirmAction] = useState<'submit' | 'lock' | null>(null);


    const teacher = useMemo(() => teachers.find(t => t.id === loggedInUser?.teacherId), [loggedInUser, teachers]);
    // For demo, assume teacher teaches all subjects. In real app, this would be mapped.
    const classOptions = useMemo(() => [...new Set(classes.map(c => c.courseId))].map(courseId => courses.find(c => c.id === courseId)).filter(Boolean) as Course[], [classes, courses]);

    const filteredClasses = useMemo(() => classes.filter(c => c.courseId === selected.course), [classes, selected.course]);
    const filteredSubjects = useMemo(() => {
        let subs = subjects.filter(s => s.classId === selected.class);
        if (selected.subjectType) {
            subs = subs.filter(s => s.type === selected.subjectType);
        }
        return subs;
    }, [subjects, selected.class, selected.subjectType]);
    
    const currentSubject = useMemo(() => subjects.find(s => s.id === selected.subject), [subjects, selected.subject]);

    const studentList = useMemo(() => {
        let sList = students.filter(s => s.classId === selected.class);
        if (currentSubject?.type === 'practical' && selected.batch) {
            sList = sList.filter(s => s.batch === selected.batch);
        }
        return sList;
    }, [students, selected.class, currentSubject, selected.batch]);
    
    useEffect(() => {
        if (studentList.length > 0) {
            const existingRecords = attendanceRecords.filter(r => r.subjectId === selected.subject && r.date === date && r.batch === (selected.batch || undefined));
            const initialData = studentList.reduce((acc, student) => {
                const record = existingRecords.find(r => r.studentId === student.id);
                acc[student.id] = record?.status || 'present';
                return acc;
            }, {} as Record<number, 'present' | 'absent'>);
            setAttendanceData(initialData);
        } else {
            setAttendanceData({});
        }
    }, [studentList, selected.subject, date, selected.batch, attendanceRecords]);


    const isLocked = useMemo(() => {
        return attendanceRecords.some(r => r.subjectId === selected.subject && r.date === date && r.batch === (selected.batch || undefined) && r.locked);
    }, [attendanceRecords, selected.subject, date, selected.batch]);


    const handleAttendanceChange = (studentId: number, status: 'present' | 'absent') => {
        setAttendanceData(prev => ({ ...prev, [studentId]: status }));
    };
    
    const confirmSubmission = (action: 'submit' | 'lock') => {
        if (!topic) {
            setFeedback({ type: 'error', message: 'Topic is required.' });
            return;
        }
        setConfirmAction(action);
        setShowConfirm(true);
    };

    const handleSubmit = (lockRecords: boolean) => {
        const newRecords: AttendanceRecord[] = [];
        const updatedRecords: AttendanceRecord[] = [];

        studentList.forEach(student => {
            const existingRecord = attendanceRecords.find(r => r.studentId === student.id && r.subjectId === selected.subject && r.date === date && r.batch === (selected.batch || undefined));
            
            if (existingRecord) {
                updatedRecords.push({ ...existingRecord, status: attendanceData[student.id], topic, time: currentSubject?.type === 'practical' ? time : undefined, locked: lockRecords || existingRecord.locked });
            } else {
                newRecords.push({
                    id: Date.now() + student.id, // simple unique id
                    studentId: student.id,
                    subjectId: selected.subject,
                    date,
                    time: currentSubject?.type === 'practical' ? time : undefined,
                    topic,
                    status: attendanceData[student.id],
                    batch: selected.batch || undefined,
                    locked: lockRecords,
                });
            }
        });

        const unchangedRecords = attendanceRecords.filter(r => !updatedRecords.some(ur => ur.id === r.id));
        setAttendanceRecords([...unchangedRecords, ...updatedRecords, ...newRecords]);
        setFeedback({ type: 'success', message: `Attendance ${lockRecords ? 'submitted and locked' : 'saved'} successfully!` });
        setShowConfirm(false);
        setConfirmAction(null);
        setTimeout(() => setFeedback(null), 3000);
    };

    return (
        <Card title={`Manage Attendance`}>
            {feedback && <div className={`p-3 mb-4 rounded-lg text-center text-sm ${feedback.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{feedback.message}</div>}
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                 <select value={selected.course} onChange={e => setSelected({ ...selected, course: e.target.value, class: '', subject: '' })} className="p-2 border rounded">
                    <option value="">Select Course</option>
                    {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selected.class} onChange={e => setSelected({ ...selected, class: e.target.value, subject: '' })} className="p-2 border rounded" disabled={!selected.course}>
                    <option value="">Select Class</option>
                    {filteredClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selected.subjectType} onChange={e => setSelected({ ...selected, subjectType: e.target.value, subject: '' })} className="p-2 border rounded" disabled={!selected.class}>
                    <option value="">All Subject Types</option>
                    <option value="theory">Theory</option>
                    <option value="practical">Practical</option>
                </select>
                <select value={selected.subject} onChange={e => setSelected({ ...selected, subject: e.target.value })} className="p-2 border rounded md:col-span-2 lg:col-span-1" disabled={!selected.class}>
                    <option value="">Select Subject</option>
                    {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}
                </select>
                 {currentSubject?.type === 'practical' && (
                    <select value={selected.batch} onChange={e => setSelected({ ...selected, batch: e.target.value })} className="p-2 border rounded">
                        <option value="">Select Batch</option>
                        {currentSubject.batches?.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                )}
            </div>

            {selected.subject && (
                 <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 p-4 border rounded-lg bg-gray-50">
                        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="p-2 border rounded" disabled={isLocked} />
                        {currentSubject?.type === 'practical' && (
                           <input type="time" value={time} onChange={e => setTime(e.target.value)} className="p-2 border rounded" disabled={isLocked} />
                        )}
                        <input type="text" placeholder="Topic Covered" value={topic} onChange={e => setTopic(e.target.value)} className="p-2 border rounded" disabled={isLocked} />
                    </div>

                    {isLocked ? (
                        <div className="p-4 bg-yellow-100 text-yellow-800 rounded-lg text-center flex items-center justify-center space-x-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                          <span>This attendance record is locked and cannot be edited.</span>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full bg-white text-sm">
                                <thead className="bg-gray-100">
                                    <tr>
                                        <th className="py-2 px-4 text-left font-semibold text-gray-600">Student Name</th>
                                        <th className="py-2 px-4 text-left font-semibold text-gray-600">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {studentList.map(student => (
                                        <tr key={student.id} className={`${attendanceData[student.id] === 'absent' ? 'bg-red-50' : ''}`}>
                                            <td className="py-2 px-4 text-gray-800 font-medium">{student.name}</td>
                                            <td className="py-2 px-4">
                                                <div className="flex space-x-2">
                                                     <button onClick={() => handleAttendanceChange(student.id, 'present')} className={`px-3 py-1 text-xs rounded-md ${attendanceData[student.id] === 'present' ? 'bg-green-500 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Present</button>
                                                     <button onClick={() => handleAttendanceChange(student.id, 'absent')} className={`px-3 py-1 text-xs rounded-md ${attendanceData[student.id] === 'absent' ? 'bg-red-500 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Absent</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                             <div className="mt-4 flex justify-end space-x-2">
                                <button onClick={() => confirmSubmission('submit')} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Save</button>
                                <button onClick={() => confirmSubmission('lock')} className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 flex items-center space-x-1"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg><span>Submit & Lock</span></button>
                            </div>
                        </div>
                    )}
                 </>
            )}

            <Modal isOpen={showConfirm} onClose={() => setShowConfirm(false)} title="Confirm Action" size="md">
                <p>Are you sure you want to {confirmAction === 'lock' ? 'submit and lock these records? You will not be able to edit them later.' : 'save these records?'}</p>
                 <div className="flex justify-end pt-4 space-x-2">
                    <button onClick={() => setShowConfirm(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancel</button>
                    <button onClick={() => handleSubmit(confirmAction === 'lock')} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Confirm</button>
                </div>
            </Modal>
        </Card>
    );
};


const ManageMarks: FC = () => {
    // FIX: Add `teachers` to the destructuring from useAppData to access teacher data.
    const { courses, classes, subjects, students, marksRecords, setMarksRecords, loggedInUser, teachers } = useAppData();
    const [selected, setSelected] = useState({ course: '', class: '', subject: '', subjectType: '', batch: '' });
    const [marksData, setMarksData] = useState<Record<number, Partial<MarksRecord>>>({});
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error', message: string } | null>(null);
    const [showConfirm, setShowConfirm] = useState(false);
    const [confirmAction, setConfirmAction] = useState<'submit' | 'lock' | null>(null);

    const teacher = useMemo(() => teachers.find(t => t.id === loggedInUser?.teacherId), [loggedInUser, teachers]);
    const classOptions = useMemo(() => [...new Set(classes.map(c => c.courseId))].map(courseId => courses.find(c => c.id === courseId)).filter(Boolean) as Course[], [classes, courses]);

    const filteredClasses = useMemo(() => classes.filter(c => c.courseId === selected.course), [classes, selected.course]);
    const filteredSubjects = useMemo(() => {
        let subs = subjects.filter(s => s.classId === selected.class);
        if (selected.subjectType) {
            subs = subs.filter(s => s.type === selected.subjectType);
        }
        return subs;
    }, [subjects, selected.class, selected.subjectType]);
    
    const currentSubject = useMemo(() => subjects.find(s => s.id === selected.subject), [subjects, selected.subject]);
    const currentCourse = useMemo(() => courses.find(c => c.id === selected.course), [courses, selected.course]);

    const studentList = useMemo(() => {
        let sList = students.filter(s => s.classId === selected.class);
        if (currentSubject?.type === 'practical' && selected.batch) {
            sList = sList.filter(s => s.batch === selected.batch);
        }
        return sList;
    }, [students, selected.class, currentSubject, selected.batch]);

    const isLocked = useMemo(() => {
        return marksRecords.some(r => studentList.some(s => s.id === r.studentId) && r.subjectId === selected.subject && r.locked);
    }, [marksRecords, studentList, selected.subject]);
    
    useEffect(() => {
        if(studentList.length > 0 && selected.subject) {
            const initialData = studentList.reduce((acc, student) => {
                const record = marksRecords.find(r => r.studentId === student.id && r.subjectId === selected.subject);
                acc[student.id] = record || {};
                return acc;
            }, {} as Record<number, Partial<MarksRecord>>);
            setMarksData(initialData);
        } else {
            setMarksData({});
        }
    }, [studentList, selected.subject, marksRecords]);
    
    const handleMarksChange = (studentId: number, markType: keyof Omit<MarksRecord, 'id' | 'studentId' | 'subjectId' | 'locked'>, value: string) => {
        const numValue = value === '' ? undefined : parseInt(value, 10);
        
        if (currentCourse && numValue !== undefined && (numValue < 0 || numValue > currentCourse.maxMarks)) {
            setFeedback({ type: 'error', message: `Marks must be between 0 and ${currentCourse.maxMarks}.` });
            setTimeout(() => setFeedback(null), 3000);
            return;
        }

        setMarksData(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                [markType]: numValue
            }
        }));
    };
    
    const confirmSubmission = (action: 'submit' | 'lock') => {
        setConfirmAction(action);
        setShowConfirm(true);
    };

    const handleSubmit = (lockRecords: boolean) => {
        const newRecords: MarksRecord[] = [];
        const updatedRecords: MarksRecord[] = [];

        Object.entries(marksData).forEach(([studentIdStr, studentMarks]) => {
            const studentId = parseInt(studentIdStr, 10);
            const existingRecord = marksRecords.find(r => r.studentId === studentId && r.subjectId === selected.subject);

            if (existingRecord) {
                updatedRecords.push({ ...existingRecord, ...studentMarks, locked: lockRecords || existingRecord.locked });
            } else if (Object.keys(studentMarks).length > 2) { // more than id, subjectId
                newRecords.push({
                    id: Date.now() + studentId,
                    studentId,
                    subjectId: selected.subject,
                    ...studentMarks,
                    locked: lockRecords
                } as MarksRecord);
            }
        });

        const unchangedRecords = marksRecords.filter(r => !updatedRecords.some(ur => ur.id === r.id));
        setMarksRecords([...unchangedRecords, ...updatedRecords, ...newRecords]);
        setFeedback({ type: 'success', message: `Marks ${lockRecords ? 'submitted and locked' : 'saved'} successfully!` });
        setShowConfirm(false);
        setConfirmAction(null);
        setTimeout(() => setFeedback(null), 3000);
    };
    
    // FIX: Use a strongly-typed array for mark types to ensure type safety.
    const markTypes: Array<'internal1' | 'internal2' | 'internal3' | 'remedial1' | 'remedial2'> = currentCourse?.type === 'yearly'
        ? ['internal1', 'internal2', 'internal3', 'remedial1', 'remedial2']
        : ['internal1', 'internal2', 'remedial1', 'remedial2'];

    return (
        <Card title={`Manage Marks`}>
            {feedback && <div className={`p-3 mb-4 rounded-lg text-center text-sm ${feedback.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{feedback.message}</div>}
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                 <select value={selected.course} onChange={e => setSelected({ ...selected, course: e.target.value, class: '', subject: '' })} className="p-2 border rounded">
                    <option value="">Select Course</option>
                    {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selected.class} onChange={e => setSelected({ ...selected, class: e.target.value, subject: '' })} className="p-2 border rounded" disabled={!selected.course}>
                    <option value="">Select Class</option>
                    {filteredClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selected.subjectType} onChange={e => setSelected({ ...selected, subjectType: e.target.value, subject: '' })} className="p-2 border rounded" disabled={!selected.class}>
                    <option value="">All Subject Types</option>
                    <option value="theory">Theory</option>
                    <option value="practical">Practical</option>
                </select>
                <select value={selected.subject} onChange={e => setSelected({ ...selected, subject: e.target.value })} className="p-2 border rounded md:col-span-2 lg:col-span-1" disabled={!selected.class}>
                    <option value="">Select Subject</option>
                    {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}
                </select>
                 {currentSubject?.type === 'practical' && (
                    <select value={selected.batch} onChange={e => setSelected({ ...selected, batch: e.target.value })} className="p-2 border rounded">
                        <option value="">Select Batch</option>
                        {currentSubject.batches?.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                )}
            </div>
            
            {selected.subject && (
                 <>
                    {isLocked ? (
                        <div className="p-4 bg-yellow-100 text-yellow-800 rounded-lg text-center flex items-center justify-center space-x-2">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                            <span>These marks are locked and cannot be edited.</span>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                           <table className="min-w-full bg-white text-sm">
                                <thead className="bg-gray-100">
                                    <tr>
                                        <th className="py-2 px-4 text-left font-semibold text-gray-600">Student Name</th>
                                        {markTypes.map(mt => <th key={mt} className="py-2 px-4 text-left font-semibold text-gray-600 capitalize">{mt.replace('ial','ial ')}</th>)}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                {studentList.map(student => (
                                    <tr key={student.id}>
                                        <td className="py-2 px-4 font-medium text-gray-800">{student.name}</td>
                                        {markTypes.map(mt => (
                                            <td key={mt} className="py-2 px-4">
                                                <input
                                                    type="number"
                                                    value={marksData[student.id]?.[mt] ?? ''}
                                                    onChange={(e) => handleMarksChange(student.id, mt, e.target.value)}
                                                    className="w-24 p-1 border rounded"
                                                    max={currentCourse?.maxMarks}
                                                    min="0"
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                                </tbody>
                           </table>
                           <div className="mt-4 flex justify-end space-x-2">
                                <button onClick={() => confirmSubmission('submit')} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Save Marks</button>
                                <button onClick={() => confirmSubmission('lock')} className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 flex items-center space-x-1"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg><span>Save & Lock</span></button>
                            </div>
                        </div>
                    )}
                 </>
            )}
            <Modal isOpen={showConfirm} onClose={() => setShowConfirm(false)} title="Confirm Action" size="md">
                 <p>Are you sure you want to {confirmAction === 'lock' ? 'submit and lock these marks? You will not be able to edit them later.' : 'save these marks?'}</p>
                 <div className="flex justify-end pt-4 space-x-2">
                    <button onClick={() => setShowConfirm(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancel</button>
                    <button onClick={() => handleSubmit(confirmAction === 'lock')} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Confirm</button>
                </div>
            </Modal>
        </Card>
    );
};


const TeacherDashboard: FC = () => {
    return (
        <div className="space-y-6">
            <ManageAttendance />
            <ManageMarks />
        </div>
    );
};

// --- PRINCIPAL COMPONENTS ---

const StudentDetailModal: FC<{ student: Student; onClose: () => void; }> = ({ student, onClose }) => {
    const { classes, courses } = useAppData();
    const studentClass = classes.find(c => c.id === student.classId);
    const studentCourse = courses.find(c => c.id === studentClass?.courseId);

    return (
        <Modal isOpen={true} onClose={onClose} title={`Details for ${student.name}`} size="xl">
            <div className="space-y-4">
                <div>
                    <h4 className="font-semibold text-lg text-gray-700">Student Information</h4>
                    <div className="text-sm grid grid-cols-2 gap-x-4 gap-y-1 mt-2">
                        <p><strong>Enrollment No:</strong> {student.enrollmentNo}</p>
                        <p><strong>Course:</strong> {studentCourse?.name}</p>
                        <p><strong>Class:</strong> {studentClass?.name}</p>
                        <p><strong>Batch:</strong> {student.batch}</p>
                        <p><strong>Email:</strong> {student.email}</p>
                        <p><strong>Phone:</strong> {student.phoneNo}</p>
                    </div>
                </div>
                <DetailedAttendanceView studentId={student.id} />
            </div>
        </Modal>
    );
};


const AnalyticsDashboard: FC = () => {
    const { courses, classes, students, attendanceRecords, marksRecords, subjects } = useAppData();
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedClass, setSelectedClass] = useState('');
    const [detailedStudent, setDetailedStudent] = useState<Student | null>(null);

    const classOptions = useMemo(() => classes.filter(c => c.courseId === selectedCourse), [classes, selectedCourse]);
    const studentList = useMemo(() => students.filter(s => s.classId === selectedClass), [students, selectedClass]);
    const course = useMemo(() => courses.find(c => c.id === selectedCourse), [courses, selectedCourse]);
    const classSubjects = useMemo(() => subjects.filter(s => s.classId === selectedClass), [subjects, selectedClass]);

    const analyticsData = useMemo(() => {
        if (!course) return [];
        return studentList.map(student => {
            const totalClasses = attendanceRecords.filter(r => r.studentId === student.id && classSubjects.some(s => s.id === r.subjectId)).length;
            const presentClasses = attendanceRecords.filter(r => r.studentId === student.id && classSubjects.some(s => s.id === r.subjectId) && r.status === 'present').length;
            const attendancePercentage = totalClasses > 0 ? (presentClasses / totalClasses) * 100 : 100;

            const studentMarks = classSubjects.map(subject => {
                const record = marksRecords.find(m => m.studentId === student.id && m.subjectId === subject.id);
                return { subject, result: calculateFinalMark(record, course) };
            });

            const failedSubjects = studentMarks.filter(m => m.result.status === 'FAIL').length > 0;
            const lowAttendance = attendancePercentage < 75;

            return {
                student,
                attendancePercentage,
                studentMarks,
                notification: lowAttendance || failedSubjects ? (lowAttendance ? 'Low Attendance' : 'Failing Grades') : null
            };
        });
    }, [studentList, attendanceRecords, marksRecords, classSubjects, course]);
    
     const handleExportAttendance = () => {
        if (!studentList.length) return;
        const headers = ["Enrollment No", "Student Name", "Attendance %"];
        const data = analyticsData.map(d => [d.student.enrollmentNo, d.student.name, d.attendancePercentage.toFixed(2)]);
        exportToCsv(`class_attendance_${selectedClass}`, headers, data);
    };

    const handleExportAttendancePdf = () => {
        if (!studentList.length) return;
        const headers = ["Enrollment No", "Student Name", "Attendance %"];
        const data = analyticsData.map(d => [d.student.enrollmentNo, d.student.name, d.attendancePercentage.toFixed(2)]);
        exportToPdf(`class_attendance_${selectedClass}`, `Class Attendance Report`, headers, data);
    };
    

    return (
        <div className="space-y-6">
            <Card title="Principal's Dashboard & Analytics">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <select value={selectedCourse} onChange={e => { setSelectedCourse(e.target.value); setSelectedClass(''); }} className="p-2 border rounded">
                        <option value="">Select Course</option>
                        {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="p-2 border rounded" disabled={!selectedCourse}>
                        <option value="">Select Class</option>
                        {classOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
            </Card>

            {selectedClass && course && (
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        <Card title="Class Overview" titleAction={
                            <div className="flex space-x-2">
                               <button onClick={handleExportAttendance} className="bg-green-500 text-white px-3 py-1 text-sm rounded-md hover:bg-green-600">Export CSV</button>
                               <button onClick={handleExportAttendancePdf} className="bg-green-700 text-white px-3 py-1 text-sm rounded-md hover:bg-green-800">Export PDF</button>
                            </div>}>
                            <div className="overflow-x-auto">
                               <table className="min-w-full bg-white text-sm">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Student Name</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Attendance %</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Academic Status</th>
                                            <th className="py-2 px-4 text-left font-semibold text-gray-600">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {analyticsData.map(data => (
                                            <tr key={data.student.id}>
                                                <td className="py-2 px-4 font-medium text-gray-800">{data.student.name}</td>
                                                <td className={`py-2 px-4 ${data.attendancePercentage < 75 ? 'text-red-600 font-bold' : ''}`}>{data.attendancePercentage.toFixed(2)}%</td>
                                                <td className={`py-2 px-4 font-semibold ${data.studentMarks.some(m => m.result.status === 'FAIL') ? 'text-red-600' : 'text-green-600'}`}>{data.studentMarks.some(m => m.result.status === 'FAIL') ? 'FAIL' : 'PASS'}</td>
                                                <td className="py-2 px-4"><button onClick={() => setDetailedStudent(data.student)} className="text-indigo-600 hover:underline text-xs">View Details</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                        <ClassMarksheet course={course} students={studentList} subjects={classSubjects} marks={marksRecords} />
                    </div>
                    <div className="lg:col-span-1">
                        <Card title="Notifications">
                             <ul className="space-y-2">
                                 {analyticsData.filter(d => d.notification).map(d => (
                                    <li key={d.student.id} className="p-3 bg-red-50 border-l-4 border-red-500 rounded-r-lg text-sm">
                                        <strong>{d.student.name}:</strong> {d.notification}
                                    </li>
                                 ))}
                                 {analyticsData.every(d => !d.notification) && <p className="text-gray-500 text-sm">No notifications for this class.</p>}
                             </ul>
                        </Card>
                    </div>
                </div>
            )}
             {detailedStudent && <StudentDetailModal student={detailedStudent} onClose={() => setDetailedStudent(null)} />}
        </div>
    );
};

const PrincipalDashboard: FC = () => {
    return (
        <div>
            <AnalyticsDashboard />
        </div>
    );
};

// --- STUDENT COMPONENTS ---

const AttendanceExport: FC<{ studentId: number; subjects: Subject[] }> = ({ studentId, subjects }) => {
    const { attendanceRecords } = useAppData();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const handleExport = (format: 'csv' | 'pdf') => {
        if (!startDate || !endDate) {
            alert("Please select a start and end date.");
            return;
        }

        const filteredRecords = attendanceRecords.filter(r => {
            const recordDate = new Date(r.date);
            return r.studentId === studentId &&
                recordDate >= new Date(startDate) &&
                recordDate <= new Date(endDate);
        }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        if (filteredRecords.length === 0) {
            alert("No attendance records found for the selected date range.");
            return;
        }

        const headers = ["Date", "Subject", "Topic", "Status"];
        const data = filteredRecords.map(r => {
            const subject = subjects.find(s => s.id === r.subjectId);
            return [r.date, subject?.name || 'N/A', r.topic, r.status];
        });

        const filename = `Attendance_Report_${startDate}_to_${endDate}`;
        const title = `Attendance Report (${startDate} to ${endDate})`;
        
        if (format === 'csv') {
            exportToCsv(filename, headers, data);
        } else {
            exportToPdf(filename, title, headers, data);
        }
    };

    return (
        <div className="mt-6 p-4 border rounded-lg bg-gray-50/70">
            <h5 className="font-semibold mb-2 text-gray-700">Export Attendance Report</h5>
            <div className="flex flex-wrap items-center gap-4">
                <div>
                    <label className="text-sm font-medium text-gray-600">Start Date:</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="p-1 border rounded ml-2" />
                </div>
                <div>
                    <label className="text-sm font-medium text-gray-600">End Date:</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="p-1 border rounded ml-2" />
                </div>
                <div className="flex gap-2">
                    <button onClick={() => handleExport('csv')} className="bg-green-500 text-white px-3 py-1 text-sm rounded-md hover:bg-green-600">Export CSV</button>
                    <button onClick={() => handleExport('pdf')} className="bg-green-700 text-white px-3 py-1 text-sm rounded-md hover:bg-green-800">Export PDF</button>
                </div>
            </div>
        </div>
    );
};


const DetailedAttendanceView: FC<{ studentId: number }> = ({ studentId }) => {
    const { attendanceRecords, subjects } = useAppData();
    const studentSubjects = useMemo(() => {
        const subjectIds = [...new Set(attendanceRecords.filter(r => r.studentId === studentId).map(r => r.subjectId))];
        return subjects.filter(s => subjectIds.includes(s.id));
    }, [attendanceRecords, subjects, studentId]);

    return (
        <div>
            <h4 className="font-semibold text-lg text-gray-700 border-t pt-4 mt-4">Detailed Attendance</h4>
            {studentSubjects.length > 0 ? (
                <div className="space-y-3 mt-2">
                    {studentSubjects.map(subject => {
                        const absentRecords = attendanceRecords.filter(r => r.studentId === studentId && r.subjectId === subject.id && r.status === 'absent');
                        return (
                            <div key={subject.id}>
                                <h5 className="font-medium text-gray-600">{subject.name} ({subject.code})</h5>
                                {absentRecords.length > 0 ? (
                                    <ul className="list-disc pl-5 text-sm text-red-600">
                                        {absentRecords.map(r => <li key={r.id}>Absent on {r.date}</li>)}
                                    </ul>
                                ) : (
                                    <p className="pl-5 text-sm text-gray-500">No absences recorded for this subject.</p>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="text-gray-500 mt-2">No attendance data available.</p>
            )}
            <AttendanceExport studentId={studentId} subjects={subjects} />
        </div>
    );
};


const StudentDataView: FC = () => {
    const { loggedInUser, students, classes, courses, attendanceRecords } = useAppData();
    const student = useMemo(() => students.find(s => s.id === loggedInUser?.studentId), [loggedInUser, students]);
    const studentClass = useMemo(() => classes.find(c => c.id === student?.classId), [student, classes]);
    const studentCourse = useMemo(() => courses.find(c => c.id === studentClass?.courseId), [studentClass, courses]);

    const attendanceSummary = useMemo(() => {
        if (!student) return { percentage: 100, total: 0 };
        const records = attendanceRecords.filter(r => r.studentId === student.id);
        const total = records.length;
        if (total === 0) return { percentage: 100, total: 0 };
        const present = records.filter(r => r.status === 'present').length;
        return { percentage: (present / total) * 100, total };
    }, [student, attendanceRecords]);

    if (!student || !studentClass || !studentCourse) return <p>Loading student data...</p>;

    return (
        <div className="space-y-6">
            <Card title="My Profile & Attendance">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="space-y-1">
                        <p><strong>Name:</strong> {student.name}</p>
                        <p><strong>Enrollment No:</strong> {student.enrollmentNo}</p>
                         <p><strong>Email:</strong> {student.email}</p>
                        <p><strong>Phone:</strong> {student.phoneNo}</p>
                    </div>
                    <div className="space-y-1">
                        <p><strong>Course:</strong> {studentCourse.name}</p>
                        <p><strong>Class:</strong> {studentClass.name}</p>
                        <p><strong>Batch:</strong> {student.batch}</p>
                    </div>
                </div>
                 <div className="mt-6 border-t pt-4">
                    <h4 className="font-semibold text-gray-700">Attendance Summary</h4>
                    <p className={`text-3xl font-bold ${attendanceSummary.percentage < 75 ? 'text-red-600' : 'text-green-600'}`}>
                        {attendanceSummary.percentage.toFixed(2)}%
                    </p>
                    <p className="text-sm text-gray-500">Based on {attendanceSummary.total} recorded classes.</p>
                </div>
                <DetailedAttendanceView studentId={student.id}/>
            </Card>
            <StudentMarksheet student={student} course={studentCourse} />
        </div>
    );
};

const StudentMarksheet: FC<{ student: Student; course: Course }> = ({ student, course }) => {
    const { subjects, marksRecords } = useAppData();
    const [showMarksheet, setShowMarksheet] = useState(false);

    const studentSubjects = useMemo(() => subjects.filter(s => s.classId === student.classId), [subjects, student.classId]);
    const marksData = useMemo(() => {
        return studentSubjects.map(subject => {
            const record = marksRecords.find(m => m.studentId === student.id && m.subjectId === subject.id);
            return { subject, record, result: calculateFinalMark(record, course) };
        });
    }, [studentSubjects, marksRecords, student, course]);

    const overall = useMemo(() => {
        const validMarks = marksData.filter(m => m.result.finalMark !== null);
        if (validMarks.length === 0) return { total: 0, percentage: 0, status: 'N/A' };
        const totalMarks = validMarks.reduce((acc, m) => acc + (m.result.finalMark || 0), 0);
        const maxTotalMarks = validMarks.length * course.maxMarks;
        const percentage = (totalMarks / maxTotalMarks) * 100;
        const status = marksData.some(m => m.result.status === 'FAIL') ? 'FAIL' : 'PASS';
        return { total: totalMarks, percentage, status };
    }, [marksData, course]);
    
    const handleExport = (format: 'csv' | 'pdf') => {
        const headers = ["Subject Code", "Subject Name", "Internal 1", "Internal 2", "Internal 3", "Remedial 1", "Remedial 2", "Final Mark", "Status"];
        const data = marksData.map(m => [
            m.subject.code, m.subject.name, m.record?.internal1 ?? 'N/A', m.record?.internal2 ?? 'N/A', m.record?.internal3 ?? 'N/A',
            m.record?.remedial1 ?? 'N/A', m.record?.remedial2 ?? 'N/A', m.result.finalMark ?? 'N/A', m.result.status
        ]);
        const filename = `Marksheet_${student.enrollmentNo}`;
        const title = `Marksheet for ${student.name} (${student.enrollmentNo})`;
        if (format === 'csv') {
            exportToCsv(filename, headers, data);
        } else {
            exportToPdf(filename, title, headers, data);
        }
    };


    return (
        <Card title="My Marks" titleAction={
             <button onClick={() => setShowMarksheet(!showMarksheet)} className="bg-indigo-500 text-white px-4 py-2 rounded-md hover:bg-indigo-600 text-sm">
                {showMarksheet ? 'Hide Full Marksheet' : 'View Full Marksheet'}
            </button>}>
            {showMarksheet && (
                <div className="mt-4 border p-4 rounded-lg">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                           <h4 className="text-xl font-bold text-gray-800">Official Marksheet</h4>
                           <p className="text-gray-600"><strong>{student.name}</strong> ({student.enrollmentNo})</p>
                        </div>
                         <div className="flex space-x-2">
                           <button onClick={() => handleExport('csv')} className="bg-green-500 text-white px-3 py-1 text-sm rounded-md hover:bg-green-600">Export CSV</button>
                           <button onClick={() => handleExport('pdf')} className="bg-green-700 text-white px-3 py-1 text-sm rounded-md hover:bg-green-800">Export PDF</button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-full bg-white text-sm">
                             <thead className="bg-gray-100">
                                <tr>
                                    <th className="py-2 px-4 text-left font-semibold text-gray-600">Subject</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">I1</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">I2</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">I3</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">R1</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">R2</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">Final Mark</th>
                                    <th className="py-2 px-4 text-center font-semibold text-gray-600">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {marksData.map(({ subject, record, result }) => (
                                    <tr key={subject.id}>
                                        <td className="py-2 px-4 text-gray-800">{subject.name} ({subject.code})</td>
                                        <td className="py-2 px-4 text-center text-gray-700">{record?.internal1 ?? '-'}</td>
                                        <td className="py-2 px-4 text-center text-gray-700">{record?.internal2 ?? '-'}</td>
                                        <td className="py-2 px-4 text-center text-gray-700">{record?.internal3 ?? '-'}</td>
                                        <td className="py-2 px-4 text-center text-gray-700">{record?.remedial1 ?? '-'}</td>
                                        <td className="py-2 px-4 text-center text-gray-700">{record?.remedial2 ?? '-'}</td>
                                        <td className={`py-2 px-4 text-center font-bold`}>{result.finalMark ?? 'N/A'}</td>
                                        <td className={`py-2 px-4 text-center font-bold ${result.status === 'PASS' ? 'text-green-600' : 'text-red-600'}`}>{result.status}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                     <div className="mt-4 p-4 bg-gray-100 rounded-lg text-right">
                        <p><strong>Total Marks: </strong> {overall.total.toFixed(2)}</p>
                        <p><strong>Percentage: </strong> {overall.percentage.toFixed(2)}%</p>
                        <p className={`text-xl font-bold ${overall.status === 'PASS' ? 'text-green-600' : 'text-red-600'}`}>Overall Result: {overall.status}</p>
                    </div>
                </div>
            )}
        </Card>
    );
};


const ClassMarksheet: FC<{ course: Course | undefined, students: Student[], subjects: Subject[], marks: MarksRecord[] }> = ({ course, students, subjects, marks }) => {
    // FIX: Get `classes` from context to use for filename/title.
    const { classes } = useAppData();
    if (!course) return null;

    const handleExport = (format: 'csv' | 'pdf') => {
        const headers = ["Student Name", ...subjects.map(s => s.code), "Total", "Percentage", "Result"];
        const data = students.map(student => {
            let total = 0;
            // FIX: Correctly calculate status by checking subject results instead of just marks.
            const studentSubjectResults = subjects.map(subject => {
                const record = marks.find(m => m.studentId === student.id && m.subjectId === subject.id);
                const result = calculateFinalMark(record, course!);
                if (result.finalMark !== null) total += result.finalMark;
                return result;
            });
    
            const studentMarks = studentSubjectResults.map(res => res.finalMark ?? 'N/A');
            const percentageDenominator = subjects.length * course.maxMarks;
            const percentage = percentageDenominator > 0 ? (total / percentageDenominator) * 100 : 0;
            const hasFailed = studentSubjectResults.some(res => res.status === 'FAIL' || res.status === 'N/A');
            const finalStatus = hasFailed ? 'FAIL' : 'PASS';

            return [student.name, ...studentMarks, total.toFixed(2), `${percentage.toFixed(2)}%`, finalStatus];
        });
        
        const className = classes.find(c => c.id === students[0]?.classId)?.name || 'Class';
        const filename = `Marksheet_${className}`;
        const title = `Class Marksheet for ${className}`;
        if (format === 'csv') {
            exportToCsv(filename, headers, data);
        } else {
            exportToPdf(filename, title, headers, data as (string|number)[][]);
        }
    };
    
    return (
        <Card title="Class Marksheet" titleAction={
             <div className="flex space-x-2">
                <button onClick={() => handleExport('csv')} className="bg-green-500 text-white px-3 py-1 text-sm rounded-md hover:bg-green-600">Export CSV</button>
                <button onClick={() => handleExport('pdf')} className="bg-green-700 text-white px-3 py-1 text-sm rounded-md hover:bg-green-800">Export PDF</button>
            </div>}>
             <div className="overflow-x-auto">
                 <table className="min-w-full bg-white text-xs">
                    <thead className="bg-gray-100">
                        <tr>
                            <th className="py-2 px-3 text-left font-semibold text-gray-600">Student Name</th>
                            {subjects.map(s => <th key={s.id} className="py-2 px-3 text-center font-semibold text-gray-600">{s.code}</th>)}
                             <th className="py-2 px-3 text-center font-bold text-gray-700">Total</th>
                             <th className="py-2 px-3 text-center font-bold text-gray-700">%</th>
                             <th className="py-2 px-3 text-center font-bold text-gray-700">Result</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                       {students.map(student => {
                           let totalMarks = 0;
                           let hasFailed = false;

                           const marksCells = subjects.map(subject => {
                               const record = marks.find(m => m.studentId === student.id && m.subjectId === subject.id);
                               const result = calculateFinalMark(record, course);
                               if (result.finalMark !== null) totalMarks += result.finalMark;
                               if(result.status === 'FAIL' || result.status === 'N/A') hasFailed = true;
                               return (
                                   <td key={subject.id} className={`py-2 px-3 text-center ${result.status === 'FAIL' ? 'text-red-600 font-bold' : ''}`}>
                                       {result.finalMark ?? 'N/A'}
                                   </td>
                               );
                           });

                           const percentageDenominator = subjects.length * course.maxMarks;
                           const percentage = percentageDenominator > 0 ? (totalMarks / percentageDenominator) * 100 : 0;
                           const finalStatus = hasFailed ? 'FAIL' : 'PASS';
                           
                           return (
                               <tr key={student.id}>
                                   <td className="py-2 px-3 font-medium text-gray-800">{student.name}</td>
                                   {marksCells}
                                   <td className="py-2 px-3 text-center font-bold">{totalMarks.toFixed(2)}</td>
                                   <td className="py-2 px-3 text-center font-bold">{percentage.toFixed(2)}%</td>
                                   <td className={`py-2 px-3 text-center font-bold ${finalStatus === 'FAIL' ? 'text-red-600' : 'text-green-600'}`}>{finalStatus}</td>
                               </tr>
                           );
                       })}
                    </tbody>
                 </table>
            </div>
        </Card>
    );
};


const StudentDashboard: FC = () => {
    return (
        <div>
            <StudentDataView />
        </div>
    );
};


// --- MAIN APP COMPONENT ---

function App() {
    return (
        <AppDataProvider>
            <Main />
        </AppDataProvider>
    );
}

const Main: FC = () => {
    const { loggedInUser } = useAppData();

    if (!loggedInUser) {
        return <LoginPage />;
    }

    let dashboard;
    switch (loggedInUser.role) {
        case Role.Admin:
            dashboard = <AdminDashboard />;
            break;
        case Role.Teacher:
            dashboard = <TeacherDashboard />;
            break;
        case Role.Principal:
            dashboard = <PrincipalDashboard />;
            break;
        case Role.Student:
            dashboard = <StudentDashboard />;
            break;
        default:
            dashboard = <p>No dashboard available for this role.</p>;
    }

    return <AppShell>{dashboard}</AppShell>;
};

export default App;