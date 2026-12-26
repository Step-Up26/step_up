import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, getApiErrorMessage } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Product } from '../types/api';
import type { HomeStackParamList } from '../navigation/types';

const CARD_WIDTH = (Dimensions.get('window').width - spacing.md * 2 - spacing.sm - 4) / 2;

export function SearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tagsQuery = useQuery({
    queryKey: ['product-tags'],
    queryFn: () => api.get<ApiEnvelope<string[]>>('/products/tags').then((r) => r.data.data || []),
  });

  const runSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      setError(null);
      return;
    }

    setLoading(true);
    setHasSearched(true);
    setError(null);
    try {
      const res = await api.get<ApiEnvelope<Product[]>>('/products', {
        params: { search: trimmed, limit: 24 },
      });
      setResults(res.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Search failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!queryText.trim()) {
      setResults([]);
      setHasSearched(false);
      setError(null);
      return;
    }
    timerRef.current = setTimeout(() => {
      runSearch(queryText);
    }, 350);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [queryText]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.searchHeader}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.inputWrap}>
          <Ionicons name="search-outline" size={18} color={colors.outline} />
          <TextInput
            autoFocus
            style={styles.input}
            value={queryText}
            onChangeText={setQueryText}
            placeholder="Search footwear by name or keyword…"
            placeholderTextColor={colors.outline}
            returnKeyType="search"
            onSubmitEditing={() => runSearch(queryText)}
          />
          {queryText.length > 0 ? (
            <TouchableOpacity onPress={() => setQueryText('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.outline} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {!hasSearched ? (
        <View style={styles.suggestions}>
          <Text style={styles.suggestTitle}>
            {(tagsQuery.data?.length || 0) > 0 ? 'BROWSE BY TAG' : 'SEARCH STEPUP'}
          </Text>
          {(tagsQuery.data?.length || 0) > 0 ? (
            <View style={styles.tagsWrap}>
              {tagsQuery.data!.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={styles.tagChip}
                  onPress={() => setQueryText(tag)}
                >
                  <Ionicons name="pricetag-outline" size={13} color={colors.secondary} />
                  <Text style={styles.tagText}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.helperText}>
              Type a shoe name, style, or description to search the live STEPUP catalogue.
            </Text>
          )}
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Search unavailable"
          description={error}
          actionLabel="Retry"
          onAction={() => runSearch(queryText)}
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title={`No results for "${queryText.trim()}"`}
          description="Try a different keyword or browse the full Shop tab."
        />
      ) : (
        <FlatList
          data={results}
          numColumns={2}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          ListHeaderComponent={
            <Text style={styles.countText}>
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </Text>
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              style={{ width: CARD_WIDTH }}
              onPress={() => navigation.navigate('Product', { slug: item.slug })}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.onSurface,
  },
  suggestions: {
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  suggestTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.outline,
    letterSpacing: 0.8,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  tagText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  helperText: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    lineHeight: 20,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    padding: spacing.md,
    gap: spacing.sm + 4,
    paddingBottom: spacing.xl,
  },
  row: {
    gap: spacing.sm + 4,
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    marginBottom: spacing.xs,
  },
});
