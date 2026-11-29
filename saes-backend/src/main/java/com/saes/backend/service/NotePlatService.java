package com.saes.backend.service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.saes.backend.domain.NotePlat;
import com.saes.backend.domain.Plat;
import com.saes.backend.domain.Utilisateur;
import com.saes.backend.repository.NotePlatRepository;
import com.saes.backend.repository.NotePlatRepository.MoyenneNote;
import com.saes.backend.repository.PlatRepository;
import com.saes.backend.repository.UtilisateurRepository;
import com.saes.backend.web.dto.NoteEnregistreeDto;
import com.saes.backend.web.error.ApiException;

import lombok.RequiredArgsConstructor;

/** Noter un plat : extension hors cahier des charges, a la demande (n'importe quel client connecte). */
@Service
@RequiredArgsConstructor
public class NotePlatService {

    private final NotePlatRepository notePlatRepository;
    private final PlatRepository platRepository;
    private final UtilisateurRepository utilisateurRepository;

    /** Cree ou met a jour la note du client sur ce plat, puis renvoie le nouvel agregat. */
    @Transactional
    public NoteEnregistreeDto noter(Long clientId, Long platId, int note) {
        Plat plat = platRepository.findById(platId)
                .orElseThrow(() -> ApiException.notFound("Plat introuvable"));

        NotePlat notePlat = notePlatRepository.findByPlatIdAndClientId(platId, clientId).orElseGet(() -> {
            Utilisateur client = utilisateurRepository.findById(clientId)
                    .orElseThrow(() -> ApiException.notFound("Client introuvable"));
            NotePlat nouvelle = new NotePlat();
            nouvelle.setPlat(plat);
            nouvelle.setClient(client);
            return nouvelle;
        });
        notePlat.setNote(note);
        notePlatRepository.save(notePlat);

        MoyenneNote agregat = notePlatRepository.moyennesParPlat(List.of(platId)).stream()
                .findFirst().orElse(null);
        return new NoteEnregistreeDto(note, agregat == null ? null : agregat.getMoyenne(),
                agregat == null ? 0 : agregat.getNombre());
    }

    /** Notes deja donnees par ce client, parmi les plats demandes. */
    @Transactional(readOnly = true)
    public Map<Long, Integer> mesNotes(Long clientId, List<Long> platIds) {
        if (platIds.isEmpty()) return Map.of();
        return notePlatRepository.findByPlatIdInAndClientId(platIds, clientId).stream()
                .collect(Collectors.toMap(n -> n.getPlat().getId(), NotePlat::getNote));
    }
}
