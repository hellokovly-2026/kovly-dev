# CLAUDE.md

Ce fichier est lu automatiquement par Claude Code à chaque session dans ce repo. Il doit rester synchronisé avec les décisions prises dans le Projet claude.ai — reporter ici toute décision d'architecture actée là-bas.

## Stack
- React Native + Expo (managed workflow), TypeScript strict
- Firebase : Authentication, Firestore, Cloud Functions, Storage, App Check
- État global : React Query ou Zustand
- Publication : EAS (Expo Application Services)

## Règles d'architecture non négociables
- Une sous-collection Firestore par entité (`trips/{id}/activities/{id}/votes/{id}`, etc.) — **jamais** un document unique regroupant tout un groupe/séjour
- Compteurs agrégés pré-calculés (ex: `voteCount`, `yesCount`) mis à jour via transaction ou Cloud Function — ne jamais recalculer à partir de toutes les sous-collections à chaque affichage
- Écouteurs `onSnapshot` réservés aux données réellement collaboratives en temps réel ; fermer les listeners à la sortie d'écran
- Comptes utilisateurs individuels réels dès le départ (Firebase Auth), pas de partage de compte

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

## Nom du projet
Nom de code provisoire en attendant le choix définitif du nom de marque (voir base de connaissances du Projet claude.ai pour l'historique des noms testés/écartés). Ne pas figer le bundle identifier (`com.xxx.xxx`) avant d'être proche de la publication.
