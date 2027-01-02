import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, getApiErrorMessage } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Category, Product } from '../types/api';
import type { ShopStackParamList } from '../navigation/types';

type SortOption = {
  key: string;
  label: string;
  sort: 'created_at' | 'price' | 'rating' | 'name';
  order: 'asc' | 'desc';
};

const SORT_OPTIONS: SortOption[] = [
  { key: 'newest', label: 'Newest', sort: 'created_at', order: 'desc' },
  { key: 'price_asc', label: 'Price: Low → High', sort: 'price', order: 'asc' },
  { key: 'price_desc', label: 'Price: High → Low', sort: 'price', order: 'desc' },
  { key: 'rating', label: 'Top Rated', sort: 'rating', order: 'desc' },
];

const CARD_WIDTH = (Dimensions.get('window').width - spacing.md * 2 - spacing.sm - 4) / 2;
const PAGE_SIZE = 12;

export function ShopScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ShopStackParamList>>();
  const route = useRoute<RouteProp<ShopStackParamList, 'ShopList'>>();

  const [selectedCategory, setSelectedCategory] = useState<string>(route.params?.category || '');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [sortKey, setSortKey] = useState<string>('newest');

  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.category !== undefined) {
      setSelectedCategory(route.params.category);
    }
  }, [route.params?.category]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<ApiEnvelope<Category[]>>('/categories').then((r) => r.data.data || []),
  });

  const tagsQuery = useQuery({
    queryKey: ['product-tags'],
    queryFn: () => api.get<ApiEnvelope<string[]>>('/products/tags').then((r) => r.data.data || []),
  });

  const activeSort = SORT_OPTIONS.find((opt) => opt.key === sortKey) || SORT_OPTIONS[0];

  const loadProducts = useCallback(
    async (targetPage: number, mode: 'replace' | 'append' | 'refresh') => {
      if (mode === 'replace') setLoading(true);
      if (mode === 'append') setLoadingMore(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);

      try {
        const params: Record<string, string | number> = {
          page: targetPage,
          limit: PAGE_SIZE,
          sort: activeSort.sort,
          order: activeSort.order,
        };
        if (selectedCategory) params.category = selectedCategory;
        if (selectedTag) params.tags = selectedTag;

        const res = await api.get<ApiEnvelope<Product[]>>('/products', { params });
        const rows = res.data.data || [];
        const pagination = res.data.pagination;

        setProducts((prev) => (mode === 'append' ? [...prev, ...rows] : rows));
        setPage(targetPage);
        setTotalPages(pagination?.pages || 1);
        setTotalCount(pagination?.total ?? rows.length);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to load products.'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [selectedCategory, selectedTag, activeSort.sort, activeSort.order]
  );

  useEffect(() => {
    loadProducts(1, 'replace');
  }, [loadProducts]);

  const handleLoadMore = () => {
    if (loading || loadingMore || page >= totalPages) return;
    loadProducts(page + 1, 'append');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shop</Text>
          {!loading && !error ? (
            <Text style={styles.subtitle}>
              {totalCount} {totalCount === 1 ? 'product' : 'products'}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.navigate('Search')}
          accessibilityRole="button"
          accessibilityLabel="Search products"
        >
          <Ionicons name="search-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Category chips */}
      <View style={styles.filterBlock}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <TouchableOpacity
            style={[styles.chip, selectedCategory === '' && styles.chipActive]}
            onPress={() => setSelectedCategory('')}
          >
            <Text style={[styles.chipText, selectedCategory === '' && styles.chipTextActive]}>All</Text>
          </TouchableOpacity>
          {(categoriesQuery.data || []).map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.chip, selectedCategory === cat.slug && styles.chipActive]}
              onPress={() => setSelectedCategory(cat.slug)}
            >
              <Text style={[styles.chipText, selectedCategory === cat.slug && styles.chipTextActive]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Sort chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {SORT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[styles.sortChip, sortKey === opt.key && styles.sortChipActive]}
              onPress={() => setSortKey(opt.key)}
            >
              <Text style={[styles.sortChipText, sortKey === opt.key && styles.sortChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Optional tag chips */}
        {(tagsQuery.data?.length || 0) > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {selectedTag ? (
              <TouchableOpacity style={styles.clearTagChip} onPress={() => setSelectedTag('')}>
                <Ionicons name="close-circle" size={14} color={colors.error} />
                <Text style={styles.clearTagText}>Clear tag</Text>
              </TouchableOpacity>
            ) : null}
            {tagsQuery.data!.map((tag) => (
              <TouchableOpacity
                key={tag}
                style={[styles.sortChip, selectedTag === tag && styles.chipActive]}
                onPress={() => setSelectedTag(selectedTag === tag ? '' : tag)}
              >
                <Text style={[styles.sortChipText, selectedTag === tag && styles.chipTextActive]}>
                  {tag}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load catalogue"
          description={error}
          actionLabel="Try Again"
          onAction={() => loadProducts(1, 'replace')}
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon="footsteps-outline"
          title="No matching footwear"
          description="Try clearing your category or tag filters to browse all products."
          actionLabel="Show All"
          onAction={() => {
            setSelectedCategory('');
            setSelectedTag('');
          }}
        />
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProducts(1, 'refresh')}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              style={{ width: CARD_WIDTH }}
              onPress={() => navigation.navigate('Product', { slug: item.slug })}
            />
          )}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : undefined
          }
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBlock: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  chipsRow: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  chipTextActive: {
    color: colors.onPrimary,
  },
  sortChip: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
  },
  sortChipActive: {
    backgroundColor: colors.primaryFixed,
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  sortChipTextActive: {
    color: colors.onPrimaryFixed,
  },
  clearTagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.errorContainer,
  },
  clearTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.error,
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
  footerLoader: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
});
