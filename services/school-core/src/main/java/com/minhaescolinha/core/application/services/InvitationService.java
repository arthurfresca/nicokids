package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.readmodel.MembershipView;
import com.minhaescolinha.core.application.repositories.InvitationRepository;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.SchoolInvitation;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.User;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class InvitationService {
    private final InvitationRepository invitations;
    private final SchoolRepository schools;
    private final SchoolAccess access;
    private final UserRepository users;
    private final AccountService accounts;
    private final MembershipService memberships;
    private final Clock clock;
    private final Duration lifetime;

    public InvitationService(InvitationRepository invitations, SchoolRepository schools, SchoolAccess access,
                             UserRepository users, AccountService accounts, MembershipService memberships,
                             Clock clock, Duration lifetime) {
        if (lifetime.isNegative() || lifetime.isZero()) {
            throw new IllegalArgumentException("Invitation lifetime must be positive");
        }
        this.invitations = invitations;
        this.schools = schools;
        this.access = access;
        this.users = users;
        this.accounts = accounts;
        this.memberships = memberships;
        this.clock = clock;
        this.lifetime = lifetime;
    }

    public List<SchoolInvitation> list(Actor actor, UUID schoolId) {
        access.read(actor, schoolId);
        return invitations.list(schoolId);
    }

    @Transactional
    public Issued issue(Actor actor, UUID schoolId, String email, SchoolRole role) {
        access.lockActiveForWrite(actor, schoolId);
        authorizeRole(actor, role);
        String token = OpaqueTokens.generate();
        var invitation = new SchoolInvitation(UUID.randomUUID(), schoolId, ContactDetails.normalizeEmail(email),
            role, actor.id(), OffsetDateTime.now(clock).plus(lifetime), Optional.empty(), Optional.empty());
        invitations.insert(invitation, OpaqueTokens.fingerprint(token));
        return new Issued(invitation, token);
    }

    @Transactional
    public void revoke(Actor actor, UUID schoolId, UUID id) {
        access.lockForWrite(actor, schoolId);
        SchoolInvitation invitation = invitations.find(schoolId, id)
            .orElseThrow(() -> CoreFailure.missing("Invitation"));
        authorizeRole(actor, invitation.role());
        if (invitation.acceptedAt().isPresent()) throw CoreFailure.conflict("Invitation already accepted");
        if (invitation.revokedAt().isEmpty()) invitations.revoke(id, OffsetDateTime.now(clock));
    }

    @Transactional
    public MembershipView accept(String token, Optional<Actor> actor, Optional<NewAccount> newAccount) {
        if (!OpaqueTokens.valid(token)) throw CoreFailure.missing("Invitation");
        String hash = OpaqueTokens.fingerprint(token);
        SchoolInvitation initial = findByHash(hash);
        // Every operation on a school's invitations and memberships acquires this lock first.
        schools.findForUpdate(initial.schoolId()).filter(school -> school.active())
            .orElseThrow(() -> CoreFailure.conflict("School is inactive"));
        SchoolInvitation invitation = findByHash(hash);
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (!invitation.availableAt(now)) throw CoreFailure.conflict("Invitation is no longer available");
        if (actor.isPresent() && newAccount.isPresent()) {
            throw CoreFailure.invalid("Provide either an authenticated account or registration details");
        }
        User user = actor.isPresent() ? existingAccount(actor.get(), invitation) : register(newAccount, invitation);
        MembershipView membership = memberships.grant(invitation.schoolId(), user, invitation.role());
        invitations.accept(invitation.id(), now);
        return membership;
    }

    private User existingAccount(Actor actor, SchoolInvitation invitation) {
        return users.findForUpdate(actor.id())
            .filter(user -> user.active() && user.email().equals(invitation.email()))
            .orElseThrow(() -> CoreFailure.forbidden("Sign in with the invited email"));
    }

    private User register(Optional<NewAccount> registration, SchoolInvitation invitation) {
        NewAccount details = registration.orElseThrow(() -> CoreFailure.unauthenticated("Sign in or create an account"));
        if (users.findActiveByEmailForUpdate(invitation.email()).isPresent()) {
            throw CoreFailure.conflict("Sign in with the existing account");
        }
        return accounts.register(new User.Profile(invitation.email(), details.displayName(), Optional.empty(),
            Optional.empty(), true), details.password());
    }

    private SchoolInvitation findByHash(String hash) {
        return invitations.findByTokenHash(hash).orElseThrow(() -> CoreFailure.missing("Invitation"));
    }

    private static void authorizeRole(Actor actor, SchoolRole role) {
        if (role == SchoolRole.SCHOOL_ADMIN) SchoolAccess.requirePlatformAdmin(actor);
    }

    public record Issued(SchoolInvitation invitation, String token) {}
    public record NewAccount(String displayName, String password) {}
}
