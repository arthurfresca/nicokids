package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;

public record SchoolBanRequest(@JsonProperty(required = true) @NotNull Boolean banned) {}
