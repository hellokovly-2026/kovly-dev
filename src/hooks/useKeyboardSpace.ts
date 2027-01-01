import { useEffect, useState, type RefObject } from 'react';
import { Dimensions, Keyboard, Platform, type View } from 'react-native';

import { hiddenHeight, keyboardTopOf } from '../components/keyboardScroll';

// Hauteur que le clavier cache au bas d'une fenêtre (Modal) : à ajouter en
// marge pour garder le champ du bas visible. Mesurée plutôt que supposée :
// selon le téléphone, Android réduit ou non la fenêtre lui-même.
export function useKeyboardSpace(frameRef: RefObject<View | null>, isActive: boolean): number {
  const [space, setSpace] = useState(0);

  useEffect(() => {
    if (!isActive) return undefined;
    const isIos = Platform.OS === 'ios';
    const shown = Keyboard.addListener(isIos ? 'keyboardWillShow' : 'keyboardDidShow', ({ endCoordinates }) => {
      const top = keyboardTopOf(endCoordinates.screenY, endCoordinates.height, Dimensions.get('screen').height);
      frameRef.current?.measureInWindow((_x, y, _width, height) => setSpace(hiddenHeight(y + height, top)));
    });
    const hidden = Keyboard.addListener(isIos ? 'keyboardWillHide' : 'keyboardDidHide', () => setSpace(0));
    return () => {
      shown.remove();
      hidden.remove();
      setSpace(0);
    };
  }, [frameRef, isActive]);

  return space;
}
