package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.AccountService;
import com.minhaescolinha.core.web.dto.request.RegistrationRequest;
import com.minhaescolinha.core.web.dto.response.UserResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RegistrationController {
    private final AccountService accounts;

    RegistrationController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/v1/registration")
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse register(@Valid @RequestBody RegistrationRequest request) {
        return UserResponse.from(accounts.register(request.toProfile(), request.password()));
    }
}
