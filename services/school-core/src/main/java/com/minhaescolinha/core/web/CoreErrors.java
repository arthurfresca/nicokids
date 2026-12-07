package com.minhaescolinha.core.web;

import com.fasterxml.jackson.databind.exc.MismatchedInputException;
import com.minhaescolinha.core.domain.CoreFailure;
import java.util.stream.Collectors;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice
class CoreErrors {
    private final MessageSource messages;

    CoreErrors(MessageSource messages) {
        this.messages = messages;
    }

    @ExceptionHandler(CoreFailure.class)
    ProblemDetail coreFailure(CoreFailure failure) {
        HttpStatus status = switch (failure.kind()) {
            case INVALID -> HttpStatus.BAD_REQUEST;
            case UNAUTHENTICATED -> HttpStatus.UNAUTHORIZED;
            case FORBIDDEN -> HttpStatus.FORBIDDEN;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
        };
        ProblemDetail response = problem(status, message(failure.messageKey()));
        if ("auth.password-change-required".equals(failure.messageKey())) {
            response.setType(java.net.URI.create("urn:minha-escolinha:password-change-required"));
        }
        return response;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail dataConflict() {
        return problem(HttpStatus.CONFLICT, message("request.conflict"));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail malformedInput(HttpMessageNotReadableException exception) {
        if (exception.getCause() instanceof MismatchedInputException mismatch && !mismatch.getPath().isEmpty()) {
            String field = mismatch.getPath().getLast().getFieldName();
            if (field != null && field.matches("[a-zA-Z][a-zA-Z0-9]{0,63}")) {
                return problem(HttpStatus.BAD_REQUEST, message("request.field-invalid", fieldLabel(field)));
            }
        }
        return problem(HttpStatus.BAD_REQUEST, message("request.invalid-json"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalidInput(MethodArgumentNotValidException exception) {
        String details = exception.getBindingResult().getFieldErrors().stream()
            .map(this::fieldMessage)
            .distinct().collect(Collectors.joining(" "));
        return problem(HttpStatus.BAD_REQUEST, details.isEmpty() ? message("request.validation") : details);
    }

    private ProblemDetail problem(HttpStatus status, String detail) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(message("problem.title." + status.value()));
        return problem;
    }

    private String fieldMessage(FieldError error) {
        String validationMessage = error.getDefaultMessage();
        return message("request.field-detail", fieldLabel(error.getField()),
            validationMessage == null ? message("request.invalid-value") : validationMessage);
    }

    private String fieldLabel(String field) {
        return messages.getMessage("field." + field, null, field, LocaleContextHolder.getLocale());
    }

    private String message(String key, Object... arguments) {
        return messages.getMessage(key, arguments, LocaleContextHolder.getLocale());
    }
}
