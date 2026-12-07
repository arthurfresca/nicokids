package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.minhaescolinha.core.application.services.SchoolService;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SchoolOwnerRequest(
    @JsonProperty(required = true) @NotBlank @Email @Size(max = 254) String email,
    @JsonProperty(required = true) @NotBlank @Size(max = 120) String displayName
) {
    public SchoolService.Owner toCommand() {
        return new SchoolService.Owner(email, displayName);
    }
}
