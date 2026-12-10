package com.minhaescolinha.core.web.controller;

import com.minhaescolinha.core.application.repositories.LocationCatalog;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/locations/BR/states")
class LocationController {
    private final LocationCatalog catalog;

    LocationController(LocationCatalog catalog) { this.catalog = catalog; }

    @GetMapping
    List<StateLocations> states() {
        return catalog.states().stream().map(state -> new StateLocations(state.code(), state.name(), catalog.cities(state.code()))).toList();
    }

    record StateLocations(String code, String name, List<LocationCatalog.City> cities) {}
}
