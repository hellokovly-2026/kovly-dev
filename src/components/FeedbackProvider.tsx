import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, motion, radii, spacing, TOUCH_TARGET, typography } from '../theme';
import Tappable from './Tappable';

// Retours utilisateur partagés (revue UX 2026-12-13, points 2 et 3) :
// - showToast : courte confirmation en bas d'écran ("Profil enregistré"),
//   au-dessus de la barre d'onglets, qui ne vole pas le focus ;
// - ask / confirm : feuille de choix qui remplace Alert.alert, lequel ne
//   s'affiche pas du tout sur le web (les suppressions et la déconnexion y
//   étaient silencieusement impossibles).

export type ToastTone = 'success' | 'error';

export interface AskAction<T> {
  label: string;
  value: T;
  // default : action principale (pleine, corail) · neutral : action pleine
  // sans connotation, en marine (ex. se déconnecter : réversible, pas un
  // danger) · option : un choix parmi plusieurs d'égale importance (menu
  // "…") · destructive : perte de données · cancel.
  style?: 'default' | 'neutral' | 'option' | 'destructive' | 'cancel';
}

export interface AskOptions<T> {
  title: string;
  message?: string;
  actions: AskAction<T>[];
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
}

interface FeedbackContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
  ask: <T>(options: AskOptions<T>) => Promise<T | null>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const TOAST_DURATION_MS = 2800;
// Le toast se pose en bas de l'écran, juste au-dessus de la barre d'onglets
// (même calcul de marge basse que FloatingTabBar : ~58 px de barre +
// max(insets − 18, 4)). Si l'écran affiché a un bouton flottant (il le
// signale via useToastClearance), le toast monte juste au-dessus de lui.
const TAB_BAR_HEIGHT = 58;
function toastBottom(insetBottom: number, clearance: number): number {
  return Math.max(insetBottom - 18, spacing.xs) + TAB_BAR_HEIGHT + spacing.sm + clearance;
}

const ToastClearanceContext = createContext<((id: number, height: number | null) => void) | null>(null);
let nextClearanceId = 0;

// À appeler par un élément flottant posé en bas de l'écran (bouton "+") :
// tant que son écran a le focus, le toast passe au-dessus de lui.
export function useToastClearance(height: number) {
  const register = useContext(ToastClearanceContext);
  const idRef = useRef<number | null>(null);
  if (idRef.current === null) idRef.current = nextClearanceId++;
  useFocusEffect(
    useCallback(() => {
      const id = idRef.current as number;
      register?.(id, height);
      return () => register?.(id, null);
    }, [register, height])
  );
}

