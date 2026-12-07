package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.Student;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentRepository {
    List<Student> list(UUID schoolId);
    Optional<Student> find(UUID schoolId, UUID id);
    void insert(Student student);
    void update(Student student);
}
