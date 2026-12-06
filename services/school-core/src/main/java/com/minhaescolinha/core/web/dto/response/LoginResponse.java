package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.application.services.AuthenticationService.Session;

public record LoginResponse(String token, SessionUserResponse user) {
    public static LoginResponse from(Session session) {
        return new LoginResponse(session.token(), SessionUserResponse.from(session.user()));
    }
}
