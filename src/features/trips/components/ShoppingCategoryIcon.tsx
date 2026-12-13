import {
  Beef,
  Carrot,
  CircleDashed,
  CircleQuestionMark,
  CupSoda,
  Fish,
  House,
  Milk,
  Snowflake,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors } from '../../../theme';
import CannedFoodIcon from './CannedFoodIcon';
import type { ShoppingCategoryId } from '../../../types/shopping';

// Icône de rayon dans une pastille colorée (revue UX 2026-12-13, point 15,
// option C validée) : remplace les emojis, dont le dessin changeait selon le
// téléphone. Chaque rayon garde une couleur douce reconnaissable ; trait
// et fond contrastent d'au moins 3:1.
const VISUALS: Record<ShoppingCategoryId, { Icon: LucideIcon | typeof CannedFoodIcon; color: string; background: string }> = {
  fruits_legumes: { Icon: Carrot, color: '#1E8A73', background: '#E4F5EE' },
  viande: { Icon: Beef, color: '#B0413E', background: '#FBEAF0' },
  poisson: { Icon: Fish, color: '#1C7C8C', background: '#E0F3F5' },
  frais: { Icon: Milk, color: '#9A6410', background: '#FBEEDB' },
  surgeles: { Icon: Snowflake, color: '#3B6EA5', background: '#E6F1FB' },
  epicerie: { Icon: CannedFoodIcon, color: '#7A5A2E', background: '#EADBC4' },
  boissons: { Icon: CupSoda, color: '#5C6BC0', background: '#EEEDFE' },
  maison: { Icon: House, color: '#8E5AA8', background: '#F3EAF7' },
  autres: { Icon: CircleQuestionMark, color: '#5B6B85', background: '#EEF0F4' },
};

// "Sans rayon" : cercle pointillé (pas encore rangé), distinct du "?" d'Autres.
const UNCATEGORIZED = { Icon: CircleDashed, color: colors.textSecondary, background: colors.surfaceMuted };

interface ShoppingCategoryIconProps {
  category: ShoppingCategoryId | null;
  // Côté de la pastille ; l'icône en occupe environ 60 %.
  size?: number;
}

export default function ShoppingCategoryIcon({ category, size = 32 }: ShoppingCategoryIconProps) {
  const { Icon, color, background } = category ? VISUALS[category] : UNCATEGORIZED;
  return (
    <View
      style={[styles.box, { width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: background }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Icon size={Math.round(size * 0.6)} color={color} strokeWidth={1.9} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
