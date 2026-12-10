package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.MEMBERSHIPS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.SCHOOLS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.SCHOOL_ACTIVATIONS;
import static org.jooq.impl.DSL.exists;
import static org.jooq.impl.DSL.selectOne;

import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.domain.School;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqSchools implements SchoolRepository {
    private final DSLContext db;

    JooqSchools(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<School> list() {
        return db.selectFrom(SCHOOLS).orderBy(SCHOOLS.NAME, SCHOOLS.ID).fetch(JooqSchools::toDomain);
    }

    @Override
    public List<School> listAdministeredBy(UUID userId) {
        return db.selectFrom(SCHOOLS)
            .where(administeredBy(userId))
            .orderBy(SCHOOLS.NAME, SCHOOLS.ID)
            .fetch(JooqSchools::toDomain);
    }

    @Override
    public Optional<School> find(UUID id) {
        return db.selectFrom(SCHOOLS).where(SCHOOLS.ID.eq(id)).fetchOptional(JooqSchools::toDomain);
    }

    @Override
    public Optional<School> findForUpdate(UUID id) {
        return db.selectFrom(SCHOOLS).where(SCHOOLS.ID.eq(id)).forUpdate().fetchOptional(JooqSchools::toDomain);
    }

    @Override
    public void insert(School school) {
        db.insertInto(SCHOOLS, SCHOOLS.ID, SCHOOLS.NAME, SCHOOLS.SLUG, SCHOOLS.TIMEZONE,
                SCHOOLS.LOCALE, SCHOOLS.EMAIL, SCHOOLS.PHONE, SCHOOLS.CNPJ, SCHOOLS.STATUS, SCHOOLS.ACTIVE,
                SCHOOLS.COUNTRY_CODE, SCHOOLS.STATE_CODE, SCHOOLS.CITY_CODE)
            .values(school.id(), school.name(), school.slug(), school.timezone(), school.locale(),
                school.email().orElse(null), school.phone().orElse(null), school.cnpj().orElse(null), school.status().name(), school.active(),
                school.location().map(School.Location::countryCode).orElse(null), school.location().map(School.Location::stateCode).orElse(null),
                school.location().map(School.Location::cityCode).orElse(null)).execute();
    }

    @Override
    public void update(School school) {
        db.update(SCHOOLS)
            .set(SCHOOLS.NAME, school.name()).set(SCHOOLS.SLUG, school.slug()).set(SCHOOLS.TIMEZONE, school.timezone())
            .set(SCHOOLS.LOCALE, school.locale()).set(SCHOOLS.EMAIL, school.email().orElse(null)).set(SCHOOLS.PHONE, school.phone().orElse(null))
            .set(SCHOOLS.CNPJ, school.cnpj().orElse(null)).set(SCHOOLS.STATUS, school.status().name()).set(SCHOOLS.ACTIVE, school.active())
            .set(SCHOOLS.COUNTRY_CODE, school.location().map(School.Location::countryCode).orElse(null))
            .set(SCHOOLS.STATE_CODE, school.location().map(School.Location::stateCode).orElse(null))
            .set(SCHOOLS.CITY_CODE, school.location().map(School.Location::cityCode).orElse(null))
            .where(SCHOOLS.ID.eq(school.id())).execute();
    }

    @Override
    public Optional<School> findAdministeredBy(UUID schoolId, UUID userId) {
        return db.selectFrom(SCHOOLS).where(SCHOOLS.ID.eq(schoolId), administeredBy(userId))
            .fetchOptional(JooqSchools::toDomain);
    }

    @Override
    public void recordActivation(UUID schoolId, UUID confirmedBy, OffsetDateTime confirmedAt) {
        db.insertInto(SCHOOL_ACTIVATIONS, SCHOOL_ACTIVATIONS.ID, SCHOOL_ACTIVATIONS.SCHOOL_ID,
                SCHOOL_ACTIVATIONS.CONFIRMED_BY, SCHOOL_ACTIVATIONS.CONFIRMED_AT)
            .values(UUID.randomUUID(), schoolId, confirmedBy, confirmedAt).execute();
    }

    private static Condition administeredBy(UUID userId) {
        return SCHOOLS.STATUS.ne(SchoolStatus.BANNED.name()).and(exists(selectOne().from(MEMBERSHIPS)
            .where(MEMBERSHIPS.SCHOOL_ID.eq(SCHOOLS.ID), MEMBERSHIPS.USER_ID.eq(userId),
                MEMBERSHIPS.ROLE.eq(SchoolRole.SCHOOL_ADMIN.name()), MEMBERSHIPS.REVOKED_AT.isNull())));
    }

    private static School toDomain(Record row) {
        return new School(row.get(SCHOOLS.ID), row.get(SCHOOLS.NAME), row.get(SCHOOLS.SLUG), row.get(SCHOOLS.TIMEZONE),
            row.get(SCHOOLS.LOCALE), Optional.ofNullable(row.get(SCHOOLS.EMAIL)), Optional.ofNullable(row.get(SCHOOLS.PHONE)),
            Optional.ofNullable(row.get(SCHOOLS.CNPJ)), SchoolStatus.valueOf(row.get(SCHOOLS.STATUS)),
            Optional.ofNullable(row.get(SCHOOLS.CITY_CODE)).map(city -> new School.Location(
                row.get(SCHOOLS.COUNTRY_CODE), row.get(SCHOOLS.STATE_CODE), city)));
    }
}
