package com.minhaescolinha.core.domain;

import java.util.Optional;
import java.util.UUID;

public record Classroom(UUID id, UUID schoolId, String name, int schoolYear, Optional<Integer> capacity, boolean active) {}
