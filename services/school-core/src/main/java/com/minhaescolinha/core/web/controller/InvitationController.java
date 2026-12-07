package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.InvitationService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.AcceptInvitationRequest;
import com.minhaescolinha.core.web.dto.request.CreateInvitationRequest;
import com.minhaescolinha.core.web.dto.response.CreateInvitationResponse;
import com.minhaescolinha.core.web.dto.response.InvitationResponse;
import com.minhaescolinha.core.web.dto.response.MembershipResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class InvitationController {
    private final InvitationService invitations;

    private final URI invitationPage;

    InvitationController(InvitationService invitations,
                         @Value("${core.invitation-page:http://localhost:3000/invite}") URI invitationPage) {
        this.invitations = invitations;
        this.invitationPage = invitationPage;
    }

    @GetMapping("/v1/schools/{schoolId}/invitations")
    List<InvitationResponse> list(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId) {
        return invitations.list(actor, schoolId).stream().map(InvitationResponse::from).toList();
    }

    @PostMapping("/v1/schools/{schoolId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    CreateInvitationResponse issue(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId,
                                   @Valid @RequestBody CreateInvitationRequest request) {
        var issued = invitations.issue(actor, schoolId, request.email(), request.role());
        URI link = UriComponentsBuilder.fromUri(invitationPage).fragment("token=" + issued.token()).build().toUri();
        return CreateInvitationResponse.from(issued, link);
    }

    @DeleteMapping("/v1/schools/{schoolId}/invitations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(@AuthenticationPrincipal Actor actor, @PathVariable UUID schoolId, @PathVariable UUID id) {
        invitations.revoke(actor, schoolId, id);
    }

    @PostMapping("/v1/invitations/accept")
    MembershipResponse accept(@AuthenticationPrincipal Actor actor, @Valid @RequestBody AcceptInvitationRequest request) {
        return MembershipResponse.from(invitations.accept(request.token(), Optional.ofNullable(actor), request.registration()));
    }
}
