package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.AuthenticationService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.LoginRequest;
import com.minhaescolinha.core.web.dto.response.LoginResponse;
import com.minhaescolinha.core.web.dto.response.SessionUserResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/session")
class SessionController {
    private final AuthenticationService auth;

    SessionController(AuthenticationService auth) {
        this.auth = auth;
    }

    @PostMapping
    LoginResponse login(@Valid @RequestBody LoginRequest input) {
        return LoginResponse.from(auth.login(input.email(), input.password()));
    }

    @GetMapping
    SessionUserResponse session(@AuthenticationPrincipal Actor actor) {
        return SessionUserResponse.from(actor);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(Authentication authentication) {
        auth.logout((String) authentication.getCredentials());
    }
}
