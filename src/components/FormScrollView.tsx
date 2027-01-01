import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { spacing } from '../theme';
import { hiddenHeight, keyboardTopOf, scrollToReveal } from './keyboardScroll';

// Laisse à la mise en page le temps de se poser avant de mesurer.
const SETTLE_MS = 80;
const FIELD_MARGIN = spacing.lg;

interface FormScrollViewProps extends ScrollViewProps {
  // iPhone : le défilement suit lui-même le champ (formulaires d'activité et
  // de repas). Sans lui, l'écran s'appuie sur son KeyboardAvoidingView.
  followFieldOnIos?: boolean;
}

// Zone défilante de tous les formulaires : le champ où l'on écrit reste
// au-dessus du clavier. Sur Android, l'app occupe tout l'écran et la fenêtre
// ne se réduit plus à l'ouverture du clavier : Description et Commentaire
// passaient derrière, on écrivait à l'aveugle (vidéo d'Anaïs, 2027-01-01).
export default function FormScrollView({ followFieldOnIos = false, ...props }: FormScrollViewProps) {
  const common: ScrollViewProps = { keyboardShouldPersistTaps: 'handled', keyboardDismissMode: 'on-drag', ...props };
  if (Platform.OS === 'android') return <AndroidFormScrollView {...common} />;
  if (Platform.OS === 'ios' && followFieldOnIos) return <IosFormScrollView {...common} />;
  if (followFieldOnIos) return <KeyboardAwareScrollView {...common} extraScrollHeight={24} keyboardOpeningTime={0} />;
  return <ScrollView {...common} />;
}

// La bibliothèque place le champ à l'ouverture du clavier, mais ne le suit
// pas quand il s'agrandit pendant la saisie (Description, Commentaire).
function IosFormScrollView({ onScroll, onContentSizeChange, ...props }: ScrollViewProps) {
  const scrollRef = useRef<KeyboardAwareScrollView>(null);
  const offset = useRef(0);

  function followGrowingField() {
    const keyboardTop = Keyboard.metrics()?.screenY;
    const field = TextInput.State.currentlyFocusedInput();
    if (keyboardTop === undefined || !field) return;
    field.measureInWindow((_x, fieldTop, _width, fieldHeight) => {
      const delta = scrollToReveal({
        fieldTop,
        fieldBottom: fieldTop + fieldHeight,
        viewTop: 0,
        viewBottom: keyboardTop,
        keyboardTop,
        margin: FIELD_MARGIN,
      });
      if (delta >= 1) scrollRef.current?.scrollToPosition(0, offset.current + delta, true);
    });
  }

  return (
    <KeyboardAwareScrollView
      {...props}
      ref={scrollRef}
      extraScrollHeight={24}
      keyboardOpeningTime={0}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
        onScroll?.(event);
      }}
      onContentSizeChange={(width, height) => {
        followGrowingField();
        onContentSizeChange?.(width, height);
      }}
    />
  );
}

function AndroidFormScrollView({ children, onScroll, onFocus, onBlur, onContentSizeChange, ...props }: ScrollViewProps) {
  const frameRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  // Le champ actif est-il dans CE formulaire ? D'autres écrans restent
  // montés derrière et entendent aussi le clavier.
  const hasFocus = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Place ajoutée en bas pour pouvoir remonter les derniers champs.
  const [keyboardSpace, setKeyboardSpace] = useState(0);

  const reveal = useCallback(() => {
    const top = keyboardTop.current;
    const field = TextInput.State.currentlyFocusedInput();
    if (top === null || !hasFocus.current || !field) return;
    frameRef.current?.measureInWindow((_x, viewTop, _width, viewHeight) => {
      const viewBottom = viewTop + viewHeight;
      setKeyboardSpace(hiddenHeight(viewBottom, top));
      field.measureInWindow((_fx, fieldTop, _fwidth, fieldHeight) => {
        const delta = scrollToReveal({
          fieldTop,
          fieldBottom: fieldTop + fieldHeight,
          viewTop,
          viewBottom,
          keyboardTop: top,
          margin: FIELD_MARGIN,
        });
        if (Math.abs(delta) < 1) return;
        scrollRef.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
      });
    });
  }, []);

  const scheduleReveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(reveal, SETTLE_MS);
  }, [reveal]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      keyboardTop.current = keyboardTopOf(endCoordinates.screenY, endCoordinates.height, Dimensions.get('screen').height);
      scheduleReveal();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardSpace(0);
    });
    return () => {
      shown.remove();
      hidden.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [scheduleReveal]);

  return (
    <View ref={frameRef} style={styles.frame} collapsable={false}>
      <ScrollView
        {...props}
        ref={scrollRef}
        scrollEventThrottle={16}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
          onScroll?.(event);
        }}
        // Le focus d'un champ remonte jusqu'ici : couvre aussi le passage
        // d'un champ à l'autre, clavier déjà ouvert.
        onFocus={(event) => {
          hasFocus.current = true;
          scheduleReveal();
          onFocus?.(event);
        }}
        onBlur={(event) => {
          hasFocus.current = false;
          onBlur?.(event);
        }}
        // La place du clavier vient d'être ajoutée, ou le champ a grandi.
        onContentSizeChange={(width, height) => {
          scheduleReveal();
          onContentSizeChange?.(width, height);
        }}
      >
        {children}
        <View style={{ height: keyboardSpace }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
});
