package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReplaceTemporaryPasswordRequest(
    @JsonProperty(required = true) @NotBlank @Email @Size(max = 254) String email,
    @JsonProperty(required = true) @NotBlank @Size(max = 72) String temporaryPassword,
    @JsonProperty(required = true) @NotBlank
    @Size(min = 12, max = 72, message = "{validation.password.size}") String newPassword
) {}
