package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.MEMBERSHIPS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.SCHOOLS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.USERS;

import com.minhaescolinha.core.application.readmodel.MembershipView;
import com.minhaescolinha.core.application.readmodel.SchoolRoleView;
import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.domain.Membership;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqMemberships implements MembershipRepository {
    private final DSLContext db;

    JooqMemberships(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<MembershipView> list(UUID schoolId) {
        return db.select(MEMBERSHIPS.ID, MEMBERSHIPS.SCHOOL_ID, MEMBERSHIPS.USER_ID, MEMBERSHIPS.ROLE,
                MEMBERSHIPS.REVOKED_AT, USERS.EMAIL, USERS.DISPLAY_NAME)
            .from(MEMBERSHIPS).join(USERS).on(USERS.ID.eq(MEMBERSHIPS.USER_ID))
            .where(MEMBERSHIPS.SCHOOL_ID.eq(schoolId)).orderBy(USERS.DISPLAY_NAME, MEMBERSHIPS.ROLE)
            .fetch(JooqMemberships::toView);
    }

    @Override
    public List<SchoolRoleView> listActiveRoles(UUID userId) {
        return db.select(SCHOOLS.ID, SCHOOLS.NAME, MEMBERSHIPS.ROLE, SCHOOLS.ACTIVE)
            .from(MEMBERSHIPS).join(SCHOOLS).on(SCHOOLS.ID.eq(MEMBERSHIPS.SCHOOL_ID))
            .where(MEMBERSHIPS.USER_ID.eq(userId), MEMBERSHIPS.REVOKED_AT.isNull(), SCHOOLS.STATUS.ne(SchoolStatus.BANNED.name()))
            .orderBy(SCHOOLS.NAME, SCHOOLS.ID, MEMBERSHIPS.ROLE)
            .fetch(row -> new SchoolRoleView(row.value1(), row.value2(), SchoolRole.valueOf(row.value3()), row.value4()));
    }

    @Override
    public Optional<MembershipView> findView(UUID schoolId, UUID id) {
        return db.select(MEMBERSHIPS.ID, MEMBERSHIPS.SCHOOL_ID, MEMBERSHIPS.USER_ID, MEMBERSHIPS.ROLE,
                MEMBERSHIPS.REVOKED_AT, USERS.EMAIL, USERS.DISPLAY_NAME)
            .from(MEMBERSHIPS).join(USERS).on(USERS.ID.eq(MEMBERSHIPS.USER_ID))
            .where(MEMBERSHIPS.SCHOOL_ID.eq(schoolId), MEMBERSHIPS.ID.eq(id))
            .fetchOptional(JooqMemberships::toView);
    }

    @Override
    public Optional<Membership> find(UUID schoolId, UUID userId, SchoolRole role) {
        return db.selectFrom(MEMBERSHIPS)
            .where(MEMBERSHIPS.SCHOOL_ID.eq(schoolId), MEMBERSHIPS.USER_ID.eq(userId), MEMBERSHIPS.ROLE.eq(role.name()))
            .fetchOptional(JooqMemberships::toDomain);
    }

    @Override
    public boolean isSchoolAdmin(UUID schoolId, UUID userId) {
        return db.fetchExists(db.selectOne().from(MEMBERSHIPS)
            .where(activeSchoolAdmin(schoolId), MEMBERSHIPS.USER_ID.eq(userId)));
    }

    @Override
    public boolean hasActiveAdmin(UUID schoolId) {
        return db.fetchExists(db.selectOne().from(MEMBERSHIPS).join(USERS).on(USERS.ID.eq(MEMBERSHIPS.USER_ID))
            .where(activeSchoolAdmin(schoolId), USERS.ACTIVE.isTrue()));
    }

    @Override
    public boolean hasOtherActiveAdmin(UUID schoolId, UUID id) {
        return db.fetchExists(db.selectOne().from(MEMBERSHIPS)
            .where(activeSchoolAdmin(schoolId), MEMBERSHIPS.ID.ne(id)));
    }

    @Override
    public boolean hasActiveMembership(UUID userId) {
        return db.fetchExists(db.selectOne().from(MEMBERSHIPS)
            .where(MEMBERSHIPS.USER_ID.eq(userId), MEMBERSHIPS.REVOKED_AT.isNull()));
    }

    @Override
    public void insert(Membership member) {
        db.insertInto(MEMBERSHIPS, MEMBERSHIPS.ID, MEMBERSHIPS.SCHOOL_ID, MEMBERSHIPS.USER_ID, MEMBERSHIPS.ROLE)
            .values(member.id(), member.schoolId(), member.userId(), member.role().name()).execute();
    }

    @Override
    public void update(Membership member) {
        db.update(MEMBERSHIPS).set(MEMBERSHIPS.ROLE, member.role().name()).set(MEMBERSHIPS.REVOKED_AT, member.revokedAt().orElse(null))
            .where(MEMBERSHIPS.SCHOOL_ID.eq(member.schoolId()), MEMBERSHIPS.ID.eq(member.id())).execute();
    }

    private static Condition activeSchoolAdmin(UUID schoolId) {
        return MEMBERSHIPS.SCHOOL_ID.eq(schoolId).and(MEMBERSHIPS.REVOKED_AT.isNull())
            .and(MEMBERSHIPS.ROLE.eq(SchoolRole.SCHOOL_ADMIN.name()));
    }

    private static MembershipView toView(Record row) {
        return new MembershipView(toDomain(row), row.get(USERS.EMAIL), row.get(USERS.DISPLAY_NAME));
    }

    private static Membership toDomain(Record row) {
        return new Membership(row.get(MEMBERSHIPS.ID), row.get(MEMBERSHIPS.SCHOOL_ID), row.get(MEMBERSHIPS.USER_ID),
            SchoolRole.valueOf(row.get(MEMBERSHIPS.ROLE)), Optional.ofNullable(row.get(MEMBERSHIPS.REVOKED_AT)));
    }
}
