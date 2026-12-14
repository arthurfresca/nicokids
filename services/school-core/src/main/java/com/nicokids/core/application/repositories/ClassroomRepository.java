package com.nicokids.core.application.repositories;

import com.nicokids.core.domain.Classroom;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassroomRepository {
    List<Classroom> list(UUID schoolId);
    Optional<Classroom> find(UUID schoolId, UUID id);
    void insert(Classroom classroom);
    void update(Classroom classroom);
}
