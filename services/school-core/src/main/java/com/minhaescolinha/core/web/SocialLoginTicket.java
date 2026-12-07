package com.minhaescolinha.core.web;

import com.minhaescolinha.core.domain.SocialProvider;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

public record SocialLoginTicket(SocialProvider provider, String subject, Optional<String> email,
                                Optional<String> name, Instant expiresAt, AtomicBoolean consumed) {
    public static final String SESSION_ATTRIBUTE = SocialLoginTicket.class.getName();

    public boolean consume(Instant now) {
        return expiresAt.isAfter(now) && consumed.compareAndSet(false, true);
    }

    public static Optional<SocialLoginTicket> from(HttpSession session) {
        if (session == null) return Optional.empty();
        return Optional.ofNullable((SocialLoginTicket) session.getAttribute(SESSION_ATTRIBUTE));
    }
}
