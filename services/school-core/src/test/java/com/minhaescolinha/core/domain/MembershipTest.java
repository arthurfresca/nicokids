package com.minhaescolinha.core.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MembershipTest {
    @Test
    void repeatedRevocationPreservesOriginalTimestampAndReactivationClearsIt() {
        var membership = new Membership(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
            SchoolRole.TEACHER, Optional.empty());
        var originalTime = OffsetDateTime.parse("2026-01-01T00:00:00Z");

        var revoked = membership.change(SchoolRole.TEACHER, false, originalTime);
        var revokedAgain = revoked.change(SchoolRole.TEACHER, false, originalTime.plusDays(1));
        var restored = revokedAgain.change(SchoolRole.TEACHER, true, originalTime.plusDays(2));

        assertThat(revoked.active()).isFalse();
        assertThat(revokedAgain.revokedAt()).contains(originalTime);
        assertThat(restored.active()).isTrue();
        assertThat(restored.id()).isEqualTo(membership.id());
    }
}
