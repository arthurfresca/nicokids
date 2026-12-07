package com.minhaescolinha.core.domain;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public record SchoolInvitation(UUID id, UUID schoolId, String email, SchoolRole role, UUID createdBy,
                               OffsetDateTime expiresAt, Optional<OffsetDateTime> acceptedAt,
                               Optional<OffsetDateTime> revokedAt) {
    public boolean availableAt(OffsetDateTime time) {
        return acceptedAt.isEmpty() && revokedAt.isEmpty() && expiresAt.isAfter(time);
    }
}
