# IDÉES & BACKLOG — Kovly

Ce fichier centralise tout ce qui est identifié mais pas encore fait, pour ne rien perdre en cours de route. À enrichir au fil des conversations. Ce n'est pas un fichier lu automatiquement par Claude Code (contrairement au CLAUDE.md) — c'est une référence pour nous, à consulter quand on décide quoi construire ensuite.

## Reprise sur un autre PC (checklist)

Tout le code est sur GitHub (`hellokovly-2026/kovly-dev`, branche `main`). Ce qui n'est PAS dans git et qu'il faut refaire/copier :
1. `git clone` du dépôt, puis `npm install` à la racine (et dans `functions/` si on touche aux Cloud Functions)
2. Recréer le fichier `.env` à la racine (gitignoré) : copier `.env.example` et remplir les valeurs depuis Firebase Console > Paramètres du projet > Vos applications > SDK config (projet `kovly-2026a`), ou copier le `.env` de l'ancien PC
3. Installer JDK 21 (Eclipse Adoptium) — requis par l'émulateur Firestore pour `npm run test:rules` ; sous Git Bash, préfixer `PATH="/c/Program Files/Eclipse Adoptium/jdk-21.0.11.10-hotspot/bin:$PATH"`
4. `npx firebase login` (le CLI n'est pas connecté sur un nouveau PC) — nécessaire uniquement pour déployer règles/functions
5. Lancer l'app : `npx expo start --tunnel` (mode tunnel utile si le Wi-Fi isole les appareils) puis scanner avec Expo Go
6. Optionnel : copier `references/vacances-copains/` (gitignoré, données perso) si on veut consulter l'app de référence
7. Claude Code : la mémoire de session (`~/.claude/projects/...`) et `.claude/settings.local.json` sont locaux à l'ancien PC — le contexte du projet est dans `CLAUDE.md` + ce fichier

## Retours des premiers utilisateurs (2027-01-01, classement validé avec Anaïs)

### Bugs
- **Décimales** : *corrigé le 2027-01-01, à vérifier sur téléphone* — dans les ingrédients d'un repas, la virgule s'efface dès qu'on la tape (`IngredientRow` reconvertit le texte en nombre à chaque frappe ; « 0,5 » est impossible à saisir). Android signalé, iPhone concerné aussi d'après le code. Garder le texte saisi tant que le champ est actif. Le kilo existe déjà dans les unités
- **Cuillères, pincées (sel, curry…)** : *corrigé le 2027-01-01 (unités c. à soupe, c. à café, pincée ; total dans les Courses), à vérifier sur téléphone ; les repas déjà enregistrés gardent « 1 pièce »* — converties en « 1 pièce » (`recipeImport.ts`, `recipeAi.ts`), puis multipliées selon les couverts et additionnées entre repas → « 3 pièces de sel » dans les Courses
- **Clavier par-dessus le champ (Android, fiche activité)** : *corrigé le 2027-01-01 (`FormScrollView`), à vérifier sur le téléphone concerné ; ajout d'article corrigé aussi (`useKeyboardSpace`)* — sur certains téléphones, Description et Commentaire passent derrière le clavier, on écrit à l'aveugle (vidéo d'Anaïs du 2027-01-01). Le formulaire ne remonte que d'un petit cran : `react-native-keyboard-aware-scroll-view` suppose qu'Android a déjà remonté le champ et n'ajoute que la marge. À corriger dans un composant commun (activité, repas), et à vérifier sur les écrans en `KeyboardAvoidingView` sans comportement Android (créer, rejoindre, modifier un Moment, profil), Dépenses et l'ajout d'article. Tester sur le téléphone concerné
- **Import de recette : « lait de coco » devenait « lait »** : *corrigé le 2027-01-01, à vérifier sur téléphone* — l'import rattachait d'office un ingrédient à un nom proche déjà présent dans le Moment. Seuls singulier et pluriel sont repris d'office ; les repas déjà importés restent à corriger à la main

### P1
- Courses : filtre « Restant seulement » — *codé le 2027-01-01, à vérifier sur téléphone*
- Courses : barre de recherche — *codé le 2027-01-01, à vérifier sur téléphone*
- Courses : achat partiel (2 plaquettes de beurre sur 3). Un article coché revient quand un nouveau repas en redemande (seulement s'il a été coché avec cette version) — *codé le 2027-01-01, à vérifier sur téléphone*
- Repas : afficher qui a proposé (sur chaque carte) — *codé le 2027-01-01, à vérifier sur téléphone*
- Repas : garder la photo de la recette — *codé le 2027-01-01, à vérifier sur téléphone*. Règles de stockage (`recipePhotos`) mises en ligne le 2027-01-01. La photo est supprimée avec le repas, seulement si c'est la même personne qui l'avait envoyée (règle `delete` mise en ligne le 2027-01-01)
- ~~Repas : cartes plus faciles à replier~~ — abandonné par Anaïs le 2027-01-01
- Activités : Description et Commentaire s'agrandissent avec le texte saisi — *fait le 2027-01-01, à vérifier sur téléphone* (demande d'Anaïs, 2027-01-01 ; aujourd'hui bloqués à 3 et 2 lignes par `numberOfLines`)

### P2
- Relancer ceux qui n'ont pas voté (passé de P1 à P2 par Anaïs)
- Commentaires avec nom sur les plats — *codé le 2027-01-01 pour la 1.5.0, à vérifier sur téléphone (surtout le clavier dans la fenêtre)*. Règle mise en ligne le 2027-01-01 (`mealComments`), tests de règles pas lancés (Java). Pas de notification pour l'instant (à voir avec la relance des votes)
- Infos logement + photo — *codé le 2027-01-01 pour la 1.5.0, à vérifier sur téléphone* : lien « Logement » sous le nom du Moment, page avec annonce, adresse, arrivée / départ, wifi, consignes. Règles mises en ligne le 2027-01-01 (`info/lodging`, réservé aux participants ; `lodgingPhotos`), tests de règles pas lancés (Java). Un seul logement par Moment. Reste « qui apporte quoi »
- Temps de trajet de l'activité (demande d'abord une adresse par activité)
- Suggestions d'activités et de repas
- Intégration Tricount au-delà du lien (possibilités à vérifier)
- Quantité d'alcool (besoin à préciser)

## À faire — immédiat (état à la fin de la dernière session, 2026-12-13)
- **Repas : vérifier sur téléphone** la validation de quantité d'ingrédient (bloque l'enregistrement si nom sans quantité), les sections repliables, et le badge Courses qui ouvre l'onglet Courses
- **Vérifier sur téléphone** les changements de la session du 2026-12-13 (testés seulement dans le navigateur) : barre d'onglets flottante (ombre, marge au-dessus de la barre système iPhone), sélecteur de jour sur une ligne (`DayPicker`) dans les fenêtres Planifier, filtres d'Activités
- **Tests de règles** : le test du rayon `maison` n'a pas été lancé (JDK 21 pas installé sur le PC du travail)
- Recherche de destination (Cloud Function `searchDestinations`) : affichait "La recherche a échoué" depuis le PC du travail — à diagnostiquer
- Optionnel : effet verre translucide (iOS 26) sur la barre d'onglets → nécessite `expo-blur`

### ✅ Fait le 2026-12-13
- Règles Firestore republiées (`cooks`, `participants`, rayon `maison`)
- Rayons : la légende permanente a été essayée puis retirée (trop encombrante, pas comprise comme une légende). Décision finale : toucher une icône de rayon l'élargit et affiche son libellé ; "Quel rayon ?" tant que rien n'est choisi. Nouveau rayon **Maison** 🧽 (papier toilette, ménage, éponges…) avant Autres
- Filtres d'Activités : une ligne de puces déroulantes "Catégorie ▾ / Moment ▾" + feuille de choix en bas d'écran (`FilterSheet`), "Effacer" quand un filtre est actif. Moment "Journée" renommé "Journée entière"
- Choix du jour sur une ligne qui défile (`DayPicker`) au lieu d'une grille, dans MealForm, ActivityForm, PlanActivityModal, PlanMealModal
- Barre d'onglets flottante avec pastille animée sur l'onglet actif (`FloatingTabBar`)
- Ton des textes : moins "entre copains" (tutoiement conservé) — plus de "copains", "Salut", "On part où ?", ni de points d'exclamation
- Version web (`expo start --web`) : champs date/heure utilisables via le sélecteur natif du navigateur (`WebPickerInput`)
- Correctif : une activité sans description faisait planter la carte sur téléphone (texte vide hors `<Text>`)
- Planning : les repas apparaissent à côté des activités (blocs ambre, bascules Activités / Repas)
- Formulaire d'activité : le moment privilégié et le créneau se répondent (choisir un jour reprend le moment, choisir un créneau met à jour le moment)
- Onglets dans l'ordre Activités, Repas, Planning, Dépenses
- **Rejoindre un voyage** : coller le lien d'invitation → aperçu du voyage (nom, dates, participants) → profil pour ce voyage (formulaire partagé `MemberProfileFields`). Couleur libre proposée par défaut ; si on est déjà membre, ouverture directe du voyage
- Courses : l'ajout manuel d'un article permet de choisir le rayon ; si ce rayon est déjà confié à une personne, l'app propose (coché par défaut) de lui confier aussi l'article
- **Dépenses** : pas de gestion des dépenses dans Kovly, l'onglet garde le lien du Tricount du voyage (ajouter, ouvrir, copier, modifier, retirer — par n'importe quel participant)
- Courses : tous les rayons repliés à l'arrivée
- **Jours de présence** : étape « Tu es là… » à la création et pour rejoindre (tout le séjour par défaut, ou certains jours au grain Midi / Soir). Les participants inscrits avant sont considérés présents tout le séjour
- **Écran « Mon profil »** pour le voyage (avatar en haut à droite des onglets) : surnom, couleur, photo, jours de présence. Accueillera les allergies
- Formulaire de repas : nombre de présents au créneau choisi, couverts préremplis, bouton « Ajuster les couverts » si on s'en écarte
- **Conflits activité / repas** : une activité qui chevauche un repas planifié (Midi 12:00–14:00, Soir 19:30–21:30) est signalée dans Activités et dans le Planning (badge en vue Jour, bordure rouge en vue Semaine)
- Planning : nombre de présents sur chaque carte repas. Planifier une proposition de repas affiche les présents et propose (coché) de caler les couverts dessus
- Photo de profil : un fichier par photo, pour que changer de photo dans un voyage ne touche plus les autres voyages (les anciennes photos restent dans Storage, nettoyage à prévoir un jour)

