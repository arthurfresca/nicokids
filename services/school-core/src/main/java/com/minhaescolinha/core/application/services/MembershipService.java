package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.readmodel.MembershipView;
import com.minhaescolinha.core.application.readmodel.SchoolRoleView;
import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.Membership;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.User;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class MembershipService {
    private final MembershipRepository memberships;
    private final UserRepository users;
    private final SchoolAccess access;
    private final Clock clock;

    public MembershipService(MembershipRepository memberships, UserRepository users, SchoolAccess access, Clock clock) {
        this.memberships = memberships;
        this.users = users;
        this.access = access;
        this.clock = clock;
    }

    public List<MembershipView> list(Actor actor, UUID school) {
        access.read(actor, school);
        return memberships.list(school);
    }

    public List<SchoolRoleView> listActiveRoles(Actor actor) {
        return memberships.listActiveRoles(actor.id());
    }

    public MembershipView get(Actor actor, UUID school, UUID id) {
        access.read(actor, school);
        return find(school, id);
    }

    @Transactional
    public MembershipView create(Actor actor, UUID school, String email, SchoolRole role) {
        access.lockForWrite(actor, school);
        SchoolAccess.requirePlatformAdmin(actor);
        User user = users.findActiveByEmailForUpdate(ContactDetails.normalizeEmail(email))
            .orElseThrow(() -> CoreFailure.missing("Eligible user"));
        return grant(school, user, role);
    }

    MembershipView grant(UUID school, User user, SchoolRole role) {
        var existing = memberships.find(school, user.id(), role);
        if (existing.isEmpty()) {
            Membership membership = new Membership(UUID.randomUUID(), school, user.id(), role, Optional.empty());
            memberships.insert(membership);
            return new MembershipView(membership, user.email(), user.displayName());
        }

        Membership membership = existing.get();
        if (membership.active()) throw CoreFailure.conflict("Membership already exists");
        Membership active = membership.change(role, true, OffsetDateTime.now(clock));
        memberships.update(active);
        return new MembershipView(active, user.email(), user.displayName());
    }

    @Transactional
    public MembershipView update(Actor actor, UUID school, UUID id, SchoolRole role, boolean active) {
        access.lockForWrite(actor, school);
        MembershipView view = find(school, id);
        Membership existing = view.membership();
        if (!actor.platformAdmin() && role == SchoolRole.SCHOOL_ADMIN && active
                && (existing.role() != role || !existing.active())) {
            throw CoreFailure.forbidden("Use an invitation to appoint a school administrator");
        }
        if (!active || role != existing.role()) protectLastAdmin(existing);
        if (active) {
            User user = users.findForUpdate(existing.userId()).orElseThrow(() -> CoreFailure.missing("User"));
            if (!user.active()) throw CoreFailure.conflict("User is inactive");
        }

        Membership updated = existing.change(role, active, OffsetDateTime.now(clock));
        memberships.update(updated);
        return new MembershipView(updated, view.email(), view.displayName());
    }

    @Transactional
    public void revoke(Actor actor, UUID school, UUID id) {
        access.lockForWrite(actor, school);
        Membership existing = find(school, id).membership();
        protectLastAdmin(existing);
        memberships.update(existing.change(existing.role(), false, OffsetDateTime.now(clock)));
    }

    private MembershipView find(UUID school, UUID id) {
        return memberships.findView(school, id).orElseThrow(() -> CoreFailure.missing("Membership"));
    }


    private void protectLastAdmin(Membership existing) {
        if (existing.role() == SchoolRole.SCHOOL_ADMIN && existing.active()
                && !memberships.hasOtherActiveAdmin(existing.schoolId(), existing.id())) {
            throw CoreFailure.conflict("Assign another school administrator first");
        }
    }
}
