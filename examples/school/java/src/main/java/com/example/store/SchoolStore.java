package com.example.store;

import com.example.app.CourseStore;
import com.example.app.StudentStore;
import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.school.Student;
import com.example.school.StudentId;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.hibernate.Session;
import org.hibernate.SessionFactory;
import org.hibernate.Transaction;
import org.hibernate.cfg.Configuration;
import org.hibernate.exception.ConstraintViolationException;
import org.hibernate.query.SelectionQuery;

// SchoolStore Persists students and courses via standalone Hibernate ORM over H2.
public final class SchoolStore implements StudentStore, CourseStore, AutoCloseable {
    private static final String UNIQUE_VIOLATION_SQL_STATE = "23505";

    private final SessionFactory sessions;

    public SchoolStore(SessionFactory sessions) {
        this.sessions = Objects.requireNonNull(sessions, "sessions");
    }

    public static SchoolStore openSchoolStore(Path base) {
        Path resolved = Objects.requireNonNull(base, "base").toAbsolutePath().normalize();
        ensureParentDirectory(resolved);
        String jdbcUrl = "jdbc:h2:file:" + resolved.toString().replace('\\', '/') + ";DB_CLOSE_DELAY=-1";

        Configuration config = new Configuration();
        config.setProperty("hibernate.connection.driver_class", "org.h2.Driver");
        config.setProperty("hibernate.connection.url", jdbcUrl);
        config.setProperty("hibernate.connection.username", "sa");
        config.setProperty("hibernate.connection.password", "");
        config.setProperty("hibernate.hbm2ddl.auto", "update");
        config.setProperty("hibernate.show_sql", "false");
        config.addAnnotatedClass(StudentRow.class);
        config.addAnnotatedClass(CourseRow.class);

        return new SchoolStore(config.buildSessionFactory());
    }

    @Override
    public List<Student> selectStudents(Page page) {
        if (isOffsetBeyondIntRange(page)) {
            return List.of();
        }
        try (Session session = sessions.openSession()) {
            SelectionQuery<StudentRow> query = session.createSelectionQuery(
                    "from StudentRow order by name asc, id asc", StudentRow.class);
            applyPage(query, page);
            return query.getResultList().stream().map(RowCrossings::studentFromRow).toList();
        } catch (RuntimeException ex) {
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public Optional<Student> selectStudent(StudentId id) {
        if (id.value() <= 0) {
            return Optional.empty();
        }
        try (Session session = sessions.openSession()) {
            StudentRow row = session.get(StudentRow.class, id.value());
            return row == null ? Optional.empty() : Optional.of(RowCrossings.studentFromRow(row));
        } catch (RuntimeException ex) {
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public Student insertStudent(Student student) {
        Transaction tx = null;
        try (Session session = sessions.openSession()) {
            tx = session.beginTransaction();
            StudentRow row = RowCrossings.studentToRow(student);
            session.persist(row);
            session.flush();
            tx.commit();
            return RowCrossings.studentFromRow(row);
        } catch (RuntimeException ex) {
            rollbackQuietly(tx);
            throw translateStudentWriteFailure(ex);
        }
    }

    @Override
    public Optional<Student> updateStudent(StudentId id, Student student) {
        if (id.value() <= 0) {
            return Optional.empty();
        }
        Transaction tx = null;
        try (Session session = sessions.openSession()) {
            tx = session.beginTransaction();
            StudentRow existing = session.get(StudentRow.class, id.value());
            if (existing == null) {
                tx.commit();
                return Optional.empty();
            }
            RowCrossings.copyStudentOntoRow(student, existing);
            session.flush();
            tx.commit();
            return Optional.of(RowCrossings.studentFromRow(existing));
        } catch (RuntimeException ex) {
            rollbackQuietly(tx);
            throw translateStudentWriteFailure(ex);
        }
    }

    @Override
    public boolean deleteStudent(StudentId id) {
        if (id.value() <= 0) {
            return false;
        }
        Transaction tx = null;
        try (Session session = sessions.openSession()) {
            tx = session.beginTransaction();
            StudentRow existing = session.get(StudentRow.class, id.value());
            if (existing == null) {
                tx.commit();
                return false;
            }
            session.remove(existing);
            session.flush();
            tx.commit();
            return true;
        } catch (RuntimeException ex) {
            rollbackQuietly(tx);
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public List<Course> selectCourses(Page page) {
        if (isOffsetBeyondIntRange(page)) {
            return List.of();
        }
        try (Session session = sessions.openSession()) {
            SelectionQuery<CourseRow> query = session.createSelectionQuery(
                    "from CourseRow order by code asc, id asc", CourseRow.class);
            applyPage(query, page);
            return query.getResultList().stream().map(RowCrossings::courseFromRow).toList();
        } catch (RuntimeException ex) {
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public Optional<Course> selectCourse(CourseId id) {
        if (id.value() <= 0) {
            return Optional.empty();
        }
        try (Session session = sessions.openSession()) {
            CourseRow row = session.get(CourseRow.class, id.value());
            return row == null ? Optional.empty() : Optional.of(RowCrossings.courseFromRow(row));
        } catch (RuntimeException ex) {
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public Course insertCourse(Course course) {
        Transaction tx = null;
        try (Session session = sessions.openSession()) {
            tx = session.beginTransaction();
            CourseRow row = RowCrossings.courseToRow(course);
            session.persist(row);
            session.flush();
            tx.commit();
            return RowCrossings.courseFromRow(row);
        } catch (RuntimeException ex) {
            rollbackQuietly(tx);
            throw new IllegalStateException("store failed", ex);
        }
    }

    @Override
    public void close() {
        sessions.close();
    }

    private static boolean isOffsetBeyondIntRange(Page page) {
        return page.bounded() && (page.beyondRange() || page.offset() > Integer.MAX_VALUE);
    }

    private static void applyPage(SelectionQuery<?> query, Page page) {
        if (!page.bounded()) {
            return;
        }
        int first = (int) page.offset();
        int max = (int) Math.min(page.size(), Integer.MAX_VALUE);
        query.setFirstResult(first);
        query.setMaxResults(max);
    }

    private static RuntimeException translateStudentWriteFailure(RuntimeException ex) {
        if (isUniqueRutViolation(ex)) {
            return Errors.RUT_TAKEN;
        }
        return new IllegalStateException("store failed", ex);
    }

    private static boolean isUniqueRutViolation(Throwable error) {
        Throwable cursor = error;
        while (cursor != null) {
            if (cursor instanceof ConstraintViolationException) {
                return true;
            }
            if (cursor instanceof SQLException sql
                    && UNIQUE_VIOLATION_SQL_STATE.equals(sql.getSQLState())) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }

    private static void rollbackQuietly(Transaction tx) {
        if (tx != null && tx.isActive()) {
            try {
                tx.rollback();
            } catch (RuntimeException ignored) {
                // Keep the original store failure.
            }
        }
    }

    private static void ensureParentDirectory(Path resolved) {
        Path parent = resolved.getParent();
        if (parent == null) {
            return;
        }
        try {
            Files.createDirectories(parent);
        } catch (IOException ex) {
            throw new IllegalStateException("failed to create database directory", ex);
        }
    }
}
