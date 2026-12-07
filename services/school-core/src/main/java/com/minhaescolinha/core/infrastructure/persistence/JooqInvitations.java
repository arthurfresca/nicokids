package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.SCHOOL_INVITATIONS;

import com.minhaescolinha.core.application.repositories.InvitationRepository;
import com.minhaescolinha.core.domain.SchoolInvitation;
import com.minhaescolinha.core.domain.SchoolRole;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqInvitations implements InvitationRepository {
    private final DSLContext db;

    JooqInvitations(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<SchoolInvitation> list(UUID schoolId) {
        return db.selectFrom(SCHOOL_INVITATIONS).where(SCHOOL_INVITATIONS.SCHOOL_ID.eq(schoolId))
            .orderBy(SCHOOL_INVITATIONS.CREATED_AT.desc(), SCHOOL_INVITATIONS.ID)
            .fetch(JooqInvitations::toDomain);
    }

    @Override
    public Optional<SchoolInvitation> find(UUID schoolId, UUID id) {
        return db.selectFrom(SCHOOL_INVITATIONS)
            .where(SCHOOL_INVITATIONS.SCHOOL_ID.eq(schoolId), SCHOOL_INVITATIONS.ID.eq(id))
            .fetchOptional(JooqInvitations::toDomain);
    }

    @Override
    public Optional<SchoolInvitation> findByTokenHash(String tokenHash) {
        return db.selectFrom(SCHOOL_INVITATIONS).where(SCHOOL_INVITATIONS.TOKEN_HASH.eq(tokenHash))
            .fetchOptional(JooqInvitations::toDomain);
    }

    @Override
    public void insert(SchoolInvitation invitation, String tokenHash) {
        db.insertInto(SCHOOL_INVITATIONS, SCHOOL_INVITATIONS.ID, SCHOOL_INVITATIONS.SCHOOL_ID,
                SCHOOL_INVITATIONS.EMAIL, SCHOOL_INVITATIONS.ROLE, SCHOOL_INVITATIONS.CREATED_BY,
                SCHOOL_INVITATIONS.TOKEN_HASH, SCHOOL_INVITATIONS.EXPIRES_AT)
            .values(invitation.id(), invitation.schoolId(), invitation.email(), invitation.role().name(),
                invitation.createdBy(), tokenHash, invitation.expiresAt()).execute();
    }

    @Override
    public void accept(UUID id, OffsetDateTime acceptedAt) {
        db.update(SCHOOL_INVITATIONS).set(SCHOOL_INVITATIONS.ACCEPTED_AT, acceptedAt)
            .where(SCHOOL_INVITATIONS.ID.eq(id)).execute();
    }

    @Override
    public void revoke(UUID id, OffsetDateTime revokedAt) {
        db.update(SCHOOL_INVITATIONS).set(SCHOOL_INVITATIONS.REVOKED_AT, revokedAt)
            .where(SCHOOL_INVITATIONS.ID.eq(id)).execute();
    }

    private static SchoolInvitation toDomain(Record row) {
        return new SchoolInvitation(row.get(SCHOOL_INVITATIONS.ID), row.get(SCHOOL_INVITATIONS.SCHOOL_ID),
            row.get(SCHOOL_INVITATIONS.EMAIL), SchoolRole.valueOf(row.get(SCHOOL_INVITATIONS.ROLE)),
            row.get(SCHOOL_INVITATIONS.CREATED_BY), row.get(SCHOOL_INVITATIONS.EXPIRES_AT),
            Optional.ofNullable(row.get(SCHOOL_INVITATIONS.ACCEPTED_AT)),
            Optional.ofNullable(row.get(SCHOOL_INVITATIONS.REVOKED_AT)));
    }
}