interface PendingAsk {
  options: AskOptions<unknown>;
  resolve: (value: unknown) => void;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; tone: ToastTone } | null>(null);
  const [pendingAsk, setPendingAsk] = useState<PendingAsk | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const clearancesRef = useRef(new Map<number, number>());
  const [clearance, setClearance] = useState(0);
  const registerClearance = useCallback((id: number, height: number | null) => {
    if (height === null) clearancesRef.current.delete(id);
    else clearancesRef.current.set(id, height);
    setClearance(Math.max(0, ...clearancesRef.current.values()));
  }, []);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast({ id: Date.now(), message, tone });
      AccessibilityInfo.announceForAccessibility?.(message);
      Animated.timing(opacity, { toValue: 1, duration: motion.fast, useNativeDriver: true }).start();
      hideTimer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: motion.fast, useNativeDriver: true }).start(() =>
          setToast(null)
        );
      }, TOAST_DURATION_MS);
    },
    [opacity]
  );

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    []
  );

  const ask = useCallback(
    <T,>(options: AskOptions<T>) =>
      new Promise<T | null>((resolve) => {
        setPendingAsk({ options: options as AskOptions<unknown>, resolve: resolve as (value: unknown) => void });
      }),
    []
  );

  const confirm = useCallback(
    async ({ title, message, confirmLabel, cancelLabel, destructive }: ConfirmOptions) => {
      const result = await ask<boolean>({
        title,
        message,
        actions: [
          { label: confirmLabel, value: true, style: destructive ? 'destructive' : 'default' },
          { label: cancelLabel, value: false, style: 'cancel' },
        ],
      });
      return result === true;
    },
    [ask]
  );

  const closeAsk = useCallback(
    (value: unknown) => {
      pendingAsk?.resolve(value);
      setPendingAsk(null);
    },
    [pendingAsk]
  );

  const value = useMemo(() => ({ showToast, ask, confirm }), [showToast, ask, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      <ToastClearanceContext.Provider value={registerClearance}>{children}</ToastClearanceContext.Provider>

      {toast && (
        <Animated.View
          pointerEvents="none"
          style={[styles.toastWrapper, { bottom: toastBottom(insets.bottom, clearance), opacity }]}
        >
          <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {toast.tone === 'success' ? (
              <CircleCheck size={18} color={colors.successOnDark} />
            ) : (
              <CircleAlert size={18} color={colors.primaryOnDark} />
            )}
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        </Animated.View>
      )}

      <Modal visible={!!pendingAsk} transparent animationType="fade" onRequestClose={() => closeAsk(null)}>
        <Pressable style={styles.overlay} onPress={() => closeAsk(null)} accessibilityRole="none">
          <Pressable
            style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}
            onPress={() => {}}
            accessibilityViewIsModal
          >
            <Text style={styles.sheetTitle} accessibilityRole="header">
              {pendingAsk?.options.title}
            </Text>
            {!!pendingAsk?.options.message && <Text style={styles.sheetMessage}>{pendingAsk.options.message}</Text>}
            <View style={styles.sheetActions}>
              {pendingAsk?.options.actions.map((action) => {
                // Une seule action pleine par feuille : si une action
                // principale existe, l'action destructive passe en contour.
                const softDestructive =
                  action.style === 'destructive' &&
                  pendingAsk.options.actions.some((other) => (other.style ?? 'default') === 'default');
                return (
                <Tappable
                  key={action.label}
                  onPress={() => closeAsk(action.value)}
                  style={[
                    styles.actionButton,
                    action.style === 'destructive' &&
                      (softDestructive ? styles.actionDestructiveSoft : styles.actionDestructive),
                    action.style === 'cancel' && styles.actionCancel,
                    action.style === 'option' && styles.actionOption,
                    action.style === 'neutral' && styles.actionNeutral,
                    (action.style ?? 'default') === 'default' && styles.actionDefault,
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.actionText,
                      action.style === 'cancel' || action.style === 'option'
                        ? styles.actionTextCancel
                        : softDestructive
                          ? styles.actionTextDanger
                          : styles.actionTextFilled,
                    ]}
                  >
                    {action.label}
                  </Text>
                </Tappable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useFeedback must be used inside FeedbackProvider');
  return context;
}

const styles = StyleSheet.create({
  toastWrapper: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: 420,
    backgroundColor: colors.textPrimary,
    borderRadius: radii.full,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastText: { ...typography.bodyMedium, color: colors.surface, flexShrink: 1, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  sheetTitle: { ...typography.h2, color: colors.textPrimary },
  sheetMessage: { ...typography.body, color: colors.textSecondary },
  sheetActions: { gap: spacing.sm, marginTop: spacing.md },
  actionButton: {
    minHeight: TOUCH_TARGET + 4,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  actionDefault: { backgroundColor: colors.primary },
  actionDestructive: { backgroundColor: colors.danger },
  actionDestructiveSoft: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.danger },
  actionCancel: { backgroundColor: colors.surfaceMuted },
  actionNeutral: { backgroundColor: colors.textPrimary },
  actionOption: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  actionText: { ...typography.bodyMedium, fontSize: 16 },
  actionTextFilled: { color: colors.surface },
  actionTextCancel: { color: colors.textPrimary },
  actionTextDanger: { color: colors.danger },
});
