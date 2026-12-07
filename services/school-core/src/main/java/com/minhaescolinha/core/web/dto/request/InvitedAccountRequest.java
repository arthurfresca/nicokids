package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.minhaescolinha.core.application.services.InvitationService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InvitedAccountRequest(
    @JsonProperty(required = true) @NotBlank @Size(max = 120) String displayName,
    @JsonProperty(required = true) @NotBlank @Size(min = 12, max = 72, message = "{validation.password.size}") String password
) {
    InvitationService.NewAccount toCommand() {
        return new InvitationService.NewAccount(displayName, password);
    }
}
