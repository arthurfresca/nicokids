package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.SchoolService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.CreateSchoolRequest;
import com.minhaescolinha.core.web.dto.request.SchoolBanRequest;
import com.minhaescolinha.core.web.dto.request.SchoolRequest;
import com.minhaescolinha.core.web.dto.request.SchoolOwnerRequest;
import com.minhaescolinha.core.web.dto.response.CreateSchoolResponse;
import com.minhaescolinha.core.web.dto.response.SchoolResponse;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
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
    ResponseEntity<CreateSchoolResponse> create(@AuthenticationPrincipal Actor actor,
                                                @Valid @RequestBody CreateSchoolRequest input) {
        var created = schools.create(actor, input.toCommand(), input.owner().map(SchoolOwnerRequest::toCommand));
        // TODO: deliver temporary access through a verified channel here, after the transaction commits.
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
            .body(CreateSchoolResponse.from(created));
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

    @PutMapping("/{schoolId}/activation")
    SchoolResponse activate(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return SchoolResponse.from(schools.activate(actor, schoolId));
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
