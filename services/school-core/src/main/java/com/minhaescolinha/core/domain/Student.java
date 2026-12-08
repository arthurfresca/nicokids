package com.minhaescolinha.core.domain;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public record Student(UUID id, UUID schoolId, String name, Optional<LocalDate> birthDate, boolean active,
                      Optional<UUID> classroomId) {}
