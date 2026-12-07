package com.minhaescolinha.core.infrastructure.persistence;

import static com.minhaescolinha.core.infrastructure.persistence.generated.Tables.USERS;

import com.minhaescolinha.core.application.repositories.UserRepository;
import com.minhaescolinha.core.domain.User;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.InsertOnDuplicateStep;
import org.jooq.Record;
import org.springframework.stereotype.Repository;

@Repository
class JooqUsers implements UserRepository {
    private final DSLContext db;

    JooqUsers(DSLContext db) {
        this.db = db;
    }

    @Override
    public List<User> list() {
        return db.selectFrom(USERS).orderBy(USERS.DISPLAY_NAME, USERS.ID).fetch(JooqUsers::toDomain);
    }

    @Override
    public Optional<User> find(UUID id) {
        return db.selectFrom(USERS).where(USERS.ID.eq(id)).fetchOptional(JooqUsers::toDomain);
    }

    @Override
    public Optional<User> findForUpdate(UUID id) {
        return db.selectFrom(USERS).where(USERS.ID.eq(id)).forUpdate().fetchOptional(JooqUsers::toDomain);
    }

    @Override
    public Optional<User> findActiveByEmailForUpdate(String email) {
        return db.selectFrom(USERS).where(USERS.EMAIL.eq(email), USERS.ACTIVE.isTrue())
            .forUpdate().fetchOptional(JooqUsers::toDomain);
    }

    @Override
    public void insert(User user) {
        insertValues(user).execute();
    }

    @Override
    public boolean insertIfEmailAvailable(User user) {
        return insertValues(user).onConflict(USERS.EMAIL).doNothing().execute() == 1;
    }

    private InsertOnDuplicateStep<Record> insertValues(User user) {
        return db.insertInto(USERS, USERS.ID, USERS.EMAIL, USERS.DISPLAY_NAME, USERS.PHONE, USERS.CPF, USERS.ACTIVE)
            .values(user.id(), user.email(), user.displayName(), user.phone().orElse(null), user.cpf().orElse(null),
                user.active());
    }

    @Override
    public void update(User user) {
        db.update(USERS).set(USERS.EMAIL, user.email()).set(USERS.DISPLAY_NAME, user.displayName())
            .set(USERS.PHONE, user.phone().orElse(null)).set(USERS.CPF, user.cpf().orElse(null)).set(USERS.ACTIVE, user.active())
            .where(USERS.ID.eq(user.id())).execute();
    }

    private static User toDomain(Record row) {
        return new User(row.get(USERS.ID), row.get(USERS.EMAIL), row.get(USERS.DISPLAY_NAME),
            Optional.ofNullable(row.get(USERS.PHONE)), Optional.ofNullable(row.get(USERS.CPF)), row.get(USERS.ACTIVE));
    }
}
