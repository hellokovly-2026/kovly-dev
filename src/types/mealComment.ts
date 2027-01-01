// Commentaire sur un plat : trips/{tripId}/mealComments/{id}. Une seule
// collection pour tous les repas du Moment : un écouteur suffit pour les
// compteurs de toutes les cartes et pour la discussion ouverte.
export interface MealComment {
  id: string;
  mealId: string;
  text: string;
  authorUid: string;
  // Nom au moment de l'envoi, si la personne n'est plus dans les participants.
  authorName: string;
  createdAt: Date;
  editedAt: Date | null;
}

// Même limite que firestore.rules.
export const MAX_COMMENT_LENGTH = 1000;
