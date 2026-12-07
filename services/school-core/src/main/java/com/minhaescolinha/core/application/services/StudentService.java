package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.application.repositories.StudentRepository;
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
    private final SchoolAccess access;

    public StudentService(StudentRepository students, SchoolAccess access) {
        this.students = students;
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
    public Student create(Actor actor, UUID schoolId, Input input) {
        access.lockActiveForWrite(actor, schoolId);
        Student student = input.toStudent(UUID.randomUUID(), schoolId);
        students.insert(student);
        return student;
    }

    @Transactional
    public Student update(Actor actor, UUID schoolId, UUID id, Input input) {
        access.lockActiveForWrite(actor, schoolId);
        find(schoolId, id);
        Student student = input.toStudent(id, schoolId);
        students.update(student);
        return student;
    }

    @Transactional
    public void deactivate(Actor actor, UUID schoolId, UUID id) {
        access.lockForWrite(actor, schoolId);
        Student student = find(schoolId, id);
        students.update(new Student(id, schoolId, student.name(), student.birthDate(), false));
    }

    private Student find(UUID schoolId, UUID id) {
        return students.find(schoolId, id).orElseThrow(() -> CoreFailure.missing("Student"));
    }

    public record Input(String name, Optional<LocalDate> birthDate, boolean active) {
        Student toStudent(UUID id, UUID schoolId) {
            return new Student(id, schoolId, name.strip(), birthDate, active);
        }
    }
}
