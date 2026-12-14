package com.nicokids.core.web.dto.response;

import com.nicokids.core.application.readmodel.SchoolRoleView;
import com.nicokids.core.domain.SchoolRole;
import java.util.UUID;

public record SchoolRoleResponse(UUID schoolId, String schoolName, SchoolRole role, boolean schoolActive) {
    public static SchoolRoleResponse from(SchoolRoleView view) {
        return new SchoolRoleResponse(view.schoolId(), view.schoolName(), view.role(), view.schoolActive());
    }
}
