package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.School;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SchoolRepository {
    List<School> list();
    List<School> listAdministeredBy(UUID userId);
    Optional<School> find(UUID schoolId);
    Optional<School> findAdministeredBy(UUID schoolId, UUID userId);
    Optional<School> findForUpdate(UUID schoolId);
    void insert(School school);
    void update(School school);
    void recordActivation(UUID schoolId, UUID confirmedBy, OffsetDateTime confirmedAt);
}
