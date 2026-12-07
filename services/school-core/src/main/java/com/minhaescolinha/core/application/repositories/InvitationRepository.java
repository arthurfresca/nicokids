package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.SchoolInvitation;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvitationRepository {
    List<SchoolInvitation> list(UUID schoolId);
    Optional<SchoolInvitation> find(UUID schoolId, UUID id);
    Optional<SchoolInvitation> findByTokenHash(String tokenHash);
    void insert(SchoolInvitation invitation, String tokenHash);
    void accept(UUID id, OffsetDateTime acceptedAt);
    void revoke(UUID id, OffsetDateTime revokedAt);
}
