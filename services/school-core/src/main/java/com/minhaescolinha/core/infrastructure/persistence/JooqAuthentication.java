package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.LOCAL_CREDENTIALS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.LOGIN_SESSIONS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.PLATFORM_ROLE_ASSIGNMENTS;
import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.USERS;
import static org.jooq.impl.DSL.exists;
import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.selectOne;
import static org.jooq.impl.DSL.table;
import static org.jooq.impl.DSL.val;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.domain.Actor;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.springframework.stereotype.Repository;

@Repository
class JooqAuthentication implements AuthenticationRepository {
    private final DSLContext db;

    JooqAuthentication(DSLContext db) {
        this.db = db;
    }

    @Override
    public Optional<Credential> findActiveCredentialForLogin(String email) {
        return db.select(USERS.ID, LOCAL_CREDENTIALS.PASSWORD_HASH, LOCAL_CREDENTIALS.TEMPORARY_EXPIRES_AT)
            .from(USERS).join(LOCAL_CREDENTIALS).on(LOCAL_CREDENTIALS.USER_ID.eq(USERS.ID))
            .where(USERS.EMAIL.eq(email), USERS.ACTIVE.isTrue()).forShare().of(USERS)
            .fetchOptional(row -> new Credential(row.value1(), row.value2(), Optional.ofNullable(row.value3())));
    }

    @Override
    public Optional<Actor> findSessionActor(String tokenHash, OffsetDateTime now) {
        var platformAdmin = field(exists(selectOne().from(PLATFORM_ROLE_ASSIGNMENTS)
            .where(PLATFORM_ROLE_ASSIGNMENTS.USER_ID.eq(USERS.ID))));
        return db.select(USERS.ID, USERS.DISPLAY_NAME, platformAdmin)
            .from(USERS).join(LOGIN_SESSIONS).on(LOGIN_SESSIONS.USER_ID.eq(USERS.ID))
            .where(LOGIN_SESSIONS.TOKEN_HASH.eq(tokenHash), LOGIN_SESSIONS.EXPIRES_AT.gt(now), USERS.ACTIVE.isTrue())
            .fetchOptional(row -> new Actor(row.value1(), row.value2(), row.value3()));
    }

    @Override
    public boolean isPlatformAdmin(UUID userId) {
        return db.fetchExists(db.selectOne().from(PLATFORM_ROLE_ASSIGNMENTS)
            .where(PLATFORM_ROLE_ASSIGNMENTS.USER_ID.eq(userId)));
    }

    @Override
    public boolean hasPlatformAdmin() {
        return db.fetchExists(PLATFORM_ROLE_ASSIGNMENTS);
    }

    @Override
    public void lockBootstrap() {
        // A transaction-scoped lock serializes first-admin creation across replicas.
        db.selectOne().from(table("pg_advisory_xact_lock({0})", val(1432291L))).fetchSingle();
    }

    @Override
    public void grantPlatformAdmin(UUID userId) {
        db.insertInto(PLATFORM_ROLE_ASSIGNMENTS, PLATFORM_ROLE_ASSIGNMENTS.USER_ID, PLATFORM_ROLE_ASSIGNMENTS.ROLE)
            .values(userId, "PLATFORM_ADMIN").execute();
    }

    @Override
    public void savePasswordHash(UUID userId, String hash, Optional<OffsetDateTime> temporaryExpiresAt) {
        var expiry = temporaryExpiresAt.orElse(null);
        db.insertInto(LOCAL_CREDENTIALS, LOCAL_CREDENTIALS.USER_ID, LOCAL_CREDENTIALS.PASSWORD_HASH,
                LOCAL_CREDENTIALS.TEMPORARY_EXPIRES_AT)
            .values(userId, hash, expiry).onConflict(LOCAL_CREDENTIALS.USER_ID).doUpdate()
            .set(LOCAL_CREDENTIALS.PASSWORD_HASH, hash)
            .set(LOCAL_CREDENTIALS.TEMPORARY_EXPIRES_AT, expiry).execute();
    }

    @Override
    public void createSession(String tokenHash, UUID userId, OffsetDateTime expiresAt) {
        db.insertInto(LOGIN_SESSIONS, LOGIN_SESSIONS.TOKEN_HASH, LOGIN_SESSIONS.USER_ID, LOGIN_SESSIONS.EXPIRES_AT)
            .values(tokenHash, userId, expiresAt).execute();
    }

    @Override
    public void deleteSession(String tokenHash) {
        db.deleteFrom(LOGIN_SESSIONS).where(LOGIN_SESSIONS.TOKEN_HASH.eq(tokenHash)).execute();
    }

    @Override
    public void deleteUserSessions(UUID userId) {
        db.deleteFrom(LOGIN_SESSIONS).where(LOGIN_SESSIONS.USER_ID.eq(userId)).execute();
    }

    @Override
    public void deleteExpiredSessions(OffsetDateTime now) {
        db.deleteFrom(LOGIN_SESSIONS).where(LOGIN_SESSIONS.EXPIRES_AT.le(now)).execute();
    }
}
