import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatPrice } from '../lib/formatters';
import { colors, radius, spacing } from '../theme/tokens';
import type { Product } from '../types/api';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  style?: ViewStyle;
}

export function ProductCard({ product, onPress, style }: ProductCardProps) {
  const basePrice = Number(product.base_price);
  const salePrice = product.sale_price !== null && product.sale_price !== undefined ? Number(product.sale_price) : null;
  const displayPrice = salePrice !== null && Number.isFinite(salePrice) ? salePrice : basePrice;
  const hasLowerSale = salePrice !== null && Number.isFinite(salePrice) && salePrice < basePrice;
  const rating = Number(product.avg_rating || 0);
  const reviewCount = Number(product.review_count || 0);

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatPrice(displayPrice)}`}
    >
      <View style={styles.imageWrap}>
        {product.primary_image ? (
          <Image source={{ uri: product.primary_image }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="footsteps-outline" size={30} color={colors.outlineVariant} />
          </View>
        )}
        {product.is_new_arrival ? (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={styles.badgeText}>NEW</Text>
          </View>
        ) : product.is_bestseller ? (
          <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
            <Text style={styles.badgeText}>BESTSELLER</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.brand} numberOfLines={1}>
          {(product.brand || 'STEPUP').toUpperCase()}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatPrice(displayPrice)}</Text>
          {hasLowerSale ? <Text style={styles.oldPrice}>{formatPrice(basePrice)}</Text> : null}
        </View>

        {rating > 0 ? (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color="#b45309" />
            <Text style={styles.ratingText}>
              {rating.toFixed(1)}
              {reviewCount > 0 ? ` (${reviewCount})` : ''}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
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
  badge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.onPrimary,
    letterSpacing: 0.5,
  },
  body: {
    padding: spacing.sm + 2,
    gap: 4,
  },
  brand: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.outline,
    letterSpacing: 0.6,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
    lineHeight: 18,
    minHeight: 36,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  oldPrice: {
    fontSize: 11,
    color: colors.outline,
    textDecorationLine: 'line-through',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
});
