package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.minhaescolinha.core.domain.SchoolRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateInvitationRequest(
    @JsonProperty(required = true) @NotBlank @Email @Size(max = 254) String email,
    @JsonProperty(required = true) @NotNull SchoolRole role
) {}
