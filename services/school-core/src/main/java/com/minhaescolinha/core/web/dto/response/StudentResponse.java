package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.Student;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public record StudentResponse(UUID id, UUID schoolId, String name, Optional<LocalDate> birthDate, boolean active,
                              Optional<UUID> classroomId) {
    public static StudentResponse from(Student student) {
        return new StudentResponse(student.id(), student.schoolId(), student.name(), student.birthDate(), student.active(),
            student.classroomId());
    }
}
