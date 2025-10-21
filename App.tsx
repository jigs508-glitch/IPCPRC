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
                    <input type="text" placeholder="Batches (e.g., A, B, C)" value={formData.batches} onChange={e => setFormData({ ...formData, batches: e.target.value })} className="w-full p-2 border rounded"/>
                )}
                <div className="flex justify-end pt-2">
                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">{subject ? "Save Changes" : "Add Subject"}</button>
                </div>
            </form>
        </Modal>
    );
};


// --- DASHBOARD COMPONENTS ---

const StudentDashboard: FC = () => {
    const { loggedInUser } = useAppData();
    const student = useAppData().students.find(s => s.id === loggedInUser?.studentId);
    if (!student) return <div>Student data not found.</div>;

    return <Card title={`Welcome, ${student.name}`}><p>This is the Student Dashboard for Roll No: {student.rollNo}</p></Card>;
};

const TeacherDashboard: FC = () => {
    const { loggedInUser } = useAppData();
    const teacher = useAppData().teachers.find(t => t.id === loggedInUser?.teacherId);
    if (!teacher) return <div>Teacher data not found.</div>;

    return <Card title={`Welcome, Prof. ${teacher.name}`}><p>This is the Teacher Dashboard.</p></Card>;
};

const PrincipalDashboard: FC = () => {
    return <Card title="Principal's Overview"><p>This is the Principal Dashboard.</p></Card>;
};

const AdminDashboard: FC = () => {
    return (
        <div className="space-y-8">
            <h2 className="text-3xl font-bold text-gray-900">Admin Dashboard</h2>
            <ManageCourses />
            {/* Other admin management components (Users, Students, Teachers) would go here */}
        </div>
    );
};


// --- MAIN APP COMPONENT ---

const DashboardRouter: FC = () => {
    const { loggedInUser } = useAppData();

    if (!loggedInUser) return <LoginPage />;

    switch (loggedInUser.role) {
        case Role.Admin:
            return <AdminDashboard />;
        case Role.Principal:
            return <PrincipalDashboard />;
        case Role.Teacher:
            return <TeacherDashboard />;
        case Role.Student:
            return <StudentDashboard />;
        default:
            return <div className="text-center p-10">Unknown role.</div>;
    }
};


const App: FC = () => (
    <AppDataProvider>
        <AppShell>
            <DashboardRouter />
        </AppShell>
    </AppDataProvider>
);

export default App;
