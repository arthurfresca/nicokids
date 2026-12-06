package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.minhaescolinha.core.application.services.ClassroomService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.Optional;

public record ClassroomRequest(@JsonProperty(required = true) @NotBlank @Size(max = 120) String name,
                               @JsonProperty(required = true) @NotNull @Min(1900) @Max(2200) Integer schoolYear,
                               @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Positive Integer> capacity, @JsonProperty(required = true) @NotNull Boolean active) {
    public ClassroomService.Input toCommand() {
        return new ClassroomService.Input(name, schoolYear, capacity, active);
    }
}
