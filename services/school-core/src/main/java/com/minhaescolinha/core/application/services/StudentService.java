package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.StudentRepository;
import com.minhaescolinha.core.application.repositories.ClassroomRepository;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.domain.CoreFailure;
import com.minhaescolinha.core.domain.Student;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

public class StudentService {
    private final StudentRepository students;
    private final ClassroomRepository classrooms;
    private final SchoolAccess access;

    public StudentService(StudentRepository students, ClassroomRepository classrooms, SchoolAccess access) {
        this.students = students;
        this.classrooms = classrooms;
        this.access = access;
    }

    public List<Student> list(Actor actor, UUID schoolId) {
        access.read(actor, schoolId);
        return students.list(schoolId);
    }

    public Student get(Actor actor, UUID schoolId, UUID id) {
        access.read(actor, schoolId);
        return find(schoolId, id);
    }

    @Transactional
    public Student create(Actor actor, UUID schoolId, Input input, Optional<UUID> classroomId) {
        access.lockForWrite(actor, schoolId);
        validateClassroom(schoolId, classroomId);
        Student student = input.toStudent(UUID.randomUUID(), schoolId, classroomId);
        students.insert(student);
        return student;
    }

    @Transactional
    public Student update(Actor actor, UUID schoolId, UUID id, Input input) {
        access.lockForWrite(actor, schoolId);
        Student existing = find(schoolId, id);
        Student student = input.toStudent(id, schoolId, existing.classroomId());
        students.update(student);
        return student;
    }

    @Transactional
    public void deactivate(Actor actor, UUID schoolId, UUID id) {
        access.lockForWrite(actor, schoolId);
        Student student = find(schoolId, id);
        students.update(new Student(id, schoolId, student.name(), student.birthDate(), false, student.classroomId()));
    }

    @Transactional
    public Student changeClassroom(Actor actor, UUID schoolId, UUID id, Optional<UUID> classroomId) {
        access.lockForWrite(actor, schoolId);
        Student current = find(schoolId, id);
        if (current.classroomId().equals(classroomId)) return current;
        validateClassroom(schoolId, classroomId);
        Student updated = new Student(id, schoolId, current.name(), current.birthDate(), current.active(), classroomId);
        students.update(updated);
        return updated;
    }

    private void validateClassroom(UUID schoolId, Optional<UUID> classroomId) {
        classroomId.ifPresent(id -> {
            var classroom = classrooms.find(schoolId, id)
                .orElseThrow(() -> CoreFailure.missing("missing.classroom"));
            if (!classroom.active()) throw CoreFailure.conflict("student.classroom-inactive");
        });
    }

    private Student find(UUID schoolId, UUID id) {
        return students.find(schoolId, id).orElseThrow(() -> CoreFailure.missing("missing.student"));
    }

    public record Input(String name, Optional<LocalDate> birthDate, boolean active) {
        Student toStudent(UUID id, UUID schoolId, Optional<UUID> assignedClassroom) {
            return new Student(id, schoolId, name.strip(), birthDate, active, assignedClassroom);
        }
    }
}
