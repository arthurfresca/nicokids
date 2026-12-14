package com.nicokids.core.application.repositories;

import com.nicokids.core.domain.SocialProvider;
import java.util.Optional;
import java.util.UUID;

public interface SocialIdentityRepository {
    Optional<UUID> findUser(SocialProvider provider, String subject);
    void insert(SocialProvider provider, String subject, UUID userId);
}
