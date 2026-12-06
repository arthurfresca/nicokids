package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.services.AccountService;
import com.minhaescolinha.core.domain.Actor;
import com.minhaescolinha.core.web.dto.request.CreateUserRequest;
import com.minhaescolinha.core.web.dto.request.UpdateUserRequest;
import com.minhaescolinha.core.web.dto.response.UserResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/users")
class UserController {
    private final AccountService accounts;

    UserController(AccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    List<UserResponse> list(@AuthenticationPrincipal Actor actor) {
        return accounts.list(actor).stream().map(UserResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse create(@AuthenticationPrincipal Actor actor,
                   @Valid @RequestBody CreateUserRequest input) {
        return UserResponse.from(accounts.create(actor, input.toProfile(), input.password()));
    }

    @GetMapping("/{id}")
    UserResponse get(@AuthenticationPrincipal Actor actor, @PathVariable UUID id) {
        return UserResponse.from(accounts.get(actor, id));
    }

    @PutMapping("/{id}")
    UserResponse update(@AuthenticationPrincipal Actor actor, @PathVariable UUID id,
                   @Valid @RequestBody UpdateUserRequest input) {
        return UserResponse.from(accounts.update(actor, id, input.toProfile(), input.password()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deactivate(@AuthenticationPrincipal Actor actor, @PathVariable UUID id) {
        accounts.deactivate(actor, id);
    }
}
