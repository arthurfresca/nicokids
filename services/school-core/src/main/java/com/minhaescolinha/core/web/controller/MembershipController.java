package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.MembershipService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.CreateMembershipRequest;
import com.minhaescolinha.core.web.dto.request.UpdateMembershipRequest;
import com.minhaescolinha.core.web.dto.response.MembershipResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/schools/{schoolId}/memberships")
class MembershipController {
    private final MembershipService memberships;

    MembershipController(MembershipService memberships) {
        this.memberships = memberships;
    }

    @GetMapping
    List<MembershipResponse> list(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return memberships.list(actor, schoolId).stream().map(MembershipResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    MembershipResponse create(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                          @Valid @RequestBody CreateMembershipRequest input) {
        return MembershipResponse.from(memberships.create(actor, schoolId, input.email(), input.role()));
    }

    @GetMapping("/{id}")
    MembershipResponse get(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        return MembershipResponse.from(memberships.get(actor, schoolId, id));
    }

    @PutMapping("/{id}")
    MembershipResponse update(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id,
                          @Valid @RequestBody UpdateMembershipRequest input) {
        return MembershipResponse.from(memberships.update(actor, schoolId, id, input.role(), input.active()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        memberships.revoke(actor, schoolId, id);
    }

}
