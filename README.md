# restaurants-saes

Plateforme de gestion des restaurants du SAES de Thiès (sujet 17, DIC1) :
API Spring Boot, interface Angular, base PostgreSQL.

## Structure

```
restaurants-saes/
├── saes-backend/    API REST — Spring Boot 4.1, Java 21, Maven
└── saes-frontend/   Interface — Angular 22, Chart.js 4
```

## Prérequis

| Outil      | Version | Vérification                    |
| ---------- | ------- | ------------------------------- |
| JDK        | 21      | `java -version`                 |
| Node       | 24      | `node -v` (voir `saes-frontend/.nvmrc`) |
| PostgreSQL | 18      | installé sur le PC, port 5432   |

Maven n'a pas besoin d'être installé : le dépôt fournit `mvnw`.

## Mise en place (une seule fois)

1. **Créer la base** `saes` dans pgAdmin (Databases → Create → Database).
2. **Donner le mot de passe de PostgreSQL au backend** par une variable
   d'environnement `DB_PASSWORD` (jamais dans le dépôt, qui est public).
   Sous Windows : « Modifier les variables d'environnement pour votre compte »
   → Nouvelle → nom `DB_PASSWORD`, valeur : le mot de passe choisi à
   l'installation de PostgreSQL. Fermer et rouvrir VS Code ensuite.
   (L'utilisateur est `postgres` par défaut ; sinon, définir aussi `DB_USER`.)
3. **Installer les dépendances du frontend** :

   ```bash
   cd saes-frontend
   npm install
   ```

`docker-compose.yml` est une autre façon d'obtenir PostgreSQL ; elle n'est pas
utilisée pour l'instant.

## Lancer en développement

Deux terminaux.

**Terminal 1 — backend (port 8080), avec le profil `dev`**

```powershell
cd saes-backend
.\mvnw spring-boot:run "-Dspring-boot.run.profiles=dev"
```

(Sous macOS ou Linux : `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`.)

Le profil `dev` fournit une clé de jeton de développement et, **si la base est
vide**, la remplit avec le jeu de démonstration (`config/DataSeeder.java`) :
le restaurant de l'EPT avec ses tables et ses horaires, 21 comptes (un par rôle,
plus du personnel et des clients), **6 plats** avec leur recette (thiéboudienne,
yassa poulet, mafé, thiakry, jus de bissap, jus de bouye), 1 menu, et dix
semaines d'activité — environ 720 commandes, leurs paiements, 51 sessions de
caisse, 2 700 mouvements de stock et 40 réservations. Le tirage part d'une graine fixe :
le jeu est le même sur toutes les installations.

Il ne crée **qu'un seul restaurant** : c'est à l'administrateur d'en ajouter
d'autres depuis son écran (« Choisir un restaurant », puis « Ajouter un
restaurant »).

Ce jeu n'existe qu'avec le profil `dev` ; la production ne reçoit rien.

Comme il n'est inséré que si la base est vide, une base déjà remplie garde son
contenu. Pour repartir du jeu complet (**cela efface les données de la base de
développement**) :

```bash
docker exec saes-postgres psql -U postgres -c "DROP DATABASE saes;" -c "CREATE DATABASE saes;"
```

**Terminal 2 — frontend (port 4200)**

```bash
cd saes-frontend
npm start
```

Ouvrir http://localhost:4200. Le proxy de développement (`proxy.conf.json`)
envoie les appels `/api` au backend.

**Comptes de test** : `admin@saes.sn`, `gerant@saes.sn`, `caissier@saes.sn`,
`cuisinier@saes.sn`, `serveur@saes.sn`, `client@saes.sn`. Leur mot de passe est
la constante `MOT_DE_PASSE` de `saes-backend/.../config/DataSeeder.java`.

## Base de données

Le schéma est créé par Flyway (`saes-backend/src/main/resources/db/migration`).
**On ne modifie jamais une migration déjà appliquée** : Flyway garde son
empreinte et le serveur refuserait de démarrer. Pour changer le schéma, on
ajoute un nouveau fichier `V<n>__description.sql`.

