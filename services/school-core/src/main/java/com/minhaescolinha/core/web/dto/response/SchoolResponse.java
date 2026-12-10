package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.School;
import com.minhaescolinha.core.domain.SchoolStatus;
import java.util.Optional;
import java.util.UUID;

public record SchoolResponse(UUID id, String name, String slug, String timezone, String locale,
                             Optional<String> email, Optional<String> phone, Optional<String> cnpj, SchoolStatus status, boolean active,
                             Optional<School.Location> location) {
    public static SchoolResponse from(School school) {
        return new SchoolResponse(school.id(), school.name(), school.slug(), school.timezone(), school.locale(),
            school.email(), school.phone(), school.cnpj(), school.status(), school.active(), school.location());
    }
}
