package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.Actor;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public interface AuthenticationRepository {
    record Credential(UUID userId, String passwordHash, Optional<OffsetDateTime> temporaryExpiresAt) {}

    Optional<Credential> findActiveCredentialForLogin(String email);
    Optional<Actor> findSessionActor(String tokenHash, OffsetDateTime now);
    boolean isPlatformAdmin(UUID userId);
    boolean hasPlatformAdmin();
    void lockBootstrap();
    void grantPlatformAdmin(UUID userId);
    default void savePasswordHash(UUID userId, String passwordHash) {
        savePasswordHash(userId, passwordHash, Optional.empty());
    }
    void savePasswordHash(UUID userId, String passwordHash, Optional<OffsetDateTime> temporaryExpiresAt);
    void createSession(String tokenHash, UUID userId, OffsetDateTime expiresAt);
    void deleteSession(String tokenHash);
    void deleteUserSessions(UUID userId);
    void deleteExpiredSessions(OffsetDateTime now);
}
