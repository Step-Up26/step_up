import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  RefreshControl,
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
import { api, getApiErrorMessage } from '../lib/api';
import {
  formatDate,
  formatOrderStatus,
  formatPrice,
  getOrderStatusPalette,
} from '../lib/formatters';
import { ScreenHeader } from '../components/ScreenHeader';
import { BrandButton } from '../components/BrandButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { ApiEnvelope, Order, ReturnRequest } from '../types/api';
import type { ProfileStackParamList } from '../navigation/types';

const STATUS_STEPS = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
];

const RETURN_TYPES: Array<{ value: ReturnRequest['request_type']; label: string }> = [
  { value: 'standard', label: 'Standard' },
  { value: 'defective', label: 'Defective' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'incorrect', label: 'Incorrect Item' },
  { value: 'misdescribed', label: 'Misdescribed' },
];

export function OrderDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<ProfileStackParamList, 'OrderDetail'>>();
  const { orderId } = route.params;
  const queryClient = useQueryClient();

  const [cancelling, setCancelling] = useState(false);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [returnType, setReturnType] = useState<ReturnRequest['request_type']>('standard');
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.get<ApiEnvelope<Order>>(`/orders/${orderId}`).then((r) => r.data.data),
  });

  const handleCancelOrder = () => {
    Alert.alert('Cancel order', 'Are you sure you want to cancel this order?', [
      { text: 'Keep Order', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            await api.post(`/orders/${orderId}/cancel`);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
              queryClient.invalidateQueries({ queryKey: ['orders'] }),
            ]);
            Alert.alert('Order cancelled', 'Your order has been cancelled.');
          } catch (error) {
            Alert.alert('Could not cancel order', getApiErrorMessage(error));
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const handleSubmitReturn = async () => {
    const trimmed = returnReason.trim();
    if (trimmed.length < 5 || trimmed.length > 1000) {
      Alert.alert('Invalid details', 'Describe the reason in 5 to 1000 characters.');
      return;
    }
    setSubmittingReturn(true);
    try {
      await api.post(`/orders/${orderId}/return`, {
        request_type: returnType,
        reason: trimmed,
      });
      setReturnModalVisible(false);
      setReturnReason('');
      setReturnType('standard');
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      Alert.alert(
        'Return request submitted',
        'Your request is queued for review. No refund has been issued yet.'
      );
    } catch (error) {
      Alert.alert('Return request failed', getApiErrorMessage(error));
    } finally {
      setSubmittingReturn(false);
    }
  };

  if (orderQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Order Details" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Order Details" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load order"
          description={getApiErrorMessage(orderQuery.error)}
          actionLabel="Retry"
          onAction={() => {
            void orderQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  const order = orderQuery.data;
  const palette = getOrderStatusPalette(order.status);
  const currentStepIdx = STATUS_STEPS.indexOf(order.status);
  const canCancel =
    ['pending', 'confirmed'].includes(order.status) &&
    !(order.payment_method === 'razorpay' && order.payment_status === 'pending');
  const canRequestReturn = order.status === 'delivered' && !order.return_request;
  const refundedPaise = Number(order.refund_summary?.refunded_paise || 0);
  const sortedHistory = [...(order.history || [])].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Order Details"
        subtitle={order.order_number}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={orderQuery.isRefetching}
            onRefresh={() => {
              void orderQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Status header */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderNum}>{order.order_number}</Text>
              <Text style={styles.muted}>Placed {formatDate(order.created_at)}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: palette.bg }]}>
              <Text style={[styles.statusText, { color: palette.text }]}>
                {formatOrderStatus(order.status)}
              </Text>
            </View>
          </View>

          {!['cancelled', 'returned', 'refunded'].includes(order.status) ? (
            <View style={styles.stepper}>
              {STATUS_STEPS.map((stepName, index) => {
                const done = index <= currentStepIdx;
                return (
                  <View key={stepName} style={styles.stepItem}>
                    <View style={[styles.stepDot, done && styles.stepDotDone]} />
                    <Text style={[styles.stepLabel, done && styles.stepLabelDone]} numberOfLines={2}>
                      {formatOrderStatus(stepName)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        {/* Exception notices */}
        {order.payment_method === 'razorpay' && order.payment_status === 'pending' ? (
          <View style={[styles.noticeCard, { backgroundColor: colors.warningBg }]}>
            <Text style={[styles.noticeTitle, { color: colors.warning }]}>
              Online payment confirmation pending
            </Text>
            <Text style={[styles.noticeBody, { color: colors.warning }]}>
              Do not place another payment yet. Pull to refresh while STEPUP reconciles the payment status.
            </Text>
          </View>
        ) : null}

        {order.status === 'delivery_failed' ? (
          <View style={[styles.noticeCard, { backgroundColor: colors.errorContainer }]}>
            <Text style={[styles.noticeTitle, { color: colors.error }]}>
              Delivery attempt unsuccessful
            </Text>
            <Text style={[styles.noticeBody, { color: colors.error }]}>
              Check tracking details below or contact STEPUP support for assistance.
            </Text>
          </View>
        ) : null}

        {order.status === 'return_to_origin' ? (
          <View style={[styles.noticeCard, { backgroundColor: colors.warningBg }]}>
            <Text style={[styles.noticeTitle, { color: colors.warning }]}>
              Shipment returning to seller
            </Text>
            <Text style={[styles.noticeBody, { color: colors.warning }]}>
              STEPUP will update this order once the returned package is received and reviewed.
            </Text>
          </View>
        ) : null}

        {/* Tracking info */}
        {order.tracking_carrier || order.tracking_number || order.tracking_url ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Carrier Tracking</Text>
            {order.tracking_carrier ? <Text style={styles.bodyText}>{order.tracking_carrier}</Text> : null}
            {order.tracking_number ? (
              <Text style={styles.bodyText}>Tracking ID: {order.tracking_number}</Text>
            ) : null}
            {order.tracking_url ? (
              <TouchableOpacity
                onPress={() => {
                  void Linking.openURL(order.tracking_url!);
                }}
              >
                <Text style={styles.link}>Open carrier tracking page ↗</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items ({order.items?.length || 0})</Text>
          {(order.items || []).map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemImgWrap}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.itemImg} />
                ) : (
                  <Ionicons name="footsteps-outline" size={20} color={colors.outlineVariant} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.product_name}
                </Text>
                <Text style={styles.muted}>
                  {item.color} · Size {item.size} · Qty {item.quantity}
                </Text>
              </View>
              <Text style={styles.itemTotal}>
                {formatPrice(item.total_price ?? Number(item.unit_price) * item.quantity)}
              </Text>
            </View>
          ))}
        </View>

        {/* Price breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Summary</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.muted}>Subtotal</Text>
            <Text style={styles.valText}>{formatPrice(order.subtotal)}</Text>
          </View>
          {Number(order.discount_amount) > 0 ? (
            <View style={styles.rowBetween}>
              <Text style={styles.muted}>Discount</Text>
              <Text style={[styles.valText, { color: colors.success }]}>
                −{formatPrice(order.discount_amount)}
              </Text>
            </View>
          ) : null}
          <View style={styles.rowBetween}>
            <Text style={styles.muted}>Shipping</Text>
            <Text style={styles.valText}>
              {Number(order.shipping_amount) === 0 ? 'Free' : formatPrice(order.shipping_amount)}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.muted}>Tax</Text>
            <Text style={styles.valText}>{formatPrice(order.tax_amount)}</Text>
          </View>
          <View style={[styles.rowBetween, styles.totalDivider]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalVal}>{formatPrice(order.total_amount)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.muted}>Payment</Text>
            <Text style={styles.valText}>
              {(order.payment_method || 'cod').toUpperCase()} · {formatOrderStatus(order.payment_status)}
            </Text>
          </View>
        </View>

        {/* Refund summary */}
        {refundedPaise > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Refund Status</Text>
            <Text style={styles.bodyText}>
              Confirmed refund total: {formatPrice(refundedPaise / 100)}
            </Text>
          </View>
        ) : null}

        {/* Return request status */}
        {order.return_request ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Return Request · {formatOrderStatus(order.return_request.status)}
            </Text>
            <Text style={styles.bodyText}>{order.return_request.reason}</Text>
            {order.return_request.admin_note ? (
              <Text style={styles.noteBox}>{order.return_request.admin_note}</Text>
            ) : null}
          </View>
        ) : null}

        {/* Order updates timeline */}
        {sortedHistory.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Order Updates</Text>
            {sortedHistory.map((ev, index) => (
              <View key={`${ev.created_at}-${index}`} style={styles.timelineRow}>
                <View style={styles.timelineDot} />
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.timelineStatus}>{formatOrderStatus(ev.status)}</Text>
                    <Text style={styles.muted}>{formatDate(ev.created_at)}</Text>
                  </View>
                  {ev.note ? <Text style={styles.bodyText}>{ev.note}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Actions */}
        {canRequestReturn ? (
          <BrandButton
            label="Request Return / Refund"
            variant="outline"
            onPress={() => setReturnModalVisible(true)}
          />
        ) : null}
        {canCancel ? (
          <BrandButton
            label="Cancel Order"
            variant="danger"
            loading={cancelling}
            onPress={handleCancelOrder}
          />
        ) : null}
      </ScrollView>

      {/* Return request modal */}
      <Modal
        visible={returnModalVisible}
        animationType="slide"
        onRequestClose={() => setReturnModalVisible(false)}
      >
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <ScreenHeader title="Request Return" onBack={() => setReturnModalVisible(false)} />
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.cardTitle}>Reason Category</Text>
            <View style={styles.chipsWrap}>
              {RETURN_TYPES.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.chip, returnType === opt.value && styles.chipActive]}
                  onPress={() => setReturnType(opt.value)}
                >
                  <Text style={[styles.chipText, returnType === opt.value && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.textArea}
              placeholder="Describe the issue (5–1000 characters)"
              placeholderTextColor={colors.outline}
              multiline
              maxLength={1000}
              value={returnReason}
              onChangeText={setReturnReason}
            />
            <BrandButton
              label="Submit Return Request"
              onPress={handleSubmitReturn}
              loading={submittingReturn}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  orderNum: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    fontFamily: 'Courier',
  },
  muted: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  bodyText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
    lineHeight: 19,
  },
  valText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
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
  stepper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.outlineVariant,
  },
  stepDotDone: {
    backgroundColor: colors.primary,
  },
  stepLabel: {
    fontSize: 9,
    textAlign: 'center',
    color: colors.outline,
  },
  stepLabelDone: {
    color: colors.primary,
    fontWeight: '700',
  },
  noticeCard: {
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  noticeBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  link: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondary,
    textDecorationLine: 'underline',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingTop: spacing.xs,
  },
  itemImgWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceLow,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  totalDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
    paddingTop: spacing.sm,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  totalVal: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
  noteBox: {
    backgroundColor: colors.surfaceLow,
    padding: spacing.sm,
    borderRadius: radius.sm,
    fontSize: 13,
    color: colors.onSurface,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    alignItems: 'flex-start',
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
    marginTop: 5,
  },
  timelineStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurface,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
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
  textArea: {
    height: 120,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 14,
    color: colors.onSurface,
    textAlignVertical: 'top',
  },
});
