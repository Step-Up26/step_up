import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { api, getApiErrorMessage } from '../lib/api';
import { formatDate, formatPrice } from '../lib/formatters';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { ScreenHeader } from '../components/ScreenHeader';
import { BrandButton } from '../components/BrandButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Product, ProductVariant, WishlistItem } from '../types/api';
import type { HomeStackParamList, RootTabParamList } from '../navigation/types';

const SCREEN_WIDTH = Dimensions.get('window').width;

export function ProductScreen() {
  const navigation = useNavigation();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'Product'>>();
  const { slug } = route.params;
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const addItem = useCartStore((state) => state.addItem);

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [addingToCart, setAddingToCart] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  const [reviewRating, setReviewRating] = useState(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const productQuery = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.get<ApiEnvelope<Product>>(`/products/${slug}`).then((r) => r.data.data),
  });

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<ApiEnvelope<WishlistItem[]>>('/wishlist').then((r) => r.data.data || []),
    enabled: Boolean(user),
  });

  const product = productQuery.data;

  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      setSelectedColor(product.variants[0].color);
      setSelectedVariant(null); // Require explicit size selection.
    } else {
      setSelectedColor('');
      setSelectedVariant(null);
    }
    setActiveImgIdx(0);
  }, [product?.id]);

  const variantColors = useMemo(() => {
    if (!product?.variants) return [];
    const seen = new Map<string, string | null | undefined>();
    for (const v of product.variants) {
      if (!seen.has(v.color)) seen.set(v.color, v.color_hex);
    }
    return Array.from(seen.entries()).map(([color, colorHex]) => ({ color, colorHex }));
  }, [product?.variants]);

  const sizesForColor = useMemo(() => {
    if (!product?.variants) return [];
    return product.variants
      .filter((v) => v.color === selectedColor)
      .sort((a, b) => {
        const aNum = Number(a.size);
        const bNum = Number(b.size);
        if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
        return String(a.size).localeCompare(String(b.size));
      });
  }, [product?.variants, selectedColor]);

  const images = useMemo(() => {
    if (product?.images && product.images.length > 0) {
      return product.images.map((img) => img.url);
    }
    if (product?.primary_image) return [product.primary_image];
    return [];
  }, [product]);

  const isWishlisted = Boolean(
    product && wishlistQuery.data?.some((item) => item.product_id === product.id)
  );

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!user) {
      Alert.alert('Sign in required', 'Sign in to save items to your wishlist.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => tabNav.navigate('Profile') },
      ]);
      return;
    }
    setWishlistBusy(true);
    try {
      if (isWishlisted) {
        await api.delete(`/wishlist/${product.id}`);
      } else {
        await api.post('/wishlist', { product_id: product.id });
      }
      await queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    } catch (error) {
      Alert.alert('Wishlist update failed', getApiErrorMessage(error));
    } finally {
      setWishlistBusy(false);
    }
  };

  const handleAddToCart = async () => {
    if (!product) return;
    if (!user) {
      Alert.alert('Sign in required', 'Please sign in to add footwear to your bag.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => tabNav.navigate('Profile') },
      ]);
      return;
    }
    if (!selectedVariant) {
      Alert.alert('Select size', 'Please choose your size before adding to bag.');
      return;
    }
    if (selectedVariant.stock_qty < 1) {
      Alert.alert('Out of stock', 'This variant is currently unavailable.');
      return;
    }

    setAddingToCart(true);
    try {
      await addItem(product.id, selectedVariant.id, 1);
      Alert.alert('Added to bag', `${product.name} · ${selectedVariant.color} · Size ${selectedVariant.size}`, [
        { text: 'Continue Shopping', style: 'cancel' },
        { text: 'View Bag', onPress: () => tabNav.navigate('Cart') },
      ]);
    } catch (error) {
      Alert.alert('Could not add to bag', getApiErrorMessage(error));
    } finally {
      setAddingToCart(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!product) return;
    if (!user) {
      Alert.alert('Sign in required', 'Please sign in to write a review.');
      return;
    }
    if (reviewRating < 1 || reviewRating > 5) {
      Alert.alert('Rating required', 'Select a star rating from 1 to 5.');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post('/reviews', {
        product_id: product.id,
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        body: reviewBody.trim() || undefined,
      });
      setReviewRating(0);
      setReviewTitle('');
      setReviewBody('');
      Alert.alert('Review submitted', 'Thank you! Your review will appear once approved.');
      await queryClient.invalidateQueries({ queryKey: ['product', slug] });
    } catch (error) {
      Alert.alert('Could not submit review', getApiErrorMessage(error));
    } finally {
      setSubmittingReview(false);
    }
  };

  if (productQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Product" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Product" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="cloud-offline-outline"
          title="Product unavailable"
          description={getApiErrorMessage(productQuery.error, 'This product could not be loaded.')}
          actionLabel="Retry"
          onAction={() => productQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const basePrice = Number(product.base_price);
  const salePrice = product.sale_price !== null && product.sale_price !== undefined ? Number(product.sale_price) : null;
  const variantAdj = selectedVariant ? Number(selectedVariant.price_adj || 0) : 0;
  const activeUnitPrice = (salePrice !== null && Number.isFinite(salePrice) ? salePrice : basePrice) + variantAdj;
  const priorEligible = Boolean(
    product.price_disclosure?.discount_comparison_eligible &&
      product.price_disclosure.prior_30_day_lowest_price !== null
  );
  const prior30Price = priorEligible ? Number(product.price_disclosure!.prior_30_day_lowest_price) : null;
  const avgRating = Number(product.avg_rating || 0);
  const hasAnyStock = Boolean(product.variants?.some((v) => v.stock_qty > 0));

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={product.category_name || 'Details'}
        onBack={() => navigation.goBack()}
        rightSlot={
          <TouchableOpacity
            style={styles.heartBtn}
            onPress={handleToggleWishlist}
            disabled={wishlistBusy}
            accessibilityRole="button"
            accessibilityLabel={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          >
            <Ionicons
              name={isWishlisted ? 'heart' : 'heart-outline'}
              size={22}
              color={isWishlisted ? colors.error : colors.primary}
            />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Gallery */}
        <View style={styles.galleryWrap}>
          {images.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setActiveImgIdx(idx);
              }}
            >
              {images.map((uri, index) => (
                <Image key={`${uri}-${index}`} source={{ uri }} style={styles.galleryImg} resizeMode="cover" />
              ))}
            </ScrollView>
          ) : (
            <View style={styles.galleryPlaceholder}>
              <Ionicons name="footsteps-outline" size={64} color={colors.outlineVariant} />
            </View>
          )}
          {images.length > 1 ? (
            <View style={styles.dotsRow}>
              {images.map((_, index) => (
                <View
                  key={index}
                  style={[styles.dot, index === activeImgIdx && styles.dotActive]}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {/* Header & Price */}
          <View style={styles.metaBlock}>
            <Text style={styles.brand}>{(product.brand || 'STEPUP').toUpperCase()}</Text>
            <Text style={styles.name}>{product.name}</Text>

            {avgRating > 0 ? (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#b45309" />
                <Text style={styles.ratingText}>
                  {avgRating.toFixed(1)} · {product.review_count || 0} reviews
                </Text>
              </View>
            ) : null}

            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatPrice(activeUnitPrice)}</Text>
              {prior30Price !== null && prior30Price > activeUnitPrice ? (
                <Text style={styles.oldPrice}>{formatPrice(prior30Price)}</Text>
              ) : null}
            </View>
            {variantAdj !== 0 ? (
              <Text style={styles.adjNote}>
                Includes variant adjustment ({variantAdj > 0 ? '+' : ''}
                {formatPrice(variantAdj)})
              </Text>
            ) : null}
            {!hasAnyStock ? (
              <Text style={styles.outOfStockBanner}>Currently out of stock across all sizes</Text>
            ) : null}
          </View>

          {/* Colors */}
          {variantColors.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                Colour: <Text style={styles.sectionValue}>{selectedColor}</Text>
              </Text>
              <View style={styles.swatchesRow}>
                {variantColors.map(({ color, colorHex }) => (
                  <TouchableOpacity
                    key={color}
                    style={[styles.swatchBtn, selectedColor === color && styles.swatchBtnActive]}
                    onPress={() => {
                      setSelectedColor(color);
                      setSelectedVariant(null);
                    }}
                  >
                    {colorHex ? (
                      <View style={[styles.swatchDot, { backgroundColor: colorHex }]} />
                    ) : null}
                    <Text
                      style={[
                        styles.swatchLabel,
                        selectedColor === color && styles.swatchLabelActive,
                      ]}
                    >
                      {color}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {/* Sizes */}
          {sizesForColor.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Select Size *</Text>
              <View style={styles.sizesGrid}>
                {sizesForColor.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  const outOfStock = variant.stock_qty < 1;
                  return (
                    <TouchableOpacity
                      key={variant.id}
                      disabled={outOfStock}
                      style={[
                        styles.sizeBtn,
                        isSelected && styles.sizeBtnActive,
                        outOfStock && styles.sizeBtnDisabled,
                      ]}
                      onPress={() => setSelectedVariant(variant)}
                    >
                      <Text
                        style={[
                          styles.sizeText,
                          isSelected && styles.sizeTextActive,
                          outOfStock && styles.sizeTextDisabled,
                        ]}
                      >
                        {variant.size}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {selectedVariant ? (
                <Text
                  style={[
                    styles.stockHint,
                    selectedVariant.stock_qty <= 5 && { color: colors.warning },
                  ]}
                >
                  {selectedVariant.stock_qty <= 5
                    ? `Only ${selectedVariant.stock_qty} left in stock`
                    : `${selectedVariant.stock_qty} available`}
                </Text>
              ) : (
                <Text style={styles.stockHint}>Choose a size to add this item to your bag.</Text>
              )}
            </View>
          ) : null}

          {/* Description */}
          {product.description ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Description</Text>
              <Text style={styles.cardBody}>{product.description}</Text>
            </View>
          ) : null}

          {/* Material & Care */}
          {product.material || product.care_instructions ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Materials & Care</Text>
              {product.material ? <Text style={styles.cardBody}>Material: {product.material}</Text> : null}
              {product.care_instructions ? (
                <Text style={styles.cardBody}>Care: {product.care_instructions}</Text>
              ) : null}
            </View>
          ) : null}

          {/* Verified Legal Declarations */}
          {product.declarations_verified === true ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Verified Product Disclosures</Text>
              {product.generic_product_name ? (
                <Text style={styles.cardBody}>Generic name: {product.generic_product_name}</Text>
              ) : null}
              {product.country_of_origin ? (
                <Text style={styles.cardBody}>Country of origin: {product.country_of_origin}</Text>
              ) : null}
              {product.manufacturer_name ? (
                <Text style={styles.cardBody}>Manufacturer: {product.manufacturer_name}</Text>
              ) : null}
              {product.consumer_care_details ? (
                <Text style={styles.cardBody}>Consumer care: {product.consumer_care_details}</Text>
              ) : null}
            </View>
          ) : null}

          {/* Reviews */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Customer Reviews ({product.reviews?.length || 0})
            </Text>
            {(product.reviews || []).length > 0 ? (
              product.reviews!.map((rev) => (
                <View key={rev.id} style={styles.reviewItem}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewerName}>{rev.user_name}</Text>
                    <Text style={styles.reviewDate}>{formatDate(rev.created_at)}</Text>
                  </View>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= rev.rating ? 'star' : 'star-outline'}
                        size={13}
                        color="#b45309"
                      />
                    ))}
                  </View>
                  {rev.title ? <Text style={styles.reviewTitle}>{rev.title}</Text> : null}
                  {rev.body ? <Text style={styles.cardBody}>{rev.body}</Text> : null}
                </View>
              ))
            ) : (
              <Text style={styles.cardBody}>No approved reviews yet.</Text>
            )}

            <View style={styles.reviewForm}>
              <Text style={styles.formHeading}>Write a Review</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => setReviewRating(star)} hitSlop={6}>
                    <Ionicons
                      name={star <= reviewRating ? 'star' : 'star-outline'}
                      size={26}
                      color={star <= reviewRating ? '#b45309' : colors.outlineVariant}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.input}
                value={reviewTitle}
                onChangeText={setReviewTitle}
                placeholder="Review title (optional)"
                placeholderTextColor={colors.outline}
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                value={reviewBody}
                onChangeText={setReviewBody}
                placeholder="Share your fit and comfort feedback"
                placeholderTextColor={colors.outline}
                multiline
              />
              <BrandButton
                label="Submit Review"
                variant="outline"
                onPress={handleSubmitReview}
                loading={submittingReview}
              />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Add to Cart bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomPriceWrap}>
          <Text style={styles.bottomPriceLabel}>Price</Text>
          <Text style={styles.bottomPrice}>{formatPrice(activeUnitPrice)}</Text>
        </View>
        <BrandButton
          label={hasAnyStock ? 'Add to Bag' : 'Out of Stock'}
          onPress={handleAddToCart}
          loading={addingToCart}
          disabled={!hasAnyStock}
          style={{ flex: 1 }}
        />
      </View>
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
  heartBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 110,
  },
  galleryWrap: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.9,
    backgroundColor: colors.surfaceLow,
    position: 'relative',
  },
  galleryImg: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.9,
  },
  galleryPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    position: 'absolute',
    bottom: spacing.sm + 4,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  body: {
    padding: spacing.md,
    gap: spacing.md,
  },
  metaBlock: {
    gap: 4,
  },
  brand: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
    letterSpacing: 0.8,
  },
  name: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    lineHeight: 28,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: spacing.xs,
  },
  price: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  oldPrice: {
    fontSize: 15,
    color: colors.outline,
    textDecorationLine: 'line-through',
  },
  adjNote: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  outOfStockBanner: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.error,
    marginTop: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurface,
  },
  sectionValue: {
    color: colors.secondary,
  },
  swatchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  swatchBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryFixed,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.15)',
  },
  swatchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  swatchLabelActive: {
    color: colors.onPrimaryFixed,
  },
  sizesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sizeBtn: {
    minWidth: 58,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
    alignItems: 'center',
  },
  sizeBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sizeBtnDisabled: {
    backgroundColor: colors.surfaceContainer,
    opacity: 0.55,
  },
  sizeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurface,
  },
  sizeTextActive: {
    color: colors.onPrimary,
  },
  sizeTextDisabled: {
    textDecorationLine: 'line-through',
    color: colors.outline,
  },
  stockHint: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    gap: spacing.sm,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  cardBody: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    lineHeight: 20,
  },
  reviewItem: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
    gap: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurface,
  },
  reviewDate: {
    fontSize: 11,
    color: colors.outline,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  reviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.onSurface,
  },
  reviewForm: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
    gap: spacing.sm,
  },
  formHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  input: {
    height: 46,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.onSurface,
  },
  textArea: {
    height: 86,
    paddingTop: spacing.sm + 2,
    textAlignVertical: 'top',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    backgroundColor: colors.surfaceLowest,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  bottomPriceWrap: {
    minWidth: 96,
  },
  bottomPriceLabel: {
    fontSize: 11,
    color: colors.outline,
    fontWeight: '600',
  },
  bottomPrice: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
});
