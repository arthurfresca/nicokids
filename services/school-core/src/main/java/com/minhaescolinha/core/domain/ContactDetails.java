package com.minhaescolinha.core.domain;

import java.util.Locale;
import java.util.Optional;

public final class ContactDetails {
    private ContactDetails() {}

    public static String normalizeEmail(String value) {
        return value.strip().toLowerCase(Locale.ROOT);
    }

    public static Optional<String> normalizePhone(Optional<String> value) {
        return value.map(String::strip).filter(phone -> !phone.isEmpty());
    }
}
