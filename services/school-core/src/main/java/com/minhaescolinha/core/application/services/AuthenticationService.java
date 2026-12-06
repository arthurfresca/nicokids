package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.transaction.annotation.Transactional;

public class AuthenticationService {
    private static final Pattern TOKEN_PATTERN = Pattern.compile("[A-Za-z0-9_-]{43}");

    private final AuthenticationRepository auth;
    private final UserRepository users;
    private final PasswordHasher passwords;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();
    private final String dummyHash;

    public AuthenticationService(AuthenticationRepository auth, UserRepository users, PasswordHasher passwords, Clock clock) {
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

        OffsetDateTime now = OffsetDateTime.now(clock);
        auth.deleteExpiredSessions(now);
        byte[] entropy = new byte[32];
        random.nextBytes(entropy);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        String tokenHash = fingerprint(token);
        auth.createSession(tokenHash, credential.orElseThrow().userId(), now.plusHours(8));
        Actor actor = auth.findSessionActor(tokenHash, now)
            .orElseThrow(() -> CoreFailure.unauthenticated("Account unavailable"));
        return new Session(token, actor);
    }

    public Optional<Actor> authenticate(String token) {
        if (token == null || !TOKEN_PATTERN.matcher(token).matches()) return Optional.empty();
        return auth.findSessionActor(fingerprint(token), OffsetDateTime.now(clock));
    }

    @Transactional
    public void logout(String token) {
        auth.deleteSession(fingerprint(token));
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

    private static String fingerprint(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    public record Session(String token, Actor user) {}
}
