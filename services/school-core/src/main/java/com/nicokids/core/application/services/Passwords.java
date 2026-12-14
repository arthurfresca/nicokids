package com.nicokids.core.application.services;

import com.nicokids.core.domain.CoreFailure;
import java.nio.charset.StandardCharsets;

final class Passwords {
    private Passwords() {}

    static boolean supportedByBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    static void requireValid(String password) {
        if (password == null || password.isBlank() || password.length() < 12 || !supportedByBcrypt(password)) {
            throw CoreFailure.invalid("password.policy");
        }
    }
}
