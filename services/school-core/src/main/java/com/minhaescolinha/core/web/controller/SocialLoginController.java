package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.AuthenticationService;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.web.SocialLoginTicket;
import com.minhaescolinha.core.web.dto.response.LoginResponse;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SocialLoginController {
    private final AuthenticationService authentication;
    private final ObjectProvider<ClientRegistrationRepository> providers;
    private final Clock clock;

    SocialLoginController(AuthenticationService authentication, ObjectProvider<ClientRegistrationRepository> providers,
                          Clock clock) {
        this.authentication = authentication;
        this.providers = providers;
        this.clock = clock;
    }

    @GetMapping("/v1/social/providers")
    List<String> providers() {
        var registrations = providers.getIfAvailable();
        if (registrations == null) return List.of();
        return List.of("google", "facebook").stream().filter(id -> registrations.findByRegistrationId(id) != null).toList();
    }

    @PostMapping("/v1/social/exchange")
    ResponseEntity<LoginResponse> exchange(HttpServletRequest request,
                                         @RequestHeader("X-Core-Social-Exchange") String exchange) {
        if (!"true".equals(exchange)) throw CoreFailure.invalid("Invalid session exchange");
        var session = request.getSession(false);
        var ticket = SocialLoginTicket.from(session).filter(value -> value.consume(clock.instant()))
            .orElseThrow(() -> CoreFailure.unauthenticated("Social sign-in expired or already used"));
        session.invalidate();
        var result = authentication.socialLogin(ticket.provider(), ticket.subject(), ticket.email(), ticket.name());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(LoginResponse.from(result));
    }
}
