package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.SOCIAL_IDENTITIES;

import com.minhaescolinha.core.application.repositories.SocialIdentityRepository;
import com.minhaescolinha.core.domain.SocialProvider;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.springframework.stereotype.Repository;

@Repository
class JooqSocialIdentities implements SocialIdentityRepository {
    private final DSLContext db;

    JooqSocialIdentities(DSLContext db) {
        this.db = db;
    }

    @Override
    public Optional<UUID> findUser(SocialProvider provider, String subject) {
        return db.select(SOCIAL_IDENTITIES.USER_ID).from(SOCIAL_IDENTITIES)
            .where(SOCIAL_IDENTITIES.PROVIDER.eq(provider.name()), SOCIAL_IDENTITIES.SUBJECT.eq(subject))
            .fetchOptional(SOCIAL_IDENTITIES.USER_ID);
    }

    @Override
    public void insert(SocialProvider provider, String subject, UUID userId) {
        db.insertInto(SOCIAL_IDENTITIES, SOCIAL_IDENTITIES.PROVIDER, SOCIAL_IDENTITIES.SUBJECT, SOCIAL_IDENTITIES.USER_ID)
            .values(provider.name(), subject, userId).execute();
    }
}
