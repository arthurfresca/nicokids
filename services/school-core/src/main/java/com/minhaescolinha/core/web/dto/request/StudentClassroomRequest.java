package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import java.util.Optional;
import java.util.UUID;

public record StudentClassroomRequest(
    @JsonProperty(required = true) @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<UUID> classroomId
) {}
