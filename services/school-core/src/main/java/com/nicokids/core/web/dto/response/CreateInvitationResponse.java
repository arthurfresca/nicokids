package com.nicokids.core.web.dto.response;

import com.nicokids.core.application.services.InvitationService;
import java.net.URI;

public record CreateInvitationResponse(InvitationResponse invitation, String token, URI link) {
    public static CreateInvitationResponse from(InvitationService.Issued issued, URI link) {
        return new CreateInvitationResponse(InvitationResponse.from(issued.invitation()), issued.token(), link);
    }
}
