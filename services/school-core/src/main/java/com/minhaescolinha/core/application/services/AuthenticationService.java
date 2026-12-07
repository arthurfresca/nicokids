package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.application.repositories.SocialIdentityRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.SocialProvider;
import com.minhaescolinha.core.domain.User;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class AuthenticationService {

    private final AuthenticationRepository auth;
    private final UserRepository users;
    private final SocialIdentityRepository identities;
    private final PasswordHasher passwords;
    private final Clock clock;
    private final String dummyHash;

    public AuthenticationService(AuthenticationRepository auth, UserRepository users,
                                 SocialIdentityRepository identities, PasswordHasher passwords, Clock clock) {
        this.identities = identities;
        this.auth = auth;
        this.users = users;
        this.passwords = passwords;
        this.clock = clock;
        this.dummyHash = passwords.hash(UUID.randomUUID().toString());
    }

    @Transactional
    public Session login(String email, String password) {
        var credential = auth.findActiveCredentialForLogin(ContactDetails.normalizeEmail(email));
        String storedHash = credential.map(AuthenticationRepository.Credential::passwordHash).orElse(dummyHash);
        if (!Passwords.supportedByBcrypt(password) || !passwords.matches(password, storedHash) || credential.isEmpty()) {
            throw CoreFailure.unauthenticated("Invalid email or password");
        }

        return issueSession(credential.orElseThrow().userId());
    }

    @Transactional
    public Session socialLogin(SocialProvider provider, String subject, Optional<String> email, Optional<String> name) {
        if (subject == null || subject.isBlank() || subject.length() > 255) {
            throw CoreFailure.unauthenticated("Social identity unavailable");
        }
        Optional<UUID> existing = identities.findUser(provider, subject);
        UUID userId;
        if (existing.isPresent()) {
            userId = existing.get();
            users.findForUpdate(userId).filter(User::active)
                .orElseThrow(() -> CoreFailure.unauthenticated("Account unavailable"));
        } else {
            String address = email.map(ContactDetails::normalizeEmail)
                .filter(value -> value.length() <= 254 && value.matches("[^\\s@]+@[^\\s@]+"))
                .orElseThrow(() -> CoreFailure.invalid("The provider must share your email address"));
            if (users.findActiveByEmailForUpdate(address).isPresent()) {
                throw CoreFailure.conflict("An account already uses this email. Sign in using its existing method.");
            }
            String displayName = name.map(String::strip).filter(value -> !value.isBlank() && value.length() <= 120)
                .orElseThrow(() -> CoreFailure.invalid("The provider must share your display name"));
            userId = UUID.randomUUID();
            users.insert(new User(userId, address, displayName, Optional.empty(), Optional.empty(), true));
            identities.insert(provider, subject, userId);
        }
        return issueSession(userId);
    }

    private Session issueSession(UUID userId) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        auth.deleteExpiredSessions(now);
        String token = OpaqueTokens.generate();
        String tokenHash = OpaqueTokens.fingerprint(token);
        auth.createSession(tokenHash, userId, now.plusHours(8));
        Actor actor = auth.findSessionActor(tokenHash, now)
            .orElseThrow(() -> CoreFailure.unauthenticated("Account unavailable"));
        return new Session(token, actor);
    }

    public Optional<Actor> authenticate(String token) {
        if (!OpaqueTokens.valid(token)) return Optional.empty();
        return auth.findSessionActor(OpaqueTokens.fingerprint(token), OffsetDateTime.now(clock));
    }

    @Transactional
    public void logout(String token) {
        auth.deleteSession(OpaqueTokens.fingerprint(token));
    }

    @Transactional
    public void bootstrap(String email, String password) {
        if (email.isBlank() && password.isBlank()) return;
        if (!email.contains("@") || email.length() > 254 || password.isBlank()) {
            throw CoreFailure.invalid("Set a valid bootstrap email and password together");
        }
        auth.lockBootstrap();
        if (auth.hasPlatformAdmin()) return;
        Passwords.requireValid(password);
        UUID id = UUID.randomUUID();
        users.insert(new User(id, ContactDetails.normalizeEmail(email), "Platform Admin", Optional.empty(), Optional.empty(), true));
        auth.savePasswordHash(id, passwords.hash(password));
        auth.grantPlatformAdmin(id);
    }

    public record Session(String token, Actor user) {}
}
