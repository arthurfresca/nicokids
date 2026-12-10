package com.minhaescolinha.core.web.dto.request;

import com.minhaescolinha.core.domain.School;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record SchoolLocationRequest(@NotBlank String countryCode, @NotBlank String stateCode,
                                    @NotNull @Positive Integer cityCode) {
    School.Location toDomain() { return new School.Location(countryCode, stateCode, cityCode); }
}
