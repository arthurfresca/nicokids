package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.application.readmodel.MembershipView;
import com.minhaescolinha.core.domain.SchoolRole;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

public record MembershipResponse(UUID id, UUID schoolId, UUID userId, String email, String displayName,
                                 SchoolRole role, Optional<OffsetDateTime> revokedAt) {
    public static MembershipResponse from(MembershipView view) {
        var member = view.membership();
        return new MembershipResponse(member.id(), member.schoolId(), member.userId(), view.email(), view.displayName(),
            member.role(), member.revokedAt());
    }
}
