package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.ContactDetails;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.Membership;
import com.minhaescolinha.core.domain.School;
import com.minhaescolinha.core.domain.SchoolRole;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.time.DateTimeException;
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

    public SchoolService(SchoolRepository schools, SchoolAccess access, MembershipRepository memberships,
                         UserRepository users) {
        this.schools = schools;
        this.access = access;
        this.memberships = memberships;
        this.users = users;
    }

    public List<School> list(Actor actor) {
        return actor.platformAdmin() ? schools.list() : schools.listAdministeredBy(actor.id());
    }

    public School get(Actor actor, UUID id) {
        return access.readProfile(actor, id);
    }

    @Transactional
    public School create(Actor actor, Profile profile) {
        School school = profile.toSchool(UUID.randomUUID(), SchoolStatus.PENDING);
        users.findForUpdate(actor.id()).filter(user -> user.active())
            .orElseThrow(() -> CoreFailure.unauthenticated("Account unavailable"));
        schools.insert(school);
        if (!actor.platformAdmin()) {
            memberships.insert(new Membership(UUID.randomUUID(), school.id(), actor.id(),
                SchoolRole.SCHOOL_ADMIN, Optional.empty()));
        }
        return school;
    }

    @Transactional
    public School update(Actor actor, UUID id, Profile profile, Optional<Boolean> requestedActive) {
        School existing = access.lockForWrite(actor, id);
        SchoolStatus status = existing.status();
        boolean active = requestedActive.orElse(existing.active());
        if (active != existing.active()) {
            SchoolAccess.requirePlatformAdmin(actor);
            status = active ? SchoolStatus.ACTIVE : SchoolStatus.INACTIVE;
        }
        School updated = profile.toSchool(id, status);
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

    public record Profile(String name, String slug, String timezone, String locale, Optional<String> email,
                          Optional<String> phone, Optional<String> cnpj) {
        private School toSchool(UUID id, SchoolStatus status) {
            try {
                ZoneId.of(timezone);
            } catch (DateTimeException exception) {
                throw CoreFailure.invalid("Use a valid time zone such as America/Sao_Paulo");
            }
            return new School(id, name.strip(), slug, timezone, locale.strip(),
                email.map(ContactDetails::normalizeEmail), ContactDetails.normalizePhone(phone), cnpj, status);
        }
    }
}
