package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.SchoolService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.CreateSchoolRequest;
import com.minhaescolinha.core.web.dto.request.SchoolBanRequest;
import com.minhaescolinha.core.web.dto.request.SchoolRequest;
import com.minhaescolinha.core.web.dto.response.SchoolResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/schools")
class SchoolController {
    private final SchoolService schools;

    SchoolController(SchoolService schools) {
        this.schools = schools;
    }

    @GetMapping
    List<SchoolResponse> list(@AuthenticationPrincipal Actor actor) {
        return schools.list(actor).stream().map(SchoolResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SchoolResponse create(@AuthenticationPrincipal Actor actor,
                          @Valid @RequestBody CreateSchoolRequest input) {
        return SchoolResponse.from(schools.create(actor, input.toCommand()));
    }

    @GetMapping("/{schoolId}")
    SchoolResponse get(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return SchoolResponse.from(schools.get(actor, schoolId));
    }

    @PutMapping("/{schoolId}")
    SchoolResponse update(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                   @Valid @RequestBody SchoolRequest input) {
        return SchoolResponse.from(schools.update(actor, schoolId, input.toCommand(), input.active()));
    }

    @PutMapping("/{schoolId}/ban")
    SchoolResponse setBanned(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                             @Valid @RequestBody SchoolBanRequest input) {
        return SchoolResponse.from(schools.setBanned(actor, schoolId, input.banned()));
    }

    @DeleteMapping("/{schoolId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deactivate(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        schools.deactivate(actor, schoolId);
    }
}