### Onboarding / découverte (avant connexion)
- 3-4 slides de présentation au premier lancement de l'app (après téléchargement, AVANT la connexion), pour expliquer l'objectif et les fonctionnalités clés de Kovly
- Bouton "Passer" pour les sauter
- Vus une seule fois (ne pas les remontrer aux lancements suivants)
- Référence UX : Airbnb, Duolingo (montrer la valeur avant de demander de créer un compte)

### Commentaires multiples (fil de discussion) sur activités et repas
- Les activités et les repas ont chacun un seul commentaire partagé, éditable par tout membre — suffisant pour l'instant
- vacances-des-copains a un vrai fil de commentaires multi-auteurs sur les repas (avatar + nom + texte, chacun peut éditer/supprimer le sien) — pas repris, à évaluer si le besoin se confirme
- Décidé sciemment pour ne pas alourdir la V1 des repas (voir session de construction Repas/Courses)

### Import de recette (API Spoonacular)
- Fonctionnalité existante sur vacances-des-copains (MealForm) : coller un lien de recette, rapatrier automatiquement les ingrédients
- Nécessite une clé API Spoonacular + une nouvelle Cloud Function proxy (même principe que searchDestinations pour Open-Meteo)
- Reporté volontairement à une itération suivante ; la V1 des repas ne propose que la saisie manuelle des ingrédients

