import { MapPin, Plus, Search, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { searchDestinations, type DestinationSearchResult } from '../../../services/firebase/functionsService';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import type { TripDestination } from '../../../types/trip';

const SEARCH_DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

interface DestinationPickerProps {
  label: string;
  value: TripDestination[];
  onChange: (destinations: TripDestination[]) => void;
}

export default function DestinationPicker({ label, value, onChange }: DestinationPickerProps) {
  const { t } = useTranslation();
  const [isSearchVisible, setIsSearchVisible] = useState(value.length === 0);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DestinationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setIsSearching(false);
      setSearchFailed(false);
      return;
    }

    setIsSearching(true);
    setSearchFailed(false);
    const handle = setTimeout(() => {
      searchDestinations(trimmed)
        .then(setResults)
        .catch(() => setSearchFailed(true))
        .finally(() => setIsSearching(false));
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(handle);
  }, [query]);

  // La liste des suggestions s'affiche sous le champ, souvent sous le bas
  // de l'écran : on la fait défiler jusqu'à être visible dès qu'elle
  // apparaît (tests par agents, B-1). Sur le web, la vue est un élément du
  // DOM ; sur téléphone, le clavier et KeyboardAvoidingView s'en chargent.
  const resultsRef = useRef<View>(null);
  const hasResults = results.length > 0;
  useEffect(() => {
    if (!hasResults || Platform.OS !== 'web') return;
    const node = resultsRef.current as unknown as { scrollIntoView?: (options: object) => void } | null;
    node?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [hasResults]);

  function handleSelect(result: DestinationSearchResult) {
    onChange([...value, { name: result.name, country: result.country, lat: result.lat, lng: result.lng }]);
    setQuery('');
    setResults([]);
    setIsSearchVisible(false);
  }

  function handleRemove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      {value.length > 0 && (
        <View style={styles.selectedList}>
          {value.map((destination, index) => (
            <View key={`${destination.name}-${index}`} style={styles.selectedRow}>
              <MapPin size={15} color={colors.textSecondary} />
              <Text style={styles.selectedText} numberOfLines={1}>
                {destination.country ? `${destination.name}, ${destination.country}` : destination.name}
              </Text>
              <Tappable
                onPress={() => handleRemove(index)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('createTrip.removeDestination')}
              >
                <X size={16} color={colors.danger} />
              </Tappable>
            </View>
          ))}
        </View>
      )}

      {isSearchVisible ? (
        <>
          <View style={styles.searchRow}>
            <Search size={16} color={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('createTrip.destinationPlaceholder')}
              placeholderTextColor={colors.textSecondary}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="words"
              accessibilityLabel={label}
            />
            {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          {searchFailed && <Text style={styles.messageText}>{t('createTrip.errors.destinationSearchFailed')}</Text>}

          {!isSearching &&
            !searchFailed &&
            query.trim().length >= MIN_QUERY_LENGTH &&
            results.length === 0 && <Text style={styles.messageText}>{t('createTrip.noDestinationResults')}</Text>}

          {results.length > 0 && (
            <View ref={resultsRef} style={styles.resultsList}>
              {results.map((result, index) => (
                <Tappable
                  key={`${result.name}-${result.lat}-${result.lng}-${index}`}
                  onPress={() => handleSelect(result)}
                  style={[styles.resultRow, index === results.length - 1 && styles.resultRowLast]}
                  accessibilityRole="button"
                >
                  <Text style={styles.resultText}>
                    {result.country ? `${result.name}, ${result.country}` : result.name}
                  </Text>
                </Tappable>
              ))}
            </View>
          )}
        </>
      ) : (
        <Tappable
          onPress={() => setIsSearchVisible(true)}
          style={styles.addButton}
          accessibilityRole="button"
        >
          <Plus size={15} color={colors.textPrimary} />
          <Text style={styles.addButtonText}>{t('createTrip.addAnotherDestination')}</Text>
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  label: { ...sectionLabelStyle, marginBottom: spacing.xs },
  selectedList: { gap: spacing.xs, marginBottom: spacing.sm },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  selectedText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.textPrimary, paddingVertical: spacing.sm },
  messageText: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  resultsList: {
    marginTop: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  resultRow: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultRowLast: { borderBottomWidth: 0 },
  resultText: { ...typography.body, color: colors.textPrimary },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignSelf: 'flex-start',
  },
  addButtonText: { ...typography.caption, color: colors.textPrimary },
});
