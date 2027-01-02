import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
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
import {
  formatDate,
  formatOrderStatus,
  formatPrice,
  getOrderStatusPalette,
} from '../lib/formatters';
import { useAuthStore } from '../store/authStore';
import { ScreenHeader } from '../components/ScreenHeader';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Order } from '../types/api';
import type { ProfileStackParamList, RootTabParamList } from '../navigation/types';

export function OrdersScreen() {
  const profileNav = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const user = useAuthStore((state) => state.user);

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => api.get<ApiEnvelope<Order[]>>('/orders').then((r) => r.data.data || []),
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="My Orders" onBack={() => profileNav.goBack()} />
        <EmptyState
          icon="receipt-outline"
          title="Sign in to view orders"
          description="Track your STEPUP orders, refunds, and return requests."
          actionLabel="Sign In"
          onAction={() => profileNav.navigate('Login')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="My Orders" onBack={() => profileNav.goBack()} />

      {ordersQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : ordersQuery.isError ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load orders"
          description={getApiErrorMessage(ordersQuery.error)}
          actionLabel="Retry"
          onAction={() => {
            void ordersQuery.refetch();
          }}
        />
      ) : (ordersQuery.data?.length || 0) === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No orders yet"
          description="Orders you place on STEPUP will appear here with live status tracking."
          actionLabel="Browse Shop"
          onAction={() => tabNav.navigate('Shop')}
        />
      ) : (
        <FlatList
          data={ordersQuery.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={ordersQuery.isRefetching}
              onRefresh={() => {
                void ordersQuery.refetch();
              }}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => {
            const palette = getOrderStatusPalette(item.status);
            const itemCount = (item.items || []).reduce((sum, line) => sum + line.quantity, 0);

            return (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => profileNav.navigate('OrderDetail', { orderId: item.id })}
              >
                <View style={styles.topRow}>
                  <Text style={styles.orderNumber} numberOfLines={1}>
                    {item.order_number}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: palette.bg }]}>
                    <Text style={[styles.statusText, { color: palette.text }]}>
                      {formatOrderStatus(item.status)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.metaText}>
                  {formatDate(item.created_at)} · {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
                  {(item.payment_method || 'cod').toUpperCase()}
                </Text>

                <View style={styles.bottomRow}>
                  <Text style={styles.total}>{formatPrice(item.total_amount)}</Text>
                  <View style={styles.detailsLink}>
                    <Text style={styles.detailsText}>Track Order</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.secondary} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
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
  listContent: {
    padding: spacing.md,
    gap: spacing.sm + 4,
    paddingBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    gap: spacing.xs + 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  orderNumber: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    fontFamily: 'Courier',
  },
  statusBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  total: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.onSurface,
  },
  detailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailsText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondary,
  },
});
