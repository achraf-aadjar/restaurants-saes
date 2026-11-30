import { describe, expect, it } from 'vitest';

import { SECTIONS } from './navigation';
import { adresseSupervisee } from './supervision';

describe('adresseSupervisee', () => {
  it("appelle les routes du gérant quand aucun restaurant n'est supervisé", () => {
    expect(adresseSupervisee('statistiques-ventes', null)).toBe('/api/gerant/statistiques-ventes');
    expect(adresseSupervisee('rapports-financiers', undefined)).toBe(
      '/api/gerant/rapports-financiers',
    );
  });

  it("appelle les routes de supervision de l'administrateur quand un restaurant est choisi", () => {
    expect(adresseSupervisee('statistiques-ventes', 3)).toBe(
      '/api/admin/restaurants/3/statistiques-ventes',
    );
    expect(adresseSupervisee('recommandations', 12)).toBe(
      '/api/admin/restaurants/12/recommandations',
    );
  });
});

/**
 * Cahier des charges revise : l'administrateur doit voir TOUT ce que voit le
 * gerant. Ce test part de la barre laterale du gerant — la liste de reference
 * de ses fonctions — et verifie qu'aucune ne manque aux onglets de la
 * supervision. Ajouter une fonction au gerant sans l'ouvrir a
 * l'administrateur fait donc echouer ce test.
 */
describe("l'administrateur voit tout ce que voit le gérant", () => {
  /** Onglets de la fiche de supervision (supervision-restaurant.ts). */
  const ONGLETS_SUPERVISION = [
    'plats',
    'menus',
    'stocks',
    'reservations',
    'commandes',
    'rapports',
    'statistiques',
    'recommandations',
  ];

  /** « /gerant/rapports-financiers » → l'onglet « rapports ». */
  const ONGLET_DE_LA_FONCTION: Record<string, string> = {
    '/gerant/plats': 'plats',
    '/gerant/menus': 'menus',
    '/gerant/stocks': 'stocks',
    '/gerant/reservations': 'reservations',
    '/gerant/commandes': 'commandes',
    '/gerant/rapports-financiers': 'rapports',
    '/gerant/statistiques-ventes': 'statistiques',
    '/gerant/recommandations': 'recommandations',
  };

  it('ouvre un onglet de supervision pour chaque fonction du gérant', () => {
    const fonctions = SECTIONS.find((s) => s.role === 'GERANT')?.fonctions ?? [];

    expect(fonctions.length).toBeGreaterThan(0);
    for (const fonction of fonctions) {
      const onglet = ONGLET_DE_LA_FONCTION[fonction.lien];
      expect(onglet, `aucun onglet de supervision pour « ${fonction.libelle} »`).toBeDefined();
      expect(ONGLETS_SUPERVISION).toContain(onglet);
    }
  });

  it('adresse chaque section du gérant au restaurant supervisé', () => {
    for (const section of ['plats', 'menus', 'reservations', 'commandes']) {
      expect(adresseSupervisee(section, null)).toBe(`/api/gerant/${section}`);
      expect(adresseSupervisee(section, 7)).toBe(`/api/admin/restaurants/7/${section}`);
    }
  });
});
