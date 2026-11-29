package com.saes.backend.web.dto;

/** Note d'un client sur un plat, et le nouvel agregat du plat apres enregistrement. */
public record NoteEnregistreeDto(int note, Double moyenneNote, long nombreNotes) {
}
