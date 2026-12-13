import { createElement } from 'react';
import { StyleSheet } from 'react-native';

// @react-native-community/datetimepicker n'a pas d'implémentation web : sur
// la version navigateur (simulation `expo start --web`), on pose par-dessus
// le champ stylé un <input type="date|time"> natif invisible qui ouvre le
// sélecteur du navigateur. Rendu uniquement quand Platform.OS === 'web'.

interface WebPickerInputProps {
  type: 'date' | 'time';
  value: string;
  min?: string;
  label: string;
  onChange: (value: string) => void;
}

export default function WebPickerInput({ type, value, min, label, onChange }: WebPickerInputProps) {
  return createElement('input', {
    type,
    value,
    min,
    step: type === 'time' ? 300 : undefined,
    'aria-label': label,
    onChange: (event: { target: { value: string } }) => {
      if (event.target.value) onChange(event.target.value);
    },
    // Ouvre le calendrier/l'horloge au clic n'importe où sur le champ, pas
    // seulement sur la petite icône (Chrome, Edge, Firefox, Safari 16+).
    onClick: (event: { currentTarget: { showPicker?: () => void } }) => {
      try {
        event.currentTarget.showPicker?.();
      } catch {
        // showPicker peut refuser hors geste utilisateur : le clic natif suffit alors.
      }
    },
    style: StyleSheet.flatten([styles.input]),
  });
}

// Date locale (et non UTC) au format attendu par <input type="date">.
export function toInputDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromInputDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toInputTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function applyInputTime(base: Date, value: string): Date {
  const [hours, minutes] = value.split(':').map(Number);
  const next = new Date(base);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

const styles = StyleSheet.create({
  input: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
    borderWidth: 0,
    padding: 0,
    margin: 0,
  } as object,
});
