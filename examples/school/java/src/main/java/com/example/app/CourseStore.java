package com.example.app;

import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Page;
import java.util.List;
import java.util.Optional;

// CourseStore Declares what the service needs to persist courses.
public interface CourseStore {
    List<Course> selectCourses(Page page);

    Optional<Course> selectCourse(CourseId id);

    Course insertCourse(Course course);
}
