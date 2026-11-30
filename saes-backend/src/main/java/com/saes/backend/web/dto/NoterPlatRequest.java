package com.saes.backend.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Noter un plat : extension hors cahier des charges, a la demande. */
public record NoterPlatRequest(@NotNull @Min(1) @Max(5) Integer note) {
}
