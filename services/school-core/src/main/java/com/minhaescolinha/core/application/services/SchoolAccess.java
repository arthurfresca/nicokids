package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.MembershipRepository;
import com.minhaescolinha.core.application.repositories.SchoolRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.School;
import java.util.UUID;

public final class SchoolAccess {
    private final SchoolRepository schools;
    private final MembershipRepository memberships;

    public SchoolAccess(SchoolRepository schools, MembershipRepository memberships) {
        this.schools = schools;
        this.memberships = memberships;
    }

    public School read(Actor actor, UUID schoolId) {
        var school = actor.platformAdmin() ? schools.find(schoolId) : schools.findAdministeredBy(schoolId, actor.id());
        return school.orElseThrow(() -> CoreFailure.missing("School"));
    }

    // School writes and membership changes take the same lock before checking access.
    public School lockForWrite(Actor actor, UUID schoolId) {
        return authorize(actor, schools.findForUpdate(schoolId).orElseThrow(() -> CoreFailure.missing("School")));
    }

    public School lockActiveForWrite(Actor actor, UUID schoolId) {
        School school = lockForWrite(actor, schoolId);
        if (!school.active()) throw CoreFailure.conflict("School is inactive");
        return school;
    }

    public static void requirePlatformAdmin(Actor actor) {
        if (!actor.platformAdmin()) throw CoreFailure.forbidden("Platform administrator required");
    }

    private School authorize(Actor actor, School school) {
        if (actor.platformAdmin() || (school.active() && memberships.isSchoolAdmin(school.id(), actor.id()))) {
            return school;
        }
        throw CoreFailure.missing("School");
    }
}
