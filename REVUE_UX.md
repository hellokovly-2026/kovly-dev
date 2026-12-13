# Revue UX — Kovly (2026-12-13)

Grille utilisée : règles du skill **ui-ux-pro-max** (nextlevelbuilder, licence MIT), lues en ligne sans installation :
priorités par catégorie, règles « app pro » pour mobile, règles React Native, 141 règles UX.
Méthode : lecture du code (`src/`) + parcours des écrans en taille téléphone (375 × 812) dans l'aperçu web, voyage « Blabka ».

Gravité : **P1** = gêne réelle à l'usage ou règle critique (accessibilité, toucher) · **P2** = finition / cohérence · **P3** = plus tard.

---

## Ce qui est déjà bien

- Barre d'onglets flottante, 4 onglets avec icône + libellé, onglet actif bien marqué (règles navigation respectées).
- Planning : vue Jour très lisible (horaires en tête, couleurs par catégorie, conflits signalés, présents par repas).
- Choix des jours sur une ligne qui défile, filtres en puces déroulantes, feuilles en bas d'écran : conformes aux usages mobiles actuels.
- Libellés visibles sur tous les champs, erreurs affichées dans le formulaire, couleur jamais seule (texte + icône sur les conflits).
- Identité chaleureuse (crème, marine, corail) cohérente d'un écran à l'autre.

---

## P1 — Fluidité

