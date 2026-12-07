package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.User;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class AccountService {
    private final UserRepository users;
    private final MembershipRepository memberships;
    private final AuthenticationRepository auth;
    private final PasswordHasher passwords;

    public AccountService(UserRepository users, MembershipRepository memberships, AuthenticationRepository auth,
                          PasswordHasher passwords) {
        this.users = users;
        this.memberships = memberships;
        this.auth = auth;
        this.passwords = passwords;
    }

    public List<User> list(Actor actor) {
        SchoolAccess.requirePlatformAdmin(actor);
        return users.list();
    }

    public User get(Actor actor, UUID id) {
        if (!actor.id().equals(id)) SchoolAccess.requirePlatformAdmin(actor);
        return users.find(id).orElseThrow(() -> CoreFailure.missing("missing.user"));
    }

    @Transactional
    public User create(Actor actor, User.Profile profile, String password) {
        SchoolAccess.requirePlatformAdmin(actor);
        return saveNewAccount(profile, password);
    }

    @Transactional
    public User register(User.Profile profile, String password) {
        return saveNewAccount(new User.Profile(profile.email(), profile.displayName(), profile.phone(),
            profile.cpf(), true), password);
    }

    User provisionSchoolOwner(String email, String displayName, String temporaryPassword, OffsetDateTime expiresAt) {
        User user = User.fromProfile(UUID.randomUUID(),
            new User.Profile(email, displayName, Optional.empty(), Optional.empty(), true));
        users.insert(user);
        auth.savePasswordHash(user.id(), passwords.hash(temporaryPassword), Optional.of(expiresAt));
        return user;
    }

    private User saveNewAccount(User.Profile profile, String password) {
        Passwords.requireValid(password);
        User user = User.fromProfile(UUID.randomUUID(), profile);
        String passwordHash = passwords.hash(password);
        if (!users.insertIfEmailAvailable(user)) throw CoreFailure.conflict("auth.email-in-use");
        auth.savePasswordHash(user.id(), passwordHash);
        return user;
    }

    @Transactional
    public User update(Actor actor, UUID id, User.Profile profile, Optional<String> newPassword) {
        SchoolAccess.requirePlatformAdmin(actor);
        Optional<String> passwordHash = newPassword.map(password -> {
            Passwords.requireValid(password);
            return passwords.hash(password);
        });
        User updated = User.fromProfile(id, profile);
        User existing = requireLockedUser(id);
        if (!updated.active()) ensureCanDeactivate(id);
        users.update(updated);
        passwordHash.ifPresent(hash -> auth.savePasswordHash(id, hash));
        if (!updated.active() || passwordHash.isPresent() || !existing.email().equals(updated.email())) {
            auth.deleteUserSessions(id);
        }
        return updated;
    }

    @Transactional
    public void deactivate(Actor actor, UUID id) {
        SchoolAccess.requirePlatformAdmin(actor);
        User user = requireLockedUser(id);
        ensureCanDeactivate(id);
        users.update(new User(id, user.email(), user.displayName(), user.phone(), user.cpf(), false));
        auth.deleteUserSessions(id);
    }

    private User requireLockedUser(UUID id) {
        return users.findForUpdate(id).orElseThrow(() -> CoreFailure.missing("missing.user"));
    }

    private void ensureCanDeactivate(UUID id) {
        if (auth.isPlatformAdmin(id) || memberships.hasActiveMembership(id)) {
            throw CoreFailure.conflict("account.protected");
        }
    }
}
