package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.application.services.SchoolService;
import java.time.OffsetDateTime;

public record TemporaryAccessResponse(String email, String password, OffsetDateTime expiresAt) {
    static TemporaryAccessResponse from(SchoolService.TemporaryAccess access) {
        return new TemporaryAccessResponse(access.email(), access.password(), access.expiresAt());
    }
}
