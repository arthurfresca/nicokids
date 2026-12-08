package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.minhaescolinha.core.application.services.StudentService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public record CreateStudentRequest(
    @JsonProperty(required = true) @NotBlank @Size(max = 150) String name,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@PastOrPresent LocalDate> birthDate,
    @JsonProperty(required = true) @NotNull Boolean active,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<UUID> classroomId
) {
    public StudentService.Input toCommand() {
        return new StudentService.Input(name, birthDate, active);
    }
}
