package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.STUDENTS;

import com.minhaescolinha.core.application.repositories.StudentRepository;
import com.minhaescolinha.core.domain.Student;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqStudents implements StudentRepository {
    private final DSLContext db;

    JooqStudents(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<Student> list(UUID schoolId) {
        return db.selectFrom(STUDENTS).where(STUDENTS.SCHOOL_ID.eq(schoolId))
            .orderBy(STUDENTS.NAME, STUDENTS.ID).fetch(JooqStudents::toDomain);
    }

    @Override
    public Optional<Student> find(UUID schoolId, UUID id) {
        return db.selectFrom(STUDENTS).where(STUDENTS.SCHOOL_ID.eq(schoolId), STUDENTS.ID.eq(id))
            .fetchOptional(JooqStudents::toDomain);
    }

    @Override
    public void insert(Student student) {
        db.insertInto(STUDENTS, STUDENTS.ID, STUDENTS.SCHOOL_ID, STUDENTS.NAME, STUDENTS.BIRTH_DATE, STUDENTS.ACTIVE, STUDENTS.CLASSROOM_ID)
            .values(student.id(), student.schoolId(), student.name(), student.birthDate().orElse(null), student.active(),
                student.classroomId().orElse(null))
            .execute();
    }

    @Override
    public void update(Student student) {
        db.update(STUDENTS).set(STUDENTS.NAME, student.name()).set(STUDENTS.BIRTH_DATE, student.birthDate().orElse(null))
            .set(STUDENTS.ACTIVE, student.active())
            .set(STUDENTS.CLASSROOM_ID, student.classroomId().orElse(null))
            .where(STUDENTS.SCHOOL_ID.eq(student.schoolId()), STUDENTS.ID.eq(student.id())).execute();
    }

    private static Student toDomain(Record row) {
        return new Student(row.get(STUDENTS.ID), row.get(STUDENTS.SCHOOL_ID), row.get(STUDENTS.NAME),
            Optional.ofNullable(row.get(STUDENTS.BIRTH_DATE)), row.get(STUDENTS.ACTIVE), Optional.ofNullable(row.get(STUDENTS.CLASSROOM_ID)));
    }
}
