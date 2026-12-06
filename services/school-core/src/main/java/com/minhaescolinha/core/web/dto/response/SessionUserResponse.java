package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.domain.Actor;
import java.util.UUID;

public record SessionUserResponse(UUID id, String displayName, boolean platformAdmin) {
    public static SessionUserResponse from(Actor actor) {
        return new SessionUserResponse(actor.id(), actor.displayName(), actor.platformAdmin());
    }
}
