package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.User;
import java.util.Optional;
import java.util.UUID;

public record UserResponse(UUID id, String email, String displayName, Optional<String> phone, Optional<String> cpf, boolean active) {
    public static UserResponse from(User user) {
        return new UserResponse(user.id(), user.email(), user.displayName(), user.phone(), user.cpf(), user.active());
    }
}
