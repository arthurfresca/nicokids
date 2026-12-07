package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.application.readmodel.MembershipView;
import com.minhaescolinha.core.application.readmodel.SchoolRoleView;
import com.minhaescolinha.core.domain.Membership;
import com.minhaescolinha.core.domain.SchoolRole;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MembershipRepository {
    List<MembershipView> list(UUID schoolId);
    List<SchoolRoleView> listActiveRoles(UUID userId);
    Optional<MembershipView> findView(UUID schoolId, UUID id);
    Optional<Membership> find(UUID schoolId, UUID userId, SchoolRole role);
    boolean isSchoolAdmin(UUID schoolId, UUID userId);
    boolean hasActiveAdmin(UUID schoolId);
    boolean hasOtherActiveAdmin(UUID schoolId, UUID id);
    boolean hasActiveMembership(UUID userId);
    void insert(Membership membership);
    void update(Membership membership);
}
