package com.nicokids.core.web.dto.response;

import com.nicokids.core.application.services.AuthenticationService.Session;

public record LoginResponse(String token, SessionUserResponse user) {
    public static LoginResponse from(Session session) {
        return new LoginResponse(session.token(), SessionUserResponse.from(session.user()));
    }
}
