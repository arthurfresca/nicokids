package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.ClassroomRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.Classroom;
import com.minhaescolinha.core.domain.CoreFailure;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class ClassroomService {
    private final ClassroomRepository classrooms;
    private final SchoolAccess access;

    public ClassroomService(ClassroomRepository classrooms, SchoolAccess access) {
        this.classrooms = classrooms;
        this.access = access;
    }

    public List<Classroom> list(Actor actor, UUID school) {
        access.read(actor, school);
        return classrooms.list(school);
    }

    public Classroom get(Actor actor, UUID school, UUID id) {
        access.read(actor, school);
        return find(school, id);
    }

    @Transactional
    public Classroom create(Actor actor, UUID school, Input input) {
        Classroom classroom = input.toClassroom(school, UUID.randomUUID());
        access.lockActiveForWrite(actor, school);
        classrooms.insert(classroom);
        return classroom;
    }

    @Transactional
    public Classroom update(Actor actor, UUID school, UUID id, Input input) {
        access.lockActiveForWrite(actor, school);
        find(school, id);
        Classroom updated = input.toClassroom(school, id);
        classrooms.update(updated);
        return updated;
    }

    @Transactional
    public void deactivate(Actor actor, UUID school, UUID id) {
        access.lockForWrite(actor, school);
        Classroom existing = find(school, id);
        classrooms.update(new Classroom(id, school, existing.name(), existing.schoolYear(), existing.capacity(), false));
    }

    private Classroom find(UUID school, UUID id) {
        return classrooms.find(school, id).orElseThrow(() -> CoreFailure.missing("Classroom"));
    }

    public record Input(String name, int schoolYear, Optional<Integer> capacity, boolean active) {
        private Classroom toClassroom(UUID school, UUID id) {
            return new Classroom(id, school, name.strip(), schoolYear, capacity, active);
        }
    }
}