## Connexion et sécurité

Le navigateur reçoit un cookie de session de 30 minutes, `HttpOnly` et `SameSite=Strict`,
avec l’attribut `Secure` en production. Le serveur révoque la session lors de la
déconnexion. Les jetons des versions précédentes nécessitent une nouvelle connexion.
Les requêtes d’écriture provenant du navigateur portent l’en-tête `X-SAES-Session: browser`.
Conserver la liste CORS limitée aux origines de la plateforme.

La connexion par mot de passe est limitée sur des fenêtres de dix minutes à
8 essais par couple IP/compte, 30 par compte et 60 par IP. La connexion Google
partage la limite IP. Le backend de production doit rester derrière Caddy pour
obtenir l’adresse du client depuis le proxy de confiance.

En profil `prod`, le mot de passe et un code TOTP à six chiffres sont obligatoires
pour tout compte administrateur. Google reste disponible pour les autres comptes.

1. Relever l’identifiant numérique du compte administrateur dans la base, par exemple
   avec `select u.id, u.email from utilisateur u join utilisateur_role r on r.utilisateur_id = u.id where r.role = 'ADMINISTRATEUR';`.
2. Générer une clé différente pour chaque compte, par exemple avec
   `python3 -c 'import base64, secrets; print(base64.b32encode(secrets.token_bytes(20)).decode())'`.
   Stocker les paires `ID:CLÉ`, séparées par des virgules, dans la variable secrète
   `SAES_ADMIN_TOTP_SECRETS`. Garder les clés hors du dépôt.
3. Remettre à chaque administrateur uniquement sa propre clé par un canal sûr.
   Dans son application d’authentification, ajouter une clé manuelle de type TOTP
   (SHA-1, six chiffres, période de 30 secondes).
4. Redémarrer le backend avec la configuration et vérifier la connexion de chaque
   administrateur via `/equipe/connexion`. Un compte non provisionné est refusé.
   En cas de perte de l’appareil, remplacer la clé du compte, redémarrer le backend
   puis révoquer ses anciennes sessions en supprimant ses lignes dans
   `session_auth` par identifiant `utilisateur_id`.

Le profil `dev` ne requiert un code que pour les administrateurs dont la clé a
été configurée. Les autres comptes de démonstration conservent leur parcours.

## Commandes utiles

```bash
# backend (dans saes-backend)
.\mvnw test                 # 87 tests sur une PostgreSQL jetable (Docker doit tourner)
.\mvnw clean package        # jar dans target/

# frontend (dans saes-frontend)
npm test                    # tests unitaires (Vitest)
npm run build               # build de production dans dist/
npx prettier --write src    # formatage automatique
```

## Design

Toutes les couleurs, les échelles et les ombres sont des variables CSS groupées
en tête de `saes-frontend/src/styles.scss`, en deux thèmes complets (clair et
sombre). Aucun composant n'écrit une couleur en dur : changer l'identité
visuelle se fait à un seul endroit.

Le détail du chantier de refonte, la matrice de conformité au cahier des
charges et ce qui reste à faire sont dans [REFONTE_PLAN.md](REFONTE_PLAN.md).
Le scénario de soutenance est dans [DEMO_JURY.md](DEMO_JURY.md).

**Profil étudiant ou professeur** : l'inscription demande si la personne est
étudiante ou professeure (des abonnements existent pour chacune). C'est un
écart au cahier des charges (§4.1), documenté dans `REFONTE_PLAN.md`. Ce profil
n'est pas un rôle et ne change aucun droit ; il se modifie dans « Mon compte ».
Les abonnements eux-mêmes ne sont pas encore construits.

**Écrans qui tiennent dans la fenêtre** : la connexion, l'inscription, « Mon
compte », « Mes réservations », la caisse et les écrans d'action du personnel
s'affichent en entier sans défiler, jusqu'à une fenêtre de 600 px de haut. Pour
cela, leurs marges et leurs tailles suivent la hauteur de la fenêtre (unités
`vh` et `clamp()`), et certains textes secondaires s'effacent sur les fenêtres
basses. Ces écrans utilisent une simple ligne en pied de page au lieu du grand
pied de page. Les écrans de listes, de tableaux de bord et de graphiques défilent,
c'est normal.

