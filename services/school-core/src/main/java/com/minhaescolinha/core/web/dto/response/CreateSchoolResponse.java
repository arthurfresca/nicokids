package com.minhaescolinha.core.web.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.minhaescolinha.core.application.services.SchoolService;
import java.util.Optional;

public record CreateSchoolResponse(
    @JsonUnwrapped SchoolResponse school,
    @JsonInclude(JsonInclude.Include.NON_ABSENT) Optional<TemporaryAccessResponse> temporaryAccess
) {
    public static CreateSchoolResponse from(SchoolService.Created created) {
        return new CreateSchoolResponse(SchoolResponse.from(created.school()),
            created.temporaryAccess().map(TemporaryAccessResponse::from));
    }
}
