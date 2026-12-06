package com.minhaescolinha.core.domain;

import java.util.Optional;
import java.util.UUID;

public record User(UUID id, String email, String displayName, Optional<String> phone, Optional<String> cpf, boolean active) {
    public static User fromProfile(UUID id, Profile profile) {
        return new User(id, profile.email(), profile.displayName(), profile.phone(), profile.cpf(), profile.active());
    }

    public record Profile(String email, String displayName, Optional<String> phone, Optional<String> cpf, boolean active) {
        public Profile {
            email = ContactDetails.normalizeEmail(email);
            displayName = displayName.strip();
            phone = ContactDetails.normalizePhone(phone);
        }
    }
}
