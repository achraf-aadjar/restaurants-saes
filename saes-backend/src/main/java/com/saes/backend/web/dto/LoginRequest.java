package com.saes.backend.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Size(max = 255) String email,
        @NotBlank @Size(max = 1024) String motDePasse,
        @Pattern(regexp = "[0-9]{6}") String code,
        Boolean equipe) {
}
