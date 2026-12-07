package com.minhaescolinha.core.domain;

import java.util.Optional;
import java.util.UUID;

public record School(UUID id, String name, String slug, String timezone, String locale,
                     Optional<String> email, Optional<String> phone, Optional<String> cnpj, SchoolStatus status) {
    public boolean active() {
        return status == SchoolStatus.ACTIVE;
    }

    public School withStatus(SchoolStatus nextStatus) {
        return new School(id, name, slug, timezone, locale, email, phone, cnpj, nextStatus);
    }
}
