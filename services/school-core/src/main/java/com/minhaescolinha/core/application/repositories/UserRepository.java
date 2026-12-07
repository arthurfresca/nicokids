package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.User;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository {
    List<User> list();
    Optional<User> find(UUID id);
    Optional<User> findForUpdate(UUID id);
    Optional<User> findActiveByEmailForUpdate(String email);
    void insert(User user);
    boolean insertIfEmailAvailable(User user);
    void update(User user);
}
