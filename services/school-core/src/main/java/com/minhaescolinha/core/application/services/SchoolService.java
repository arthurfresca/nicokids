package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.LocationCatalog;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.Membership;
import com.minhaescolinha.core.domain.School;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class SchoolService {
    private final SchoolRepository schools;
    private final SchoolAccess access;
    private final MembershipRepository memberships;
    private final UserRepository users;
    private final AccountService accounts;
    private final Clock clock;
    private final LocationCatalog locations;

    public SchoolService(SchoolRepository schools, SchoolAccess access, MembershipRepository memberships,
                         UserRepository users, AccountService accounts, Clock clock, LocationCatalog locations) {
        this.schools = schools;
        this.access = access;
        this.memberships = memberships;
        this.users = users;
        this.accounts = accounts;
        this.clock = clock;
        this.locations = locations;
    }

    public List<School> list(Actor actor) {
        return actor.platformAdmin() ? schools.list() : schools.listAdministeredBy(actor.id());
    }

    public School get(Actor actor, UUID id) {
        return access.readProfile(actor, id);
    }

    @Transactional
    public Created create(Actor actor, Profile profile, Optional<Owner> requestedOwner) {
        School school = toSchool(profile, UUID.randomUUID(), SchoolStatus.PENDING, Optional.empty(), profile.timezone());
        if (actor.platformAdmin() && requestedOwner.isEmpty()) {
            throw CoreFailure.invalid("school.owner-required");
        }
        if (!actor.platformAdmin() && requestedOwner.isPresent()) {
            throw CoreFailure.forbidden("auth.platform-admin-required");
        }

        UUID ownerId;
        Optional<TemporaryAccess> temporaryAccess = Optional.empty();
        if (requestedOwner.isPresent()) {
            Owner owner = requestedOwner.orElseThrow();
            String email = ContactDetails.normalizeEmail(owner.email());
            var existing = users.findActiveByEmailForUpdate(email);
            if (existing.isPresent()) {
                ownerId = existing.orElseThrow().id();
            } else {
                String password = OpaqueTokens.generate();
                OffsetDateTime expiresAt = OffsetDateTime.now(clock).plusHours(24);
                ownerId = accounts.provisionSchoolOwner(email, owner.displayName(), password, expiresAt).id();
                temporaryAccess = Optional.of(new TemporaryAccess(email, password, expiresAt));
            }
        } else {
            ownerId = users.findForUpdate(actor.id()).filter(user -> user.active())
                .orElseThrow(() -> CoreFailure.unauthenticated("auth.account-unavailable")).id();
        }
        schools.insert(school);
        memberships.insert(new Membership(UUID.randomUUID(), school.id(), ownerId,
            SchoolRole.SCHOOL_ADMIN, Optional.empty()));
        return new Created(school, temporaryAccess);
    }

    @Transactional
    public School update(Actor actor, UUID id, Profile profile, Optional<Boolean> requestedActive) {
        School existing = access.lockForWrite(actor, id);
        SchoolStatus status = existing.status();
        boolean active = requestedActive.orElse(existing.active());
        if (active != existing.active()) {
            SchoolAccess.requirePlatformAdmin(actor);
            throw CoreFailure.invalid("school.use-activation");
        }
        School updated = toSchool(profile, id, status, existing.location(),
            profile.timezone() == null ? existing.timezone() : profile.timezone());
        schools.update(updated);
        return updated;
    }

    @Transactional
    public void deactivate(Actor actor, UUID id) {
        SchoolAccess.requirePlatformAdmin(actor);
        School school = access.lockForWrite(actor, id);
        schools.update(school.withStatus(SchoolStatus.INACTIVE));
    }

    @Transactional
    public School setBanned(Actor actor, UUID id, boolean banned) {
        SchoolAccess.requirePlatformAdmin(actor);
        School school = access.lockSchool(id);
        SchoolStatus status = banned ? SchoolStatus.BANNED :
            (school.status() == SchoolStatus.BANNED ? SchoolStatus.INACTIVE : school.status());
        School updated = school.withStatus(status);
        if (status != school.status()) schools.update(updated);
        return updated;
    }

    @Transactional
    public School activate(Actor actor, UUID id) {
        SchoolAccess.requirePlatformAdmin(actor);
        School school = access.lockForWrite(actor, id);
        if (school.active()) return school;
        if (!memberships.hasActiveAdmin(id)) throw CoreFailure.conflict("school.active-admin-required");
        School activated = school.withStatus(SchoolStatus.ACTIVE);
        schools.update(activated);
        schools.recordActivation(id, actor.id(), OffsetDateTime.now(clock));
        return activated;
    }

    public record Owner(String email, String displayName) {}
    public record TemporaryAccess(String email, String password, OffsetDateTime expiresAt) {}
    public record Created(School school, Optional<TemporaryAccess> temporaryAccess) {}

    public record Profile(String name, String slug, String timezone, String locale, Optional<String> email,
                          Optional<String> phone, Optional<String> cnpj, Optional<School.Location> location) {}

    private School toSchool(Profile profile, UUID id, SchoolStatus status, Optional<School.Location> existing, String fallback) {
        Optional<School.Location> location = profile.location().or(() -> existing);
        String timezone = location.map(value -> locations.find(value)
                .orElseThrow(() -> CoreFailure.invalid("school.invalid-location")).timezone())
            .orElse(fallback);
        if (timezone == null || timezone.isBlank()) throw CoreFailure.invalid("school.invalid-location");
        try {
            ZoneId.of(timezone);
        } catch (DateTimeException exception) {
            throw CoreFailure.invalid("school.invalid-timezone");
        }
        return new School(id, profile.name().strip(), profile.slug(), timezone, profile.locale().strip(),
            profile.email().map(ContactDetails::normalizeEmail), ContactDetails.normalizePhone(profile.phone()),
            profile.cnpj(), status, location);
    }
}
