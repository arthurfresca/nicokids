package com.minhaescolinha.core.application.services;

import com.minhaescolinha.core.domain.CoreFailure;
import java.nio.charset.StandardCharsets;

final class Passwords {
    private Passwords() {}

    static boolean supportedByBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    static void requireValid(String password) {
        if (password == null || password.isBlank() || password.length() < 12 || !supportedByBcrypt(password)) {
            throw CoreFailure.invalid("Password must be at least 12 characters and at most 72 UTF-8 bytes");
        }
    }
}
