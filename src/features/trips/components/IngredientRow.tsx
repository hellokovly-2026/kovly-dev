import { Check, ChevronDown, X } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Keyboard, Modal, PanResponder, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { INGREDIENT_UNITS, type IngredientUnit, type MealIngredient } from '../../../types/meal';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId } from '../../../types/shopping';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';
import { formatQtyInput, isQtyInput, parseQtyInput } from '../mealQuantities';
import { guessShoppingCategory } from '../shoppingCategoryGuess';
import { findSimilarIngredientName } from '../shoppingUtils';

interface IngredientRowProps {
  ingredient: MealIngredient;
  existingNames: string[];
  onChange: (ingredient: MealIngredient) => void;
  onRemove: () => void;
}

// Largeur du bouton « Supprimer » révélé en glissant la ligne vers la
// gauche ; au-delà de FULL_SWIPE, la ligne est supprimée d'un geste.
const DELETE_WIDTH = 96;
const FULL_SWIPE = 170;

// Une ligne d'ingrédient compacte (maquette validée par Anaïs le
// 2026-12-15) : quantité, unité (liste déroulante), nom et rayon sur une
// seule ligne, au lieu de 4 lignes et 16 boutons. Le rayon est une seule
// icône (deviné d'après le nom, ou choisi) qui ouvre la liste des rayons ;
// glisser la ligne vers la gauche fait apparaître « Supprimer ».
// La suggestion de nom proche (« Mozza » → « Mozzarella ») reste dessous,
// jamais automatique.
export default function IngredientRow({ ingredient, existingNames, onChange, onRemove }: IngredientRowProps) {
  const { t, i18n } = useTranslation();
  // Texte en cours de saisie, null hors saisie. Reconvertir en nombre à
  // chaque touche effaçait la virgule de « 1, » et le 0 de « 0,5 »
  // (retour des premiers utilisateurs, 2027-01-01).
  const [qtyDraft, setQtyDraft] = useState<string | null>(null);
  // Position du bouton d'unité à l'écran : la liste s'ouvre juste dessous
  // (ou dessus s'il manque la place), pas au milieu de l'écran.
  const [unitAnchor, setUnitAnchor] = useState<Anchor | null>(null);
  const unitButtonRef = useRef<View>(null);

  function measureUnitButton() {
    unitButtonRef.current?.measureInWindow((x, y, width, height) => setUnitAnchor({ x, y, width, height }));
  }

  // Si le clavier est ouvert (on vient de taper la quantité), le fermer fait
  // redescendre le formulaire : on attend qu'il soit fermé et que l'écran
  // se soit replacé avant de mesurer, sinon la liste s'ouvrait à l'ancienne
  // position du bouton (retour d'Anaïs, 2026-12-15).
  function openUnitMenu() {
    if (!Keyboard.isVisible()) {
      measureUnitButton();
      return;
    }
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      subscription.remove();
      setTimeout(measureUnitButton, 120);
    });
    Keyboard.dismiss();
  }
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  // Rayon proposé d'après le nom (« Poulet » → Viande), comme aux Courses,
  // tant que personne ne l'a choisi à la main. Un rayon déjà présent
  // (import de recette, repas enregistré) compte comme choisi.
  const [isCategoryChosen, setIsCategoryChosen] = useState(!!ingredient.category);

  const suggestion = useMemo(
    () => findSimilarIngredientName(ingredient.name, existingNames),
    [ingredient.name, existingNames]
  );

  // Glisser vers la gauche. PanResponder (et non une bibliothèque de
  // gestes) : marche aussi sur le web ; ne prend la main que pour un geste
  // nettement horizontal, pour laisser défiler le formulaire.
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const onRemoveRef = useRef(onRemove);
  onRemoveRef.current = onRemove;

  function settle(toValue: number) {
    isOpen.current = toValue !== 0;
    Animated.spring(translateX, { toValue, useNativeDriver: false, speed: 18, bounciness: 4 }).start();
  }

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_event, gesture) => {
        const base = isOpen.current ? -DELETE_WIDTH : 0;
        translateX.setValue(Math.min(0, base + gesture.dx));
      },
      onPanResponderRelease: (_event, gesture) => {
        const position = (isOpen.current ? -DELETE_WIDTH : 0) + gesture.dx;
        if (position < -FULL_SWIPE) {
          Animated.timing(translateX, { toValue: -600, duration: 180, useNativeDriver: false }).start(() =>
            onRemoveRef.current()
          );
        } else if (position < -DELETE_WIDTH / 2) {
          settle(-DELETE_WIDTH);
        } else {
          settle(0);
        }
      },
      onPanResponderTerminate: () => settle(isOpen.current ? -DELETE_WIDTH : 0),
    })
  ).current;

  const name = ingredient.name.trim() || t('meals.ingredientNamePlaceholder');

  return (
    <View style={styles.wrapper}>
      <View style={styles.swipeArea}>
        <Tappable
          onPress={onRemove}
          style={styles.deleteAction}
          accessibilityRole="button"
          accessibilityLabel={t('meals.removeIngredientNamed', { name })}
        >
          <Text style={styles.deleteText}>{t('meals.removeIngredient')}</Text>
        </Tappable>

        <Animated.View
          style={[styles.line, { transform: [{ translateX }] }]}
          {...panResponder.panHandlers}
          // Le glissé n'est pas accessible aux lecteurs d'écran : l'action
          // « Supprimer » leur est proposée directement.
          accessibilityActions={[{ name: 'delete', label: t('meals.removeIngredient') }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'delete') onRemove();
          }}
        >
          <TextInput
            style={styles.qtyInput}
            value={qtyDraft ?? formatQtyInput(ingredient.qty, i18n.language)}
            onChangeText={(text) => {
              if (!isQtyInput(text)) return;
              setQtyDraft(text);
              onChange({ ...ingredient, qty: parseQtyInput(text) });
            }}
            onBlur={() => setQtyDraft(null)}
            placeholder={t('meals.ingredientQtyPlaceholder')}
            placeholderTextColor={colors.textSecondary}
            keyboardType="decimal-pad"
            accessibilityLabel={t('meals.ingredientQtyLabel', { name })}
          />
          <Tappable
            ref={unitButtonRef}
            keepKeyboard
            onPress={openUnitMenu}
            style={styles.unitButton}
            accessibilityRole="button"
            accessibilityLabel={t('meals.ingredientUnitLabel', { unit: t(`meals.units.${ingredient.unit}`) })}
          >
            <Text style={styles.unitText} numberOfLines={1}>
              {t(`meals.unitsShort.${ingredient.unit}`)}
            </Text>
            <ChevronDown size={14} color={colors.textSecondary} />
          </Tappable>
          <TextInput
            style={styles.nameInput}
            value={ingredient.name}
            onChangeText={(text) =>
              onChange({
                ...ingredient,
                name: text,
                category: isCategoryChosen ? ingredient.category : guessShoppingCategory(text),
              })
            }
            placeholder={t('meals.ingredientNamePlaceholder')}
            placeholderTextColor={colors.textSecondary}
          />
          <Tappable
            onPress={() => setIsCategorySheetOpen(true)}
            style={styles.categoryButton}
            accessibilityRole="button"
            accessibilityLabel={
              ingredient.category
                ? t('shopping.categoryChosen', { name: t(`shopping.categories.${ingredient.category}`) })
                : t('shopping.categoryHint')
            }
          >
            <ShoppingCategoryIcon category={ingredient.category} size={36} />
          </Tappable>
        </Animated.View>
      </View>

      {suggestion && (
        <Tappable
          onPress={() => onChange({ ...ingredient, name: suggestion })}
          style={styles.suggestionRow}
          accessibilityRole="button"
        >
          <Text style={styles.suggestionText}>{t('meals.similarNameSuggestion', { name: suggestion })}</Text>
        </Tappable>
      )}

      <UnitMenu
        anchor={unitAnchor}
        value={ingredient.unit}
        onClose={() => setUnitAnchor(null)}
        onSelect={(unit) => {
          setUnitAnchor(null);
          onChange({ ...ingredient, unit });
        }}
      />
      <CategorySheet
        visible={isCategorySheetOpen}
        ingredientName={ingredient.name.trim()}
        value={ingredient.category}
        onClose={() => setIsCategorySheetOpen(false)}
        onSelect={(category) => {
          setIsCategorySheetOpen(false);
          setIsCategoryChosen(true);
          onChange({ ...ingredient, category });
        }}
      />
    </View>
  );
}

interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

const UNIT_MENU_WIDTH = 180;
const UNIT_MENU_HEIGHT = 44 * INGREDIENT_UNITS.length + 8 * 2;

interface UnitMenuProps {
  anchor: Anchor | null;
  value: IngredientUnit;
  onClose: () => void;
  onSelect: (unit: IngredientUnit) => void;
}

// Liste des unités : une petite fenêtre centrée, une ligne par unité, la
// valeur actuelle cochée.
function UnitMenu({ anchor, value, onClose, onSelect }: UnitMenuProps) {
  const { t } = useTranslation();
  const window = useWindowDimensions();
  const visible = anchor !== null;
  // Sous le bouton s'il y a la place, sinon au-dessus ; jamais hors écran.
  const below = anchor ? anchor.y + anchor.height + 6 : 0;
  const top = anchor
    ? below + UNIT_MENU_HEIGHT < window.height - 24
      ? below
      : Math.max(24, anchor.y - UNIT_MENU_HEIGHT - 6)
    : 0;
  const left = anchor ? Math.min(Math.max(spacing.md, anchor.x), window.width - UNIT_MENU_WIDTH - spacing.md) : 0;
  return (
    // statusBarTranslucent : sur Android, mêmes repères que measureInWindow.
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuBackdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
        <View style={[styles.menu, { top, left }]} accessibilityRole="menu" accessibilityLabel={t('meals.unitMenuTitle')}>
          {INGREDIENT_UNITS.map((unit) => {
            const isSelected = unit === value;
            return (
              <Tappable
                key={unit}
                onPress={() => onSelect(unit)}
                style={[styles.menuItem, isSelected && styles.menuItemSelected]}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.menuItemText, isSelected && styles.menuItemTextSelected]}>
                  {t(`meals.units.${unit}`)}
                </Text>
                {isSelected && <Check size={16} color={colors.primary} />}
              </Tappable>
            );
          })}
        </View>
      </Pressable>
    </Modal>
  );
}