### Allergies / intolérances alimentaires
- Idée : à l'inscription/au profil sur un voyage, permettre d'indiquer ses allergies/intolérances (texte libre)
- Lors de la proposition d'un repas, afficher un rappel (juste une indication, pas un blocage) des membres ayant des allergies, pour que le groupe pense à prévoir une alternative si besoin — pas de correspondance automatique ingrédient ↔ allergène, jugement humain
- Besoin d'un écran "profil" pour modifier ça après coup
- **Point à trancher** : le profil (surnom/couleur/photo) est actuellement par voyage, pas global au compte (voir décision plus bas) — l'idée d'un accès "depuis la liste des voyages, sur son nom en haut" suggère un profil global, ce qui serait une exception à cette règle. À clarifier avant de construire : allergies stockées par voyage (cohérent avec l'existant, sur le doc membre) ou globales au compte (nouvelle collection `users/{uid}`, plus gros changement d'architecture) ?

### Jours de présence par voyageur
- Permettre à chaque membre d'indiquer ses jours de présence effective sur le voyage (tout le monde n'arrive/ne repart pas forcément en même temps)
- Une fois ça su, adapter automatiquement les "couverts prévus" par défaut d'un repas selon qui est réellement présent ce jour-là (aujourd'hui, le défaut est simplement le nombre total d'inscrits au voyage, sans tenir compte des dates)
- Impact modèle de données : champs (ex: `presentFrom`/`presentTo`, ou une liste de jours) sur le doc membre ; MealForm devrait alors calculer le défaut à partir du `slot.day` déjà choisi plutôt que de `members.length` brut

