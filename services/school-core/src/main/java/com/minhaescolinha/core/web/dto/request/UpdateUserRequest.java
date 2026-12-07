package com.minhaescolinha.core.web.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.minhaescolinha.core.domain.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Optional;

public record UpdateUserRequest(@JsonProperty(required = true) @NotBlank @Email @Size(max = 254) String email,
                                @JsonProperty(required = true) @NotBlank @Size(max = 120) String displayName,
                                @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Size(max = 32) String> phone,
                                @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Pattern(regexp = "[0-9]{11}", message = "{validation.cpf}") String> cpf,
                                @JsonSetter(nulls = Nulls.AS_EMPTY) Optional<@Size(min = 12, max = 72, message = "{validation.password.size}") String> password,
                                @JsonProperty(required = true) @NotNull Boolean active) {
    public User.Profile toProfile() {
        return new User.Profile(email, displayName, phone, cpf, active);
    }
}