**Netteté des photos** : une photo n'est jamais étirée en fond de page. Un écran
Retina affiche deux fois plus de pixels que de pixels CSS : une photo de 800 px
de large ne reste nette que dans un cadre d'environ 400 px, et une de 1280 px
dans un cadre d'environ 640 px. Pour une photo plein écran, il faut une source
d'au moins 2400 px de large.

**Photos de la vitrine** : la photo d'ouverture de l'accueil est
`saes-frontend/public/assets/site/salle-hero-*.webp` ; la page « Traiteur » utilise
celles listées dans `saes-frontend/src/app/core/photos-site.ts`. Pour mettre les
vôtres, remplacer les fichiers `.webp` de `saes-frontend/public/assets/site/`.

**Photos des plats** : les six plats de la carte en ont une. Pour en ajouter, déposer
`saes-frontend/public/assets/plats/<nom-du-plat>-360.webp` et `-720.webp`
(ratio 9:10), puis ajouter le nom dans
`saes-frontend/src/app/core/photos-plats.ts`. Un plat sans photo affiche
l'icône de sa catégorie.

## Déploiement (HTTPS)

Tout tient dans `docker-compose.prod.yml` : PostgreSQL 16 (volume persistant,
non exposée), le backend (profil `prod`, sans données de test) et le site
Angular servi par **Caddy**, qui obtient seul le certificat HTTPS (Let's
Encrypt), redirige HTTP vers HTTPS et transmet `/api` au backend. Seuls les
ports 80 et 443 sont ouverts.

1. Sur le serveur (Docker installé), faire pointer le nom de domaine vers son
   adresse IP et ouvrir les ports 80 et 443.
2. Copier `.env.example` en `.env` et le remplir (domaine, mot de passe de la
   base, `SAES_JWT_SECRET` d'au moins 32 caractères, premier administrateur).
   **`.env` ne doit jamais être commité** (il est dans `.gitignore`).
3. Lancer :

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env up -d --build
   ```

   Le premier administrateur est créé au démarrage s'il n'en existe aucun ;
   retirer ensuite `SAES_ADMIN_EMAIL` et `SAES_ADMIN_MOT_DE_PASSE` de `.env`.
4. Connexion Google : ajouter `https://<domaine>` aux « Origines JavaScript
   autorisées » du Client ID dans Google Cloud Console.

**Sauvegardes** : `scripts/sauvegarder-base.sh` écrit
`sauvegardes/saes-<date>.sql.gz` et garde les 14 plus récentes ; à planifier
chaque nuit (la commande de restauration est en tête du script).

Pour essayer en local : `SAES_DOMAINE=localhost` dans `.env`, puis
https://localhost (certificat local, à accepter dans le navigateur).

### Railway

Déployer `saes-backend` et `saes-frontend` comme deux services distincts, chacun
avec son sous-dossier comme racine de build. Seul le frontend reçoit un domaine
public. PostgreSQL et le backend communiquent par le réseau privé.

- **Backend** · `SPRING_PROFILES_ACTIVE=prod`, `PORT=8080`, URL JDBC privée dans
  `SAES_DB_URL`, identifiants PostgreSQL dans `DB_USER` et `DB_PASSWORD`. Régler
  `SAES_CORS_ORIGINS` sur l’origine HTTPS du frontend et fournir les secrets
  de signature et de double authentification décrits plus haut.
- **Frontend** · `SAES_DOMAINE=:8080`, `PORT=8080`,
  `SAES_BACKEND_UPSTREAM=backend.railway.internal:8080` et
  `SAES_PROXY_HEADERS=proxy_railway`. Railway termine le TLS et Caddy transmet
  l’identité réseau du client à l’API via l’en-tête renseigné par Railway.
