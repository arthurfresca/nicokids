package com.minhaescolinha.core.application.readmodel;

import com.minhaescolinha.core.domain.Membership;

public record MembershipView(Membership membership, String email, String displayName) {}
