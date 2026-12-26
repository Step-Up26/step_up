import React from 'react';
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
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { ProductCard } from '../components/ProductCard';
import { BrandButton } from '../components/BrandButton';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Category, Product } from '../types/api';
import type { HomeStackParamList, RootTabParamList } from '../navigation/types';

const HORIZONTAL_CARD_WIDTH = Math.min(184, (Dimensions.get('window').width - 48) * 0.48);

export function HomeScreen() {
  const homeNav = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const user = useAuthStore((state) => state.user);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<ApiEnvelope<Category[]>>('/categories').then((r) => r.data.data || []),
  });

  const featuredQuery = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () =>
      api.get<ApiEnvelope<Product[]>>('/products?featured=true&limit=8').then((r) => r.data.data || []),
  });

  const bestsellersQuery = useQuery({
    queryKey: ['products', 'bestsellers'],
    queryFn: () =>
      api.get<ApiEnvelope<Product[]>>('/products?bestseller=true&limit=8').then((r) => r.data.data || []),
  });

  const latestQuery = useQuery({
    queryKey: ['products', 'latest'],
    queryFn: () =>
      api.get<ApiEnvelope<Product[]>>('/products?limit=8&sort=created_at&order=desc').then((r) => r.data.data || []),
  });

  const isLoading =
    categoriesQuery.isLoading ||
    featuredQuery.isLoading ||
    bestsellersQuery.isLoading ||
    latestQuery.isLoading;

  const isRefreshing =
    categoriesQuery.isRefetching ||
    featuredQuery.isRefetching ||
    bestsellersQuery.isRefetching ||
    latestQuery.isRefetching;

  const isError =
    featuredQuery.isError && bestsellersQuery.isError && latestQuery.isError;

  const handleRefresh = () => {
    categoriesQuery.refetch();
    featuredQuery.refetch();
    bestsellersQuery.refetch();
    latestQuery.refetch();
  };

  const openCategory = (slug?: string) => {
    tabNav.navigate('Shop', {
      screen: 'ShopList',
      params: slug ? { category: slug } : undefined,
    } as never);
  };

  const featuredProducts =
    featuredQuery.data && featuredQuery.data.length > 0
      ? featuredQuery.data
      : latestQuery.data || [];

  const bestsellerProducts =
    bestsellersQuery.data && bestsellersQuery.data.length > 0
      ? bestsellersQuery.data
      : [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top bar */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>STEPUP</Text>
            <Text style={styles.tagline}>
              {user ? `Hello, ${user.first_name}` : 'Orthopedic Footwear · India'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => homeNav.navigate('Search')}
            accessibilityRole="button"
            accessibilityLabel="Search footwear"
          >
            <Ionicons name="search-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Search bar CTA */}
        <TouchableOpacity
          style={styles.searchBar}
          onPress={() => homeNav.navigate('Search')}
          activeOpacity={0.85}
        >
          <Ionicons name="search-outline" size={18} color={colors.outline} />
          <Text style={styles.searchPlaceholder}>Search shoes, sandals, orthotic support…</Text>
        </TouchableOpacity>

        {/* Hero banner */}
        <View style={styles.heroCard}>
          <Text style={styles.heroEyebrow}>STEPUP CATALOGUE · INR (₹)</Text>
          <Text style={styles.heroTitle}>Support Built for Every Step</Text>
          <Text style={styles.heroBody}>
            Browse verified footwear with transparent pricing, live variant stock, and direct order tracking.
          </Text>
          <TouchableOpacity
            style={styles.heroBtn}
            onPress={() => openCategory(undefined)}
            activeOpacity={0.85}
          >
            <Text style={styles.heroBtnText}>Explore Collection</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Categories */}
        {(categoriesQuery.data?.length || 0) > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Categories</Text>
              <TouchableOpacity onPress={() => openCategory(undefined)}>
                <Text style={styles.seeAll}>View all</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {categoriesQuery.data!.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryChip}
                  onPress={() => openCategory(cat.slug)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.categoryChipText}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helperText}>Loading STEPUP catalogue…</Text>
          </View>
        ) : isError ? (
          <View style={styles.errorCard}>
            <Ionicons name="cloud-offline-outline" size={28} color={colors.error} />
            <Text style={styles.errorTitle}>Could not load catalogue</Text>
            <Text style={styles.errorText}>
              {getApiErrorMessage(featuredQuery.error || latestQuery.error)}
            </Text>
            <BrandButton label="Try Again" onPress={handleRefresh} />
          </View>
        ) : (
          <>
            {/* Featured */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {featuredQuery.data && featuredQuery.data.length > 0 ? 'Featured' : 'Latest Arrivals'}
                </Text>
                <TouchableOpacity onPress={() => openCategory(undefined)}>
                  <Text style={styles.seeAll}>See all</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={featuredProducts}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.horizontalList}
                renderItem={({ item }) => (
                  <ProductCard
                    product={item}
                    style={{ width: HORIZONTAL_CARD_WIDTH }}
                    onPress={() => homeNav.navigate('Product', { slug: item.slug })}
                  />
                )}
              />
            </View>

            {/* Bestsellers */}
            {bestsellerProducts.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Bestsellers</Text>
                  <TouchableOpacity onPress={() => openCategory(undefined)}>
                    <Text style={styles.seeAll}>See all</Text>
                  </TouchableOpacity>
                </View>
                <FlatList
                  data={bestsellerProducts}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.horizontalList}
                  renderItem={({ item }) => (
                    <ProductCard
                      product={item}
                      style={{ width: HORIZONTAL_CARD_WIDTH }}
                      onPress={() => homeNav.navigate('Product', { slug: item.slug })}
                    />
                  )}
                />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    paddingBottom: spacing.xl,
    gap: spacing.md + 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  brand: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: colors.primary,
  },
  tagline: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    height: 46,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  searchPlaceholder: {
    fontSize: 14,
    color: colors.outline,
  },
  heroCard: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.secondaryContainer,
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.onPrimary,
    lineHeight: 30,
  },
  heroBody: {
    fontSize: 14,
    color: '#d8f3ec',
    lineHeight: 20,
  },
  heroBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    backgroundColor: colors.surfaceLowest,
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
  },
  heroBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  section: {
    gap: spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondary,
  },
  chipsRow: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  horizontalList: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm + 4,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  helperText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  errorCard: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.errorContainer,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.error,
  },
  errorText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});
