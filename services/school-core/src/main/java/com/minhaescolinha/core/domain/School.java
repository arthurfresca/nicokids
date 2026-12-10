package com.minhaescolinha.core.domain;

import java.util.Optional;
import java.util.UUID;

public record School(UUID id, String name, String slug, String timezone, String locale,
                     Optional<String> email, Optional<String> phone, Optional<String> cnpj, SchoolStatus status,
                     Optional<Location> location) {
    public record Location(String countryCode, String stateCode, int cityCode) {}

    public School(UUID id, String name, String slug, String timezone, String locale, Optional<String> email,
                  Optional<String> phone, Optional<String> cnpj, SchoolStatus status) {
        this(id, name, slug, timezone, locale, email, phone, cnpj, status, Optional.empty());
    }
    public boolean active() {
        return status == SchoolStatus.ACTIVE;
    }

    public School withStatus(SchoolStatus nextStatus) {
        return new School(id, name, slug, timezone, locale, email, phone, cnpj, nextStatus, location);
    }
}
