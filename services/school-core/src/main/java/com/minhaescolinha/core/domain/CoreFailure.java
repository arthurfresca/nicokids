package com.minhaescolinha.core.domain;

public final class CoreFailure extends RuntimeException {
    public enum Kind { INVALID, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT }

    private final Kind kind;

    private CoreFailure(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind kind() {
        return kind;
    }

    public static CoreFailure invalid(String message) {
        return new CoreFailure(Kind.INVALID, message);
    }

    public static CoreFailure unauthenticated(String message) {
        return new CoreFailure(Kind.UNAUTHENTICATED, message);
    }

    public static CoreFailure forbidden(String message) {
        return new CoreFailure(Kind.FORBIDDEN, message);
    }

    public static CoreFailure missing(String resource) {
        return new CoreFailure(Kind.NOT_FOUND, resource + " not found");
    }

    public static CoreFailure conflict(String message) {
        return new CoreFailure(Kind.CONFLICT, message);
    }
}
