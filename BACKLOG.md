# IDÉES & BACKLOG — Kovly

Ce fichier centralise tout ce qui est identifié mais pas encore fait, pour ne rien perdre en cours de route. À enrichir au fil des conversations. Ce n'est pas un fichier lu automatiquement par Claude Code (contrairement au CLAUDE.md) — c'est une référence pour nous, à consulter quand on décide quoi construire ensuite.

## À faire — fonctionnalités produit

### Revoir l'affichage des filtres (Activités) + UX générale
- Noté par l'utilisateur en fin de session (2026-08-07) : l'affichage des filtres catégorie/créneau sur ActivitiesScreen (`ActivityFilters.tsx`) est "beaucoup trop grossier" — à retravailler visuellement
- Idem pour "certains aspects UX" évoqués sans plus de détail — à préciser au prochain point avant de construire quoi que ce soit
- Pas cadré plus précisément pour l'instant, à reprendre en priorité à la prochaine session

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

### Licence Open-Meteo
- Usage gratuit réservé au non-commercial — à régulariser (licence commerciale) avant publication

## À explorer — V2 et au-delà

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
