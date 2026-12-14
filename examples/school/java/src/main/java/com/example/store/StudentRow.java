package com.example.store;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// StudentRow Is the ORM storage model for students, isolated inside store.
@Entity
@Table(name = "student_rows")
public class StudentRow {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "rut", nullable = false, unique = true)
    private String rut;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "age", nullable = false)
    private long age;

    @Column(name = "course_id", nullable = false)
    private long courseId;

    protected StudentRow() {}

    public StudentRow(String rut, String name, long age, long courseId) {
        this.rut = rut;
        this.name = name;
        this.age = age;
        this.courseId = courseId;
    }

    public Long getId() {
        return id;
    }

    public String getRut() {
        return rut;
    }

    public void setRut(String rut) {
        this.rut = rut;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public long getAge() {
        return age;
    }

    public void setAge(long age) {
        this.age = age;
    }

    public long getCourseId() {
        return courseId;
    }

    public void setCourseId(long courseId) {
        this.courseId = courseId;
    }
}
