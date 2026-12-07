package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.minhaescolinha.core.application.services.InvitationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Optional;

public record AcceptInvitationRequest(
    @JsonProperty(required = true) @NotBlank @Size(max = 100) String token,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Valid InvitedAccountRequest> account
) {
    public Optional<InvitationService.NewAccount> registration() {
        return account.map(InvitedAccountRequest::toCommand);
    }
}
