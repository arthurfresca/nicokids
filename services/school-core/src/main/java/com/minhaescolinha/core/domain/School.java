package com.minhaescolinha.core.domain;

import java.util.Optional;
import java.util.UUID;

public record School(UUID id, String name, String slug, String timezone, String locale,
                     Optional<String> email, Optional<String> phone, Optional<String> cnpj, boolean active) {}
