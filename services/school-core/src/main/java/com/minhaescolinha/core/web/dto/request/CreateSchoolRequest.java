package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.minhaescolinha.core.application.services.SchoolService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Optional;

public record CreateSchoolRequest(
    @JsonProperty(required = true) @NotBlank @Size(max = 150) String name,
    @JsonProperty(required = true) @NotBlank @Size(max = 80) @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*", message = "{validation.slug}") String slug,
    @Size(max = 64) String timezone,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Valid SchoolLocationRequest> location,
    @JsonProperty(required = true) @NotBlank @Size(max = 32) String locale,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Email @Size(max = 254) String> email,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Size(max = 32) String> phone,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Pattern(regexp = "[A-Z0-9]{12}[0-9]{2}", message = "{validation.cnpj}") String> cnpj,
    @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Valid SchoolOwnerRequest> owner
) {
    @JsonAnySetter
    void rejectUnknownField(String name, Object value) {
        throw new IllegalArgumentException("Unexpected school creation field: " + name);
    }

    public SchoolService.Profile toCommand() {
        return new SchoolService.Profile(name, slug, timezone, locale, email, phone, cnpj, location.map(SchoolLocationRequest::toDomain));
    }
}
