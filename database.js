/**
 * Face Recognition Database System
 * Handles storage and retrieval of face data for attendance system
 */

class FaceDatabase {
    constructor() {
        this.students = this.loadFromStorage();
        this.faceDescriptors = new Map();
        this.attendanceRecords = this.loadAttendanceFromStorage();
    }

    // Load students from localStorage
    loadFromStorage() {
        try {
            const stored = localStorage.getItem('faceRecognitionStudents');
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading students from storage:', error);
            return [];
        }
    }

    // Load attendance records from localStorage
    loadAttendanceFromStorage() {
        try {
            const stored = localStorage.getItem('faceRecognitionAttendance');
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading attendance from storage:', error);
            return [];
        }
    }

    // Save students to localStorage
    saveToStorage() {
        try {
            localStorage.setItem('faceRecognitionStudents', JSON.stringify(this.students));
        } catch (error) {
            console.error('Error saving students to storage:', error);
        }
    }

    // Save attendance records to localStorage
    saveAttendanceToStorage() {
        try {
            localStorage.setItem('faceRecognitionAttendance', JSON.stringify(this.attendanceRecords));
        } catch (error) {
            console.error('Error saving attendance to storage:', error);
        }
    }

    // Add a new student with face descriptor
    async addStudent(studentData, faceDescriptor) {
        try {
            const student = {
                id: this.generateId(),
                ...studentData,
                faceDescriptor: Array.from(faceDescriptor), // Convert Float32Array to regular array
                registeredAt: new Date().toISOString(),
                isActive: true
            };

            this.students.push(student);
            this.faceDescriptors.set(student.id, faceDescriptor);
            this.saveToStorage();

            console.log('Student added successfully:', student.name);
            return student;
        } catch (error) {
            console.error('Error adding student:', error);
            throw error;
        }
    }

    // Get all students
    getAllStudents() {
        return this.students.filter(student => student.isActive);
    }

    // Get student by ID
    getStudentById(id) {
        return this.students.find(student => student.id === id && student.isActive);
    }

    // Search students by name or ID
    searchStudents(query) {
        const lowercaseQuery = query.toLowerCase();
        return this.students.filter(student => 
            student.isActive && (
                student.name.toLowerCase().includes(lowercaseQuery) ||
                student.studentId.toLowerCase().includes(lowercaseQuery) ||
                student.class.toLowerCase().includes(lowercaseQuery)
            )
        );
    }

    // Update student information
    updateStudent(id, updateData) {
        const studentIndex = this.students.findIndex(student => student.id === id);
        if (studentIndex !== -1) {
            this.students[studentIndex] = {
                ...this.students[studentIndex],
                ...updateData,
                updatedAt: new Date().toISOString()
            };
            this.saveToStorage();
            return this.students[studentIndex];
        }
        return null;
    }

    // Delete student (soft delete)
    deleteStudent(id) {
        const studentIndex = this.students.findIndex(student => student.id === id);
        if (studentIndex !== -1) {
            this.students[studentIndex].isActive = false;
            this.faceDescriptors.delete(id);
            this.saveToStorage();
            return true;
        }
        return false;
    }

    // Recognize face by comparing descriptors
    async recognizeFace(faceDescriptor, threshold = 0.6) {
        try {
            let bestMatch = null;
            let bestDistance = Infinity;

            for (const student of this.students) {
                if (!student.isActive || !student.faceDescriptor) continue;

                // Convert back to Float32Array for comparison
                const storedDescriptor = new Float32Array(student.faceDescriptor);
                const distance = this.calculateDistance(faceDescriptor, storedDescriptor);

                if (distance < bestDistance && distance < threshold) {
                    bestDistance = distance;
                    bestMatch = {
                        student: student,
                        confidence: 1 - distance, // Convert distance to confidence
                        distance: distance
                    };
                }
            }

            return bestMatch;
        } catch (error) {
            console.error('Error recognizing face:', error);
            return null;
        }
    }

    // Calculate Euclidean distance between face descriptors
    calculateDistance(descriptor1, descriptor2) {
        if (descriptor1.length !== descriptor2.length) {
            throw new Error('Descriptor dimensions do not match');
        }

        let sum = 0;
        for (let i = 0; i < descriptor1.length; i++) {
            const diff = descriptor1[i] - descriptor2[i];
            sum += diff * diff;
        }
        return Math.sqrt(sum);
    }

    // Record attendance
    recordAttendance(studentId, recognitionData = {}) {
        try {
            const student = this.getStudentById(studentId);
            if (!student) {
                throw new Error('Student not found');
            }

            const today = new Date().toDateString();
            const existingRecord = this.attendanceRecords.find(record => 
                record.studentId === studentId && record.date === today
            );

            if (existingRecord) {
                // Update existing record
                existingRecord.timeOut = new Date().toISOString();
                existingRecord.duration = this.calculateDuration(existingRecord.timeIn, existingRecord.timeOut);
            } else {
                // Create new record
                const attendanceRecord = {
                    id: this.generateId(),
                    studentId: studentId,
                    studentName: student.name,
                    studentClass: student.class,
                    date: today,
                    timeIn: new Date().toISOString(),
                    timeOut: null,
                    duration: 0,
                    confidence: recognitionData.confidence || 0,
                    distance: recognitionData.distance || 0,
                    status: 'present'
                };

                this.attendanceRecords.push(attendanceRecord);
            }

            this.saveAttendanceToStorage();
            return this.attendanceRecords[this.attendanceRecords.length - 1];
        } catch (error) {
            console.error('Error recording attendance:', error);
            throw error;
        }
    }

    // Get attendance records for a specific date
    getAttendanceByDate(date = new Date().toDateString()) {
        return this.attendanceRecords.filter(record => record.date === date);
    }

    // Get attendance records for a specific student
    getStudentAttendance(studentId) {
        return this.attendanceRecords.filter(record => record.studentId === studentId);
    }

    // Get attendance statistics
    getAttendanceStats(date = new Date().toDateString()) {
        const todayAttendance = this.getAttendanceByDate(date);
        const totalStudents = this.getAllStudents().length;
        const presentStudents = todayAttendance.length;
        const attendanceRate = totalStudents > 0 ? (presentStudents / totalStudents) * 100 : 0;

        return {
            date: date,
            totalStudents: totalStudents,
            presentStudents: presentStudents,
            absentStudents: totalStudents - presentStudents,
            attendanceRate: Math.round(attendanceRate * 100) / 100
        };
    }

    // Calculate duration between two timestamps
    calculateDuration(timeIn, timeOut) {
        if (!timeIn || !timeOut) return 0;
        const start = new Date(timeIn);
        const end = new Date(timeOut);
        return Math.round((end - start) / (1000 * 60)); // Duration in minutes
    }

    // Generate unique ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Export data for backup
    exportData() {
        return {
            students: this.students,
            attendanceRecords: this.attendanceRecords,
            exportedAt: new Date().toISOString()
        };
    }

    // Import data from backup
    importData(data) {
        try {
            if (data.students) {
                this.students = data.students;
                this.saveToStorage();
            }
            if (data.attendanceRecords) {
                this.attendanceRecords = data.attendanceRecords;
                this.saveAttendanceToStorage();
            }
            return true;
        } catch (error) {
            console.error('Error importing data:', error);
            return false;
        }
    }

    // Clear all data (for testing/reset)
    clearAllData() {
        this.students = [];
        this.faceDescriptors.clear();
        this.attendanceRecords = [];
        this.saveToStorage();
        this.saveAttendanceToStorage();
    }
}

// Create global instance
window.faceDatabase = new FaceDatabase();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FaceDatabase;
}
