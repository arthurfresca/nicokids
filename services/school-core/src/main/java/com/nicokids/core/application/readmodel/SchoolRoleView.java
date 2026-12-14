package com.nicokids.core.application.readmodel;

import com.nicokids.core.domain.SchoolRole;
import java.util.UUID;

public record SchoolRoleView(UUID schoolId, String schoolName, SchoolRole role, boolean schoolActive) {}
