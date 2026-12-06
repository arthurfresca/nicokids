package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.Classroom;
import java.util.Optional;
import java.util.UUID;

public record ClassroomResponse(UUID id, UUID schoolId, String name, int schoolYear, Optional<Integer> capacity, boolean active) {
    public static ClassroomResponse from(Classroom classroom) {
        return new ClassroomResponse(classroom.id(), classroom.schoolId(), classroom.name(),
            classroom.schoolYear(), classroom.capacity(), classroom.active());
    }
}
