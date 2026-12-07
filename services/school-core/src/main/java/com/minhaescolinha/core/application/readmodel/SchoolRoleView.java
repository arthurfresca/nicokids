package com.minhaescolinha.core.application.readmodel;

import com.minhaescolinha.core.domain.SchoolRole;
import java.util.UUID;

public record SchoolRoleView(UUID schoolId, String schoolName, SchoolRole role, boolean schoolActive) {}
