import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, getApiErrorMessage } from '../lib/api';
import { formatPrice } from '../lib/formatters';
import { useAuthStore } from '../store/authStore';
import { ScreenHeader } from '../components/ScreenHeader';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, WishlistItem } from '../types/api';
import type { ProfileStackParamList, RootTabParamList } from '../navigation/types';

const CARD_WIDTH = (Dimensions.get('window').width - spacing.md * 2 - spacing.sm - 4) / 2;

export function WishlistScreen() {
  const profileNav = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<ApiEnvelope<WishlistItem[]>>('/wishlist').then((r) => r.data.data || []),
    enabled: Boolean(user),
  });

  const handleRemove = async (productId: string) => {
    try {
      await api.delete(`/wishlist/${productId}`);
      await queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    } catch (error) {
      Alert.alert('Error', getApiErrorMessage(error));
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Wishlist" onBack={() => profileNav.goBack()} />
        <EmptyState
          icon="heart-outline"
          title="Sign in to view wishlist"
          description="Save your favourite STEPUP footwear across devices."
          actionLabel="Sign In"
          onAction={() => profileNav.navigate('Login')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Wishlist"
        subtitle={
          wishlistQuery.data ? `${wishlistQuery.data.length} saved` : undefined
        }
        onBack={() => profileNav.goBack()}
      />

      {wishlistQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : wishlistQuery.isError ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load wishlist"
          description={getApiErrorMessage(wishlistQuery.error)}
          actionLabel="Retry"
          onAction={() => wishlistQuery.refetch()}
        />
      ) : (wishlistQuery.data?.length || 0) === 0 ? (
        <EmptyState
          icon="heart-outline"
          title="Your wishlist is empty"
          description="Tap the heart icon on any product to save it here."
          actionLabel="Browse Shop"
          onAction={() => tabNav.navigate('Shop')}
        />
      ) : (
        <FlatList
          data={wishlistQuery.data}
          numColumns={2}
          keyExtractor={(item) => item.product_id}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          refreshControl={
            <RefreshControl
              refreshing={wishlistQuery.isRefetching}
              onRefresh={() => {
                void wishlistQuery.refetch();
              }}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { width: CARD_WIDTH }]}
              onPress={() =>
                tabNav.navigate('Shop', {
                  screen: 'Product',
                  params: { slug: item.slug },
                } as never)
              }
              activeOpacity={0.85}
            >
              <View style={styles.imageWrap}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.image} resizeMode="cover" />
                ) : (
                  <View style={styles.placeholder}>
                    <Ionicons name="footsteps-outline" size={28} color={colors.outlineVariant} />
                  </View>
                )}
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => handleRemove(item.product_id)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Remove from wishlist"
                >
                  <Ionicons name="heart" size={18} color={colors.error} />
                </TouchableOpacity>
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.price}>{formatPrice(item.price)}</Text>
              </View>
            </TouchableOpacity>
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
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surfaceLow,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: spacing.sm + 2,
    gap: 4,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
    lineHeight: 18,
    minHeight: 36,
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
