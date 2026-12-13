# CLAUDE.md

Ce fichier est lu automatiquement par Claude Code à chaque session dans ce repo. Il doit rester synchronisé avec les décisions prises dans le Projet claude.ai — reporter ici toute décision d'architecture actée là-bas.

## Stack
- React Native + Expo (managed workflow), TypeScript strict
- Firebase : Authentication, Firestore, Cloud Functions, Storage, App Check
- État global : React Query ou Zustand
- Publication : EAS (Expo Application Services)

## Direction design
Penser comme un designer d'app mobile grand public, pas comme un développeur qui code un formulaire brut. Éviter les rendus "par défaut" React Native (boutons carrés basiques, listes sans style) — toujours proposer un vrai habillage visuel.

- **Inspiration structurelle/fonctionnelle** : le code et la logique de vacances-des-copains (voir base de connaissances du Projet claude.ai) — c'est un socle qui fonctionne, à faire évoluer plutôt qu'à jeter
- **Identité visuelle à conserver** : le thème "vacances/jaune" de vacances-des-copains (couleurs chaleureuses, esprit estival/convivial) — c'est un fil identitaire à garder, pas à effacer
- **Mais modernisé et pensé grand public** : niveau de finition et de clarté façon Airbnb (hiérarchie visuelle, espace blanc, navigation intuitive) et Tricount (simplicité du flux partagé/collaboratif) — pas un rendu "app perso entre amis"
- Composants arrondis, transitions/animations douces, hiérarchie typographique claire
- Tenir compte des exigences d'accessibilité et de taille de zone tactile attendues sur des apps grand public destinées aux stores (pas seulement esthétique — aussi utilisabilité pour un public large)

## Règles d'architecture non négociables
- Une sous-collection Firestore par entité (`trips/{id}/activities/{id}/votes/{id}`, etc.) — **jamais** un document unique regroupant tout un groupe/séjour
- Compteurs agrégés pré-calculés (ex: `voteCount`, `yesCount`) mis à jour via transaction ou Cloud Function — ne jamais recalculer à partir de toutes les sous-collections à chaque affichage
- Écouteurs `onSnapshot` réservés aux données réellement collaboratives en temps réel ; fermer les listeners à la sortie d'écran
- Comptes utilisateurs individuels réels dès le départ (Firebase Auth), pas de partage de compte
- **Multilingue dès la V1** : `i18next` / `react-i18next` configuré dès les premiers écrans, tous les textes UI dans des fichiers de traduction (jamais de texte en dur dans les composants), français + anglais au minimum

## Sécurité — à respecter à chaque fonctionnalité, pas en fin de sprint
- Toute règle Firestore doit vérifier `request.auth.uid` avant lecture/écriture
- Écrire les tests de règles avec l'émulateur Firebase en même temps que la fonctionnalité
- App Check activé sur l'app dès la configuration initiale
- Aucune clé API sensible (hors clé Firebase publique par design) dans le code client — passer par Cloud Function
- Tokens sensibles : `expo-secure-store` uniquement, jamais AsyncStorage brut
- Validation des données côté règles serveur en plus de la validation côté UI

## Conformité stores — checklist avant toute mise en production
- [ ] Sign in with Apple présent si connexion Google/tierce proposée (Guideline 4.8)
- [ ] Suppression de compte accessible dans l'app (iOS + Android) et via le web (Android)
- [ ] Politique de confidentialité hébergée à une URL publique
- [ ] Formulaire Privacy Nutrition Label (Apple) et Data Safety (Google) à jour avec ce que l'app collecte réellement
- [ ] Firebase Crashlytics intégré avant la bêta
- [ ] Classification d'âge IARC complétée (Google Play)

## Structure de dossiers cible
```
src/
  features/       # trips, activities, planning, meals, shopping, expenses
  services/       # firebase, notifications, analytics
  repositories/   # tripRepository.ts, activityRepository.ts, ...
  components/
  hooks/
  types/
  validation/
```
Jamais d'accès Firestore direct dispersé dans les composants UI — toujours passer par la couche `repositories/`.

## À chaque nouvelle version livrée aux testeurs
- Monter `version` dans `app.json`, puis ajouter une entrée en tête de `src/features/whatsNew/releases.ts` avec ses textes fr/en (`whatsNew.releases.<version>`), rédigés à partir des commits et validés par Anaïs avant la fabrication : la fenêtre « Quoi de neuf ? » les montre une fois à ceux qui avaient la version précédente
- Si une page change de fonctionnement, mettre à jour son astuce (`help.<page>.steps`) et, si besoin, le tutoriel (`onboarding.pages`)

## Points en attente (à ne pas oublier)
- **Google et Apple Sign-In** : fonctionnels seulement en "development build", pas dans Expo Go (limitation native). Email/Password sert de méthode de test en attendant. À finaliser (Web/iOS/Android Client IDs Google Cloud Console + config Apple Developer) au moment du passage à un development build.
- **Lien de partage/invitation** : format placeholder actuel (`https://kovly-2026a.web.app/join/{tripId}`), pas encore un vrai Universal Link (iOS) / App Link (Android) fonctionnel. Reste à faire avant publication : configuration `apple-app-site-association` et `assetlinks.json`, page web de fallback hébergée (Firebase Hosting) pour les cas où l'app n'est pas installée. Pas testable proprement dans Expo Go de toute façon — à traiter au moment du development build.

## Nom du projet
Nom de code provisoire en attendant le choix définitif du nom de marque (voir base de connaissances du Projet claude.ai pour l'historique des noms testés/écartés). Ne pas figer le bundle identifier (`com.xxx.xxx`) avant d'être proche de la publication.