### Écran détail d'un voyage
- ✅ Fait : barre d'onglets fixe (Activités, Planning, Repas, Dépenses) une fois dans un voyage, remplace l'ancien écran hub à boutons

### Afficher les repas planifiés dans Planning + toggle activités/repas
- L'onglet Planning (vue Jour/Semaine) n'affiche aujourd'hui que les activités
- À faire : alimenter aussi les repas planifiés (mêmes vues, DayStrip/WeekCalendar déjà construits) et ajouter un toggle pour activer/désactiver l'affichage de chaque type
- C'est la prochaine étape logique après la construction de Repas/Courses (voir décision "Planning et Repas fusionnent" plus bas)

### Optimiser l'écran création/modification de repas (MealForm)
- Noté par l'utilisateur après la construction de Repas/Courses : le formulaire est dense (couverts, base recette, qui cuisine, créneau, puis la liste d'ingrédients) et gagnerait à être réorganisé
- Pistes évoquées : rendre la zone ingrédients rétractable/collapsible pour naviguer plus vite dans le formulaire, revoir l'emplacement de certains champs pour un flux de saisie plus naturel
- Pas cadré plus précisément pour l'instant — à préciser avant de construire

### Détection de conflit d'horaire pour les repas planifiés
- Le conflit d'horaire (même jour, plages qui se recoupent) n'a été construit que pour les activités (ActivitiesScreen, `findConflictingSlotIds` dans `src/features/trips/utils.ts`) — pas pour les repas, ni entre un repas et une activité qui se chevauchent
- `findConflictingSlotIds` est générique (accepte tout item avec `{id, slot}`) et pourrait être réutilisée pour les repas ; le croisement repas/activités demanderait de fusionner les deux listes avant le calcul
- Pertinent surtout une fois Planning affiche les repas planifiés (voir ci-dessus)

## À faire — technique / conformité (déjà tracé aussi dans CLAUDE.md)

### Google & Apple Sign-In
- Fonctionnent seulement en development build (pas Expo Go)
- À finaliser : Client IDs Google Cloud Console + config Apple Developer
- Lié au passage en development build

### Lien de partage / invitation réel
- Actuellement placeholder (`https://kovly-2026a.web.app/join/{tripId}`)
- À faire : Universal Links (iOS) + App Links (Android) + page web de fallback (Firebase Hosting)
- Fichiers `apple-app-site-association` et `assetlinks.json`

### Development build + test sans PC
- Passer d'Expo Go à un development build pour tester l'app sans serveur Metro actif
- Puis build "preview" via EAS pour tester n'importe où (TestFlight iOS / lien direct Android)
- Nécessite le compte Apple Developer (99$/an) pour iOS

### Suppression de compte
- Obligatoire avant publication (Apple 5.1.1(v) + Google)
- In-app (iOS + Android) ET via le web (Android)
- Cloud Function de suppression en cascade des données liées

### Séparer la base de développement et la base de l'app publiée
- Aujourd'hui un seul projet Firebase (`kovly-2026a`) sert à tout : aperçu web, Expo Go, versions de test Android/TestFlight (variables EAS de l'environnement `preview`). Les testeurs partagent donc la base de développement
- Avant publication : créer un 2e projet Firebase pour l'app publiée (Auth, Firestore, Storage, Functions, App Check), y déployer règles et functions, et le brancher via l'environnement EAS `production` (nouveau profil de fabrication) ; garder `kovly-2026a` pour le développement et les tests
- Prévoir : comment migrer (ou non) les données des testeurs, et adapter le lien d'invitation (`https://<projet>.web.app/join/...`)

