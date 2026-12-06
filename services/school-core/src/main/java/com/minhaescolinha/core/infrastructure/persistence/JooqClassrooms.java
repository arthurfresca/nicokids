package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.CLASSROOMS;

import com.minhaescolinha.core.application.repositories.ClassroomRepository;
import com.minhaescolinha.core.domain.Classroom;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqClassrooms implements ClassroomRepository {
    private final DSLContext db;

    JooqClassrooms(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<Classroom> list(UUID schoolId) {
        return db.selectFrom(CLASSROOMS).where(CLASSROOMS.SCHOOL_ID.eq(schoolId))
            .orderBy(CLASSROOMS.SCHOOL_YEAR.desc(), CLASSROOMS.NAME).fetch(JooqClassrooms::toDomain);
    }

    @Override
    public Optional<Classroom> find(UUID schoolId, UUID id) {
        return db.selectFrom(CLASSROOMS).where(CLASSROOMS.SCHOOL_ID.eq(schoolId), CLASSROOMS.ID.eq(id))
            .fetchOptional(JooqClassrooms::toDomain);
    }

    @Override
    public void insert(Classroom classroom) {
        db.insertInto(CLASSROOMS, CLASSROOMS.ID, CLASSROOMS.SCHOOL_ID, CLASSROOMS.NAME,
                CLASSROOMS.SCHOOL_YEAR, CLASSROOMS.CAPACITY, CLASSROOMS.ACTIVE)
            .values(classroom.id(), classroom.schoolId(), classroom.name(), (short) classroom.schoolYear(),
                classroom.capacity().orElse(null), classroom.active()).execute();
    }

    @Override
    public void update(Classroom classroom) {
        db.update(CLASSROOMS).set(CLASSROOMS.NAME, classroom.name()).set(CLASSROOMS.SCHOOL_YEAR, (short) classroom.schoolYear())
            .set(CLASSROOMS.CAPACITY, classroom.capacity().orElse(null)).set(CLASSROOMS.ACTIVE, classroom.active())
            .where(CLASSROOMS.SCHOOL_ID.eq(classroom.schoolId()), CLASSROOMS.ID.eq(classroom.id())).execute();
    }

    private static Classroom toDomain(Record row) {
        return new Classroom(row.get(CLASSROOMS.ID), row.get(CLASSROOMS.SCHOOL_ID), row.get(CLASSROOMS.NAME),
            row.get(CLASSROOMS.SCHOOL_YEAR), Optional.ofNullable(row.get(CLASSROOMS.CAPACITY)), row.get(CLASSROOMS.ACTIVE));
    }
}
