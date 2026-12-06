package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.ClassroomService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.ClassroomRequest;
import com.minhaescolinha.core.web.dto.response.ClassroomResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/schools/{schoolId}/classrooms")
class ClassroomController {
    private final ClassroomService classrooms;

    ClassroomController(ClassroomService classrooms) {
        this.classrooms = classrooms;
    }

    @GetMapping
    List<ClassroomResponse> list(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return classrooms.list(actor, schoolId).stream().map(ClassroomResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ClassroomResponse create(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                   @Valid @RequestBody ClassroomRequest input) {
        return ClassroomResponse.from(classrooms.create(actor, schoolId, input.toCommand()));
    }

    @GetMapping("/{id}")
    ClassroomResponse get(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        return ClassroomResponse.from(classrooms.get(actor, schoolId, id));
    }

    @PutMapping("/{id}")
    ClassroomResponse update(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id,
                   @Valid @RequestBody ClassroomRequest input) {
        return ClassroomResponse.from(classrooms.update(actor, schoolId, id, input.toCommand()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deactivate(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        classrooms.deactivate(actor, schoolId, id);
    }
}
