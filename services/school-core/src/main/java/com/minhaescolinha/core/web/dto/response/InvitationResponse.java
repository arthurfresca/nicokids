package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.SchoolInvitation;
import com.minhaescolinha.core.domain.SchoolRole;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public record InvitationResponse(UUID id, UUID schoolId, String email, SchoolRole role, UUID createdBy,
                                 OffsetDateTime expiresAt, Optional<OffsetDateTime> acceptedAt,
                                 Optional<OffsetDateTime> revokedAt) {
    public static InvitationResponse from(SchoolInvitation invitation) {
        return new InvitationResponse(invitation.id(), invitation.schoolId(), invitation.email(), invitation.role(),
            invitation.createdBy(), invitation.expiresAt(), invitation.acceptedAt(), invitation.revokedAt());
    }
}
