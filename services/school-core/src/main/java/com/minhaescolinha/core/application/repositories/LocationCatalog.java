package com.minhaescolinha.core.application.repositories;

import com.minhaescolinha.core.domain.School;
import java.util.List;
import java.util.Optional;

public interface LocationCatalog {
    List<State> states();
    List<City> cities(String state);
    Optional<City> find(School.Location location);

    record State(String code, String name) {}
    record City(int code, String state, String name, String timezone) {}
}
