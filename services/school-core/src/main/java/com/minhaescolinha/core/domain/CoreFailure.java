package com.minhaescolinha.core.domain;

public final class CoreFailure extends RuntimeException {
    public enum Kind { INVALID, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT }

    private final Kind kind;

    private CoreFailure(Kind kind, String messageKey) {
        super(messageKey);
        this.kind = kind;
    }

    public String messageKey() {
        return getMessage();
    }

    public Kind kind() {
        return kind;
    }

    public static CoreFailure invalid(String messageKey) {
        return new CoreFailure(Kind.INVALID, messageKey);
    }

    public static CoreFailure unauthenticated(String messageKey) {
        return new CoreFailure(Kind.UNAUTHENTICATED, messageKey);
    }

    public static CoreFailure forbidden(String messageKey) {
        return new CoreFailure(Kind.FORBIDDEN, messageKey);
    }

    public static CoreFailure missing(String messageKey) {
        return new CoreFailure(Kind.NOT_FOUND, messageKey);
    }

    public static CoreFailure conflict(String messageKey) {
        return new CoreFailure(Kind.CONFLICT, messageKey);
    }
}
