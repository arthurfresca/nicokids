package com.nicokids.core.application.readmodel;

import com.nicokids.core.domain.Membership;

public record MembershipView(Membership membership, String email, String displayName) {}
