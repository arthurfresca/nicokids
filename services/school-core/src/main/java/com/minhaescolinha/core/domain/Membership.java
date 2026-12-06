package com.minhaescolinha.core.domain;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public record Membership(UUID id, UUID schoolId, UUID userId, SchoolRole role, Optional<OffsetDateTime> revokedAt) {
    public boolean active() {
        return revokedAt.isEmpty();
    }

    public Membership change(SchoolRole newRole, boolean enabled, OffsetDateTime now) {
        Optional<OffsetDateTime> revoked = enabled ? Optional.empty() : revokedAt.or(() -> Optional.of(now));
        return new Membership(id, schoolId, userId, newRole, revoked);
    }
}
