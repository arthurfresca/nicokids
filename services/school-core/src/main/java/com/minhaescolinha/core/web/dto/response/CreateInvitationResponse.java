package com.minhaescolinha.core.web.dto.response;

import com.minhaescolinha.core.application.services.InvitationService;

public record CreateInvitationResponse(InvitationResponse invitation, String token) {
    public static CreateInvitationResponse from(InvitationService.Issued issued) {
        return new CreateInvitationResponse(InvitationResponse.from(issued.invitation()), issued.token());
    }
}