| # | Constat | Règle | Proposition |
|---|---------|-------|-------------|
| 1 | **Pas de retour visuel au toucher** sur environ 25 composants : puces (catégorie, moment, type de plat), boutons de vote, cartes du Planning, jours, avatar du profil, lignes des feuilles de choix… L'app paraît « ne pas répondre » pendant une fraction de seconde. | press-feedback, tap-feedback-speed (< 100 ms) | Un composant `Tappable` partagé : opacité 0,7 + légère réduction (0,97) au toucher, sans décaler la mise en page. Remplacer les `Pressable` nus. |
| 2 | **Aucune confirmation de réussite** : enregistrer le profil, le lien Tricount, un article, un vote… l'écran se ferme ou change sans rien dire. | success-feedback, submit-feedback | Un petit toast partagé en bas (« Profil enregistré », « Article ajouté ») de 2–3 s, au-dessus de la barre d'onglets, sans voler le focus. |
| 3 | **Suppression à un toucher sur chaque carte** (poubelle rouge sur activités et repas, archive sur l'accueil). La confirmation passe par `Alert.alert`, qui ne s'affiche pas du tout sur le web (6 usages). | confirmation-dialogs, undo-support, destructive-nav-separation | Sortir supprimer/archiver des cartes vers un menu « … » ou la fiche détail ; remplacer les `Alert` par une feuille de confirmation maison (fonctionne partout) ou par « Supprimé · Annuler » dans le toast. |
| 4 | **Onglets sans contexte** : l'en-tête dit « Activités », « Repas »… mais jamais *quel* voyage. | content-priority, navigation-consistency | En-tête : nom du voyage + dates en petit dessous, titre de l'onglet plus discret (ou seulement dans la barre). |
| 5 | **Gros bouton « Proposer… » pleine largeur en haut** d'Activités et Repas : il pousse le contenu vers le bas à chaque visite, alors qu'on consulte plus souvent qu'on ne propose. | primary-action, content-priority | Bouton flottant « + » au-dessus de la barre d'onglets (ou « + » dans l'en-tête). Le contenu remonte d'environ 70 px. |
| 6 | **Formulaire de repas très long** (≈ 1,5 écran) : titre, type, couverts, portions, lien de recette, cuisiniers, créneau, ingrédients d'un seul bloc. Même constat, moindre, pour l'activité. | progressive-disclosure | Afficher d'abord titre, type, créneau, ingrédients ; replier « Recette et portions » et « Cuisiniers » dans une section « Plus d'options ». (Déjà noté au BACKLOG.) |
| 7 | **Accueil** : chaque carte voyage a un bouton « Ouvrir » alors que la carte entière est déjà cliquable, plus deux icônes. La salutation affiche « Bonjour jaussaud.anais » (partie de l'adresse mail). | primary-action, visual-hierarchy | Carte entièrement cliquable, sans « Ouvrir » ; statut parlant (« Dans 7 mois », « En cours », « Terminé »), destination, avatars ; partager/archiver dans « … ». Salutation : surnom du dernier voyage, ou rien plutôt qu'un bout d'e-mail. |
| 8 | **Chargements en roue qui tourne** plein écran (démarrage, onglets) : l'écran saute quand les données arrivent. | progressive-loading, content-jumping | Squelettes gris à la forme des cartes pendant le chargement. |

## P1 — Accessibilité (règles critiques)

| # | Constat | Règle | Proposition |
|---|---------|-------|-------------|
| 9 | **Contrastes insuffisants** (mesurés) : texte blanc sur bouton corail **3,7:1** ; liens corail sur fond crème **3,4:1** ; texte blanc sur blocs repas (vue Semaine) **2,3:1** ; initiales blanches sur avatars jaunes **2,4:1**. Minimum attendu : 4,5:1. | color-contrast | Garder le corail `#E4572E` pour les surfaces et icônes, mais utiliser un corail plus profond **`#C2461F`** pour les boutons et liens (5,0:1 sur blanc, 4,6:1 sur crème). Repas : texte marine sur ambre, ou ambre plus foncé `#A86A12` (4,4:1). Avatars clairs : initiales marine. |
| 10 | **Zones tactiles trop petites** : boutons de vote et poubelles 32 px, puces de filtres et de choix 36 px, « Ajuster les couverts » 32 px, cases 22–26 px. Minimum : 44 pt (iOS) / 48 dp (Android). | touch-target-size | `minHeight: 44` sur les puces, ou `hitSlop` pour garder le visuel compact. |
| 11 | **Textes de 9 à 11 px** : calendrier Semaine (heures, blocs), badges « Nouveau », compteurs de rayons, unités, libellés de la barre d'onglets (11). | readable-font-size, dynamic-type | Plancher à 12 px (11 seulement pour les libellés de barre d'onglets) ; vérifier l'affichage avec la taille de texte système agrandie. |
| 12 | Icônes décoratives à côté d'un texte non masquées aux lecteurs d'écran ; certains boutons icône sans libellé. | icon-context, aria-labels | Passe systématique : `accessible={false}` sur les icônes décoratives, `accessibilityLabel` sur chaque bouton icône. |

## P2 — Cohérence et finition

| # | Constat | Règle | Proposition |
|---|---------|-------|-------------|
| 13 | **Couleurs en dur** dans les composants : `#22304A` (×8), voile `rgba(34,48,74,0.45)` (×9), `#FDE6DD`, `#C79200`, etc. Pas de couleur « succès » ni « avertissement » dans le thème. | color-semantic, token-driven theming | Compléter `theme` : `overlay`, `primarySoft`, `primaryText`, `success`, `warning`, `mealAccent`, ombres. Remplacer les valeurs en dur. Prépare aussi un mode sombre. |
| 14 | **Échelle typographique courte** (5 styles, sans interlignage) ; tailles inventées localement (9, 10, 11). | font-scale, line-height | Échelle : 12 / 13 / 15 / 17 / 20 / 26, interlignage ≈ 1,4, styles nommés (label, caption, body, title, h2, h1). |
| 15 | **Emojis comme icônes de rayons** (🥦 🥩 🧀…) : rendu différent selon le téléphone, non pilotables par le thème. | no-emoji-icons | Icônes Lucide équivalentes (Carrot, Beef, Milk, Snowflake, Package, CupSoda, SprayCan, ShoppingBasket). À valider : les emojis ont aussi un charme convivial. |
| 16 | **Animations quasi absentes** hors barre d'onglets : sections qui se replient d'un coup, feuilles qui apparaissent sans transition cohérente, aucun respect de « réduire les animations ». | state-transition, reduced-motion, motion-consistency | Jetons de durée partagés (150 / 250 ms), dépliage animé des sections, désactivés si l'utilisateur a demandé de réduire les animations. |
| 17 | **Pas de garde « modifications non enregistrées »** sur Mon profil, l'ajout d'article et la création de voyage (le retour perd la saisie). Les fiches activité/repas l'ont déjà. | unsaved-changes-guard | Même mécanisme que les fiches : demander avant de quitter seulement s'il y a des changements. |
| 18 | Sections vides qui gardent leur titre (« Propositions · 0 » + texte) et prennent de la place. | empty-states | Masquer la section vide, ou un état vide plus compact avec l'action « Proposer ». |

## P3 — Plus tard

- **Retour haptique** sur vote, case cochée, planification (`expo-haptics` : paquet à télécharger, à valider avant).
- **Liens profonds** (invitation, fiche activité/repas) — déjà au BACKLOG avant publication.
- **Filet de sécurité d'affichage** (error boundary) : une erreur d'affichage fait aujourd'hui tomber toute l'app.
- **Listes longues** : passer les listes de courses et d'activités en `FlatList` si un voyage dépasse ~50 éléments.

---

## Ordre de réalisation proposé

1. **Socle** (rapide, effet partout) : jetons de couleur et typographie (13, 14), contraste du corail (9), composant `Tappable` avec retour au toucher et zones de 44 pt (1, 10), plancher de taille de texte (11).
2. **Fluidité des parcours** : toast de confirmation + suppression sûre (2, 3), en-tête avec nom du voyage + bouton « + » flottant (4, 5), carte voyage de l'accueil (7).
3. **Formulaires** : repas en divulgation progressive (6), gardes de saisie (17), états vides (18).
4. **Finition** : squelettes de chargement (8), animations (16), icônes de rayons (15), accessibilité des icônes (12).

Aucun téléchargement n'est nécessaire pour les étapes 1 à 4 (sauf l'haptique, en P3).

---

## Avancement

- **2026-12-13 — étape 1 (socle) faite**, sauf le point 6 (formulaire de repas), reporté :
  - 13 / 14 : thème complété (couleurs sémantiques, `overlay`, échelle de texte avec `title` et `label`, `TOUCH_TARGET`, `motion`) ; plus aucune couleur en dur hors données.
  - 9 : `primary` = `#C2461F` (boutons/liens ≥ 4,5:1), `brand` garde l'ancien corail ; `readableTextOn()` choisit blanc ou marine sur les pastilles de catégorie, avatars et blocs du calendrier ; couleurs dédiées sur fond marine.
  - 1 / 10 : composant `Tappable` (opacité + réduction au toucher, zone tactile élargie) à la place de 119 `Pressable` sans retour visuel.
  - 11 : textes à 12 px minimum (11 pour la barre d'onglets et le calendrier Semaine, colonnes trop étroites).
- **2026-12-13 — étape 2 (fluidité des parcours) faite** :
  - 2 : `FeedbackProvider` (toast en bas d'écran) — profil, lien Tricount, activité/repas proposés, enregistrés, planifiés, supprimés, article ajouté/supprimé, voyage créé/rejoint/archivé.
  - 3 : plus aucun `Alert.alert` (invisible sur le web) : feuille de confirmation maison pour suppressions, déconnexion, retrait du lien Tricount et modifications non enregistrées (avec « Continuer à modifier »). La poubelle quitte les cartes : « Supprimer » est en bas de la fiche activité/repas.
  - 4 : `TripHeader` (nom + dates du voyage) sur les quatre onglets, alimenté par un seul écouteur (`TripProvider`).
  - 5 : bouton flottant « + Proposer… » sur Activités et Repas.
  - 7 : carte voyage entièrement cliquable, statut (« Dans 3 mois », « En cours », « Terminé »), destination, partager/archiver dans « … » ; salutation avec le surnom du voyage le plus récent.
- **2026-12-13 — étape 3 (formulaires) faite**, sauf le point 6 (formulaire de repas), reporté :
  - 17 : `useUnsavedChangesGuard` — Mon profil (Enregistrer / Quitter sans enregistrer / Continuer à modifier) et création de voyage (tant que le voyage n'est pas créé). Ajout/modification d'article : la question s'affiche dans la feuille elle-même (une fenêtre par-dessus une autre passe derrière sur le web).
  - 18 : `EmptyState` compact avec action « Proposer… » à la place de « Propositions · 0 » ; sur une liste vide, ni filtres ni bouton flottant en doublon.
  - Feuilles de choix : une seule action pleine ; « Quitter sans enregistrer » passe en contour rouge quand « Enregistrer » est proposé.
- **2026-12-13 — point 15 (icônes de rayons) fait**, option C : icône Lucide dans une pastille colorée par rayon (`ShoppingCategoryIcon`), à la place des emojis. Le rayon « Viande & poisson » est séparé en « Viande » et « Poisson » ; les articles existants « viande_poisson » s'affichent dans Viande et l'ancienne valeur reste acceptée par les règles Firestore (à republier).
- **2026-12-13 — repas d'arrivée et de départ, fiche du voyage** : à la création et dans la fiche du voyage (ouverte en touchant le nom du voyage en haut des onglets), on coche Déjeuner et/ou Dîner pour le jour d'arrivée et le jour de départ ; une phrase résume (« Les repas proposés vont donc du dîner du ven. 4 juin au déjeuner du dim. 6 juin inclus. »). Rien de coché = aucun repas ce jour-là ; il reste toujours au moins un repas. Les repas hors voyage disparaissent de « Tu es là… » et du choix de créneau. La fiche permet aussi de corriger nom, dates et destinations.
