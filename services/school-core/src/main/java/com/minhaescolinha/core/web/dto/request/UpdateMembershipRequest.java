package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.minhaescolinha.core.domain.SchoolRole;
import jakarta.validation.constraints.NotNull;

public record UpdateMembershipRequest(@JsonProperty(required = true) @NotNull SchoolRole role, @JsonProperty(required = true) @NotNull Boolean active) {}
