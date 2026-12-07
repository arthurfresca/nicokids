package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.AuthenticationRepository;
import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.School;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.util.UUID;

public final class SchoolAccess {
    private final SchoolRepository schools;
    private final MembershipRepository memberships;

    private final AuthenticationRepository authentication;

    public SchoolAccess(SchoolRepository schools, MembershipRepository memberships,
                        AuthenticationRepository authentication) {
        this.authentication = authentication;
        this.schools = schools;
        this.memberships = memberships;
    }

    public School read(Actor actor, UUID schoolId) {
        School school = readProfile(actor, schoolId);
        requireOperational(school);
        return school;
    }

    public School readProfile(Actor actor, UUID schoolId) {
        var school = actor.platformAdmin() ? schools.find(schoolId) : schools.findAdministeredBy(schoolId, actor.id());
        return school.orElseThrow(() -> CoreFailure.missing("missing.school"));
    }

    // School writes and membership changes take the same lock before checking access.
    public School lockForWrite(Actor actor, UUID schoolId) {
        School school = authorize(actor, lockSchool(schoolId));
        requireOperational(school);
        return school;
    }

    School lockSchool(UUID schoolId) {
        return schools.findForUpdate(schoolId).orElseThrow(() -> CoreFailure.missing("missing.school"));
    }

    static void requireOperational(School school) {
        if (school.status() == SchoolStatus.BANNED) throw CoreFailure.forbidden("school.banned");
    }

    boolean canDelegateAdministration(UUID schoolId, UUID userId) {
        return authentication.isPlatformAdmin(userId) || memberships.isSchoolAdmin(schoolId, userId);
    }

    public static void requirePlatformAdmin(Actor actor) {
        if (!actor.platformAdmin()) throw CoreFailure.forbidden("auth.platform-admin-required");
    }

    private School authorize(Actor actor, School school) {
        if (actor.platformAdmin() || (school.status() != SchoolStatus.BANNED && memberships.isSchoolAdmin(school.id(), actor.id()))) {
            return school;
        }
        throw CoreFailure.missing("missing.school");
    }
}
