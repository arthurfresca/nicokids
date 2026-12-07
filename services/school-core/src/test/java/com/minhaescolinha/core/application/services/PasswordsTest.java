package com.minhaescolinha.core.application.services;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.minhaescolinha.core.domain.CoreFailure;
import org.junit.jupiter.api.Test;

class PasswordsTest {
    @Test
    void acceptsMinimumLengthAndMaximumUtf8ByteLength() {
        assertThatCode(() -> Passwords.requireValid("a".repeat(12))).doesNotThrowAnyException();
        assertThatCode(() -> Passwords.requireValid("\u00e9".repeat(36))).doesNotThrowAnyException();
    }

    @Test
    void rejectsShortBlankAndOversizedPasswords() {
        assertThatThrownBy(() -> Passwords.requireValid("a".repeat(11))).isInstanceOf(CoreFailure.class);
        assertThatThrownBy(() -> Passwords.requireValid(" ".repeat(12))).isInstanceOf(CoreFailure.class);
        assertThatThrownBy(() -> Passwords.requireValid("\u00e9".repeat(37))).isInstanceOf(CoreFailure.class);
    }
}
