package com.example.app;

import com.example.school.Page;
import com.example.school.Student;
import com.example.school.StudentId;
import java.util.List;
import java.util.Optional;

// StudentStore Declares what the service needs to persist students.
public interface StudentStore {
    List<Student> selectStudents(Page page);

    Optional<Student> selectStudent(StudentId id);

    Student insertStudent(Student student);

    Optional<Student> updateStudent(StudentId id, Student student);

    boolean deleteStudent(StudentId id);
}