### Version iPhone : SDK iOS 27 obligatoire à partir d'avril 2027
- Avertissement Apple 90725 sur la build 3 (TestFlight, 2026-12-13) : construite avec le SDK iOS 26 ; à partir d'avril 2027, App Store Connect refusera les envois qui ne sont pas construits avec Xcode 27 / SDK iOS 27
- À faire avant : monter le SDK Expo (le projet est en SDK 54) et/ou choisir une image de fabrication EAS récente (`"ios": { "image": "latest" }` dans le profil testflight d'eas.json), puis refaire une version de test

### Licence Open-Meteo
- Usage gratuit réservé au non-commercial — à régulariser (licence commerciale) avant publication

## À explorer — V2 et au-delà

### Logement et « qui apporte quoi » (demande du 2026-12-13)
- **Lien vers l'annonce** du logement (Airbnb, Abritel, Gîtes de France…) : un ou plusieurs liens sur la fiche du voyage, avec un aperçu (titre, photo) si possible
- **Consignes d'arrivée** : un texte libre partagé (adresse, code de la boîte à clés, wifi, heure d'arrivée, parking, règles de la maison), modifiable par tous les membres, visible en un geste depuis l'en-tête du voyage
- **Ce qu'il faut apporter** : une liste d'objets (draps, serviettes, jeux, enceinte, barbecue…) proposés par n'importe quel membre
- **Qui apporte quoi** : chaque membre peut dire « je m'en occupe » sur un objet, comme l'assignation des articles de courses
- À cadrer : réutiliser la mécanique de la liste de courses (articles manuels + assignation) dans une liste « À apporter » séparée, plutôt que de mélanger avec les courses alimentaires ; les consignes d'arrivée peuvent contenir des infos sensibles (codes) → lisibles par les membres du voyage uniquement, comme le reste
- Impact modèle de données : champs `listingUrls` et `arrivalInfo` sur le document trip (ou un document `trips/{id}/info/lodging`), sous-collection `trips/{id}/bringItems/{id}` avec `assignedTo`

### Type de séjour (déclenche des vues/fonctionnalités adaptées)
- Une fois le séjour créé, permettre de sélectionner un "type de séjour"
- Selon le type coché, déclencher des vues ou fonctionnalités différentes/adaptées (ex: un séjour "van/road trip" n'a pas les mêmes besoins qu'un "week-end ville" ou un "séjour à la mer")
- À cadrer : liste des types, et quelles fonctionnalités chaque type active/désactive
- Impact modèle de données : un champ `tripType` sur le document trip, et une logique conditionnelle d'affichage selon sa valeur

### Vote par procuration (membres sans l'application)
- Permettre à des personnes n'ayant pas l'app de participer aux votes (ex: enfants, personnes non équipées)
- Un membre équipé (ex: un parent) vote "pour" ces personnes / en leur nom
- À cadrer : comment représenter ces "membres délégués" dans le modèle (des membres sans uid réel, rattachés à un membre parent ?), et comment l'UI de vote gère le fait de voter pour plusieurs personnes à la fois
- Option activable au niveau du séjour

### API de lieux / activités par ville
- Pour suggérer des activités liées à une destination (le modèle destinations/ en sous-collection est déjà prêt pour ça, avec order pour les séjours multi-étapes)
- Options à comparer le moment venu : Google Places (payant au-delà d'un seuil), Foursquare (tier gratuit généreux), OpenStreetMap/Nominatim (gratuit mais moins riche)
- Ajouter un `placeId` optionnel sur chaque destination le moment venu

### Météo par destination
- Afficher la météo de chaque destination du séjour (Open-Meteo, déjà utilisé pour le geocoding)

### Dates par étape de séjour
- Permettre de dater chaque destination indépendamment (champs startDate/endDate sur destinations/) pour les séjours multi-villes

## Décisions produit déjà actées (rappel, pour ne pas les remettre en question par erreur)
- Pas de mot de passe sur les voyages : accès par lien uniquement (modèle Tricount)
- Pas de rôle organisateur/admin : tous les membres ont les mêmes droits (modèle Tricount)
- Profil (surnom/couleur/photo) par voyage, pas global au compte
- Planning et Repas fusionnent (contrairement à vacances-des-copains où ils sont séparés) : l'onglet Repas sert à proposer/voter/planifier (+ Courses), c'est l'onglet Planning qui doit afficher le calendrier réel jour/semaine des repas planifiés mélangés aux activités via un toggle
- Fonctionnalité Courses : reprise telle quelle de vacances-des-copains — ✅ implémenté (agrégation automatique des ingrédients, articles manuels, catégories de rayon, assignation)
- Repas : contrairement à vacances-des-copains, un repas se propose d'abord (pool "Propositions") et se vote (Oui/Non) avant d'être planifié — pas de création directe sur un jour/créneau
