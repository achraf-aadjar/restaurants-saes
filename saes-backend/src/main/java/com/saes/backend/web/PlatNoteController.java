package com.saes.backend.web;

import java.util.List;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.saes.backend.security.UserPrincipal;
import com.saes.backend.service.NotePlatService;
import com.saes.backend.web.dto.NoteEnregistreeDto;
import com.saes.backend.web.dto.NoterPlatRequest;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Noter un plat : extension hors cahier des charges, a la demande (n'importe quel client connecte). */
@RestController
@RequestMapping("/api/plats")
@RequiredArgsConstructor
public class PlatNoteController {

    private final NotePlatService notePlatService;

    @PutMapping("/{id}/note")
    public NoteEnregistreeDto noter(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody NoterPlatRequest request) {
        return notePlatService.noter(principal.getId(), id, request.note());
    }

    @GetMapping("/mes-notes")
    public Map<Long, Integer> mesNotes(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam List<Long> platIds) {
        return notePlatService.mesNotes(principal.getId(), platIds);
    }
}
