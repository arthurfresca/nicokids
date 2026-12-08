package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.StudentService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.StudentRequest;
import com.minhaescolinha.core.web.dto.request.CreateStudentRequest;
import com.minhaescolinha.core.web.dto.request.StudentClassroomRequest;
import com.minhaescolinha.core.web.dto.response.StudentResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/schools/{schoolId}/students")
class StudentController {
    private final StudentService students;

    StudentController(StudentService students) {
        this.students = students;
    }

    @GetMapping
    List<StudentResponse> list(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return students.list(actor, schoolId).stream().map(StudentResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    StudentResponse create(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                   @Valid @RequestBody CreateStudentRequest input) {
        return StudentResponse.from(students.create(actor, schoolId, input.toCommand(), input.classroomId()));
    }

    @GetMapping("/{id}")
    StudentResponse get(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        return StudentResponse.from(students.get(actor, schoolId, id));
    }

    @PutMapping("/{id}")
    StudentResponse update(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id,
                   @Valid @RequestBody StudentRequest input) {
        return StudentResponse.from(students.update(actor, schoolId, id, input.toCommand()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deactivate(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        students.deactivate(actor, schoolId, id);
    }

    @PutMapping("/{id}/classroom")
    StudentResponse changeClassroom(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id,
                                    @Valid @RequestBody StudentClassroomRequest input) {
        return StudentResponse.from(students.changeClassroom(actor, schoolId, id, input.classroomId()));
    }
}
