package com.nicokids.core.domain;

import java.util.UUID;

public record Actor(UUID id, String displayName, boolean platformAdmin) {}
