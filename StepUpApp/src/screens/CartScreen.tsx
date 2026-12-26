import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { getApiErrorMessage } from '../lib/api';
import { formatPrice } from '../lib/formatters';
import { BrandButton } from '../components/BrandButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { CartStackParamList, RootTabParamList } from '../navigation/types';

export function CartScreen() {
  const cartNav = useNavigation<NativeStackNavigationProp<CartStackParamList>>();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const user = useAuthStore((state) => state.user);
  const { items, subtotal, isLoading, fetchCart, updateQuantity, removeItem, clearCart } =
    useCartStore();

  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        fetchCart().catch(() => undefined);
      }
    }, [user, fetchCart])
  );

  const handleRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      await fetchCart();
    } catch (error) {
      Alert.alert('Could not refresh bag', getApiErrorMessage(error));
    } finally {
      setRefreshing(false);
    }
  };

  const handleQuantityChange = async (itemId: string, nextQty: number) => {
    setBusyItemId(itemId);
    try {
      if (nextQty <= 0) {
        await removeItem(itemId);
      } else {
        await updateQuantity(itemId, nextQty);
      }
    } catch (error) {
      Alert.alert('Update failed', getApiErrorMessage(error));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleClear = () => {
    Alert.alert('Clear shopping bag', 'Remove all items from your bag?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          try {
            await clearCart();
          } catch (error) {
            Alert.alert('Error', getApiErrorMessage(error));
          }
        },
      },
    ]);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <EmptyState
          icon="bag-outline"
          title="Sign in to view your bag"
          description="Your STEPUP shopping bag is synced with your account across web and mobile."
          actionLabel="Sign In"
          onAction={() => tabNav.navigate('Profile')}
        />
      </SafeAreaView>
    );
  }

  const hasUnavailableItems = items.some(
    (item) => item.is_active === false || item.stock_qty < 1 || item.quantity > item.stock_qty
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shopping Bag</Text>
          <Text style={styles.subtitle}>
            {items.length} {items.length === 1 ? 'line item' : 'line items'}
          </Text>
        </View>
        {items.length > 0 ? (
          <TouchableOpacity onPress={handleClear} hitSlop={8}>
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {isLoading && items.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="bag-outline"
          title="Your bag is empty"
          description="Browse STEPUP footwear and select your size to add items here."
          actionLabel="Explore Shop"
          onAction={() => tabNav.navigate('Shop')}
        />
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  void handleRefresh();
                }}
                tintColor={colors.primary}
              />
            }
            renderItem={({ item }) => {
              const unavailable = item.is_active === false || item.stock_qty < 1;
              const exceedsStock = !unavailable && item.quantity > item.stock_qty;
              const busy = busyItemId === item.id;
              return (
                <View style={styles.itemCard}>
                  <View style={styles.imageWrap}>
                    {item.image_url ? (
                      <Image source={{ uri: item.image_url }} style={styles.image} resizeMode="cover" />
                    ) : (
                      <Ionicons name="footsteps-outline" size={26} color={colors.outlineVariant} />
                    )}
                  </View>

                  <View style={styles.itemBody}>
                    <View style={styles.itemTopRow}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleQuantityChange(item.id, 0)}
                        disabled={busy}
                        hitSlop={8}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.outline} />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.itemMeta}>
                      {item.color} · Size {item.size}
                    </Text>

                    {unavailable ? (
                      <Text style={styles.warningText}>Out of stock — remove before checkout</Text>
                    ) : exceedsStock ? (
                      <Text style={styles.warningText}>
                        Only {item.stock_qty} left — reduce quantity
                      </Text>
                    ) : null}

                    <View style={styles.itemBottomRow}>
                      <Text style={styles.itemPrice}>
                        {formatPrice(Number(item.unit_price) * item.quantity)}
                      </Text>

                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          disabled={busy}
                          onPress={() => handleQuantityChange(item.id, item.quantity - 1)}
                        >
                          <Ionicons name="remove" size={16} color={colors.primary} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{busy ? '…' : item.quantity}</Text>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          disabled={busy || unavailable || item.quantity >= item.stock_qty}
                          onPress={() => handleQuantityChange(item.id, item.quantity + 1)}
                        >
                          <Ionicons
                            name="add"
                            size={16}
                            color={
                              unavailable || item.quantity >= item.stock_qty
                                ? colors.outlineVariant
                                : colors.primary
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              );
            }}
          />

          <View style={styles.footer}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
            </View>
            <Text style={styles.disclaimer}>
              Shipping charges, discounts, and applicable taxes are confirmed by STEPUP when you place your order.
            </Text>
            {hasUnavailableItems ? (
              <Text style={styles.warningText}>
                Review unavailable or over-stock items before continuing.
              </Text>
            ) : null}
            <BrandButton
              label="Proceed to Checkout"
              onPress={() => cartNav.navigate('Checkout')}
              disabled={hasUnavailableItems}
            />
          </View>
        </>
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
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.error,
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
  itemCard: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
  },
  imageWrap: {
    width: 84,
    height: 84,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceLow,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  itemBody: {
    flex: 1,
    gap: 4,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.onSurface,
    lineHeight: 19,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  warningText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.error,
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  itemPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  stepBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurface,
  },
  footer: {
    padding: spacing.md,
    backgroundColor: colors.surfaceLowest,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  disclaimer: {
    fontSize: 12,
    color: colors.outline,
    lineHeight: 17,
  },
});