interface CategorySheetProps {
  visible: boolean;
  ingredientName: string;
  value: ShoppingCategoryId | null;
  onClose: () => void;
  onSelect: (category: ShoppingCategoryId | null) => void;
}

// Fenêtre du bas au style des autres (Rayon des Courses, Attribuer…) :
// même fond, titre et croix ; rayons sur 2 colonnes posés sur le fond,
// seul le rayon choisi est teinté et coché (maquette validée le
// 2026-12-15). « Non classé » retire le rayon.
function CategorySheet({ visible, ingredientName, value, onClose, onSelect }: CategorySheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const options: (ShoppingCategoryId | null)[] = [...SHOPPING_CATEGORIES.map(({ id }) => id), null];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { paddingBottom: spacing.md + insets.bottom }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{t('meals.categorySheetTitle')}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>
          {ingredientName ? (
            <Text style={styles.sheetSubtitle}>{t('meals.categorySheetFor', { name: ingredientName })}</Text>
          ) : null}
          <View style={styles.grid}>
            {options.map((id) => {
              const isSelected = id === value;
              return (
                <Tappable
                  key={id ?? 'none'}
                  onPress={() => onSelect(id)}
                  style={[styles.gridCell, isSelected && styles.gridCellSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <ShoppingCategoryIcon category={id} size={30} />
                  <Text style={[styles.gridLabel, isSelected && styles.gridLabelSelected]} numberOfLines={1}>
                    {t(`shopping.categories.${id ?? 'uncategorized'}`)}
                  </Text>
                  {isSelected && <Check size={15} color={colors.primary} />}
                </Tappable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.sm },
  swipeArea: { borderRadius: radii.md, overflow: 'hidden', backgroundColor: colors.danger },
  deleteAction: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: DELETE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { ...typography.bodyMedium, color: colors.surface },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
  },
  // Les 4 éléments ont la même hauteur fixe et le même corps de texte,
  // centré verticalement : « 2 », « g » et « Poulet » sur la même ligne.
  qtyInput: {
    width: 52,
    ...typography.body,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.textPrimary,
    height: 44,
    paddingVertical: 0,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  unitButton: {
    width: 84,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unitText: { ...typography.body, color: colors.textPrimary, flexShrink: 1 },
  nameInput: {
    flex: 1,
    minWidth: 0,
    ...typography.body,
    textAlignVertical: 'center',
    color: colors.textPrimary,
    height: 44,
    paddingVertical: 0,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  categoryButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  suggestionRow: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs },
  suggestionText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  // Fond très léger : la liste est un menu déroulant, pas une fenêtre.
  menuBackdrop: { flex: 1, backgroundColor: 'rgba(34, 48, 74, 0.12)' },
  menu: {
    position: 'absolute',
    width: UNIT_MENU_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  menuTitle: { ...typography.caption, color: colors.textSecondary, fontWeight: '600', padding: spacing.sm },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
  },
  menuItemSelected: { backgroundColor: colors.primarySoft },
  menuItemText: { ...typography.body, color: colors.textPrimary },
  menuItemTextSelected: { color: colors.primary, fontWeight: '700' },
  sheetOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  sheetTitle: { ...typography.h2, fontSize: 20, color: colors.textPrimary },
  sheetSubtitle: { ...typography.caption, color: colors.textSecondary, paddingHorizontal: spacing.sm, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  gridCell: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  gridCellSelected: { backgroundColor: colors.primarySoft },
  gridLabel: { ...typography.caption, fontSize: 14, color: colors.textPrimary, flexShrink: 1 },
  gridLabelSelected: { color: colors.primaryPressed, fontWeight: '700' },
});
