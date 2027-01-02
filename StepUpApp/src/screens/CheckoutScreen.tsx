import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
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
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { api, getApiErrorMessage } from '../lib/api';
import { formatPrice } from '../lib/formatters';
import { useCartStore } from '../store/cartStore';
import { ScreenHeader } from '../components/ScreenHeader';
import { BrandButton } from '../components/BrandButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type {
  Address,
  ApiEnvelope,
  AppliedCoupon,
  LegalPolicyIndexItem,
  PaymentStatus,
  PolicyAcceptancePayload,
} from '../types/api';
import type { RootTabParamList } from '../navigation/types';

const REQUIRED_POLICY_SLUGS: Array<LegalPolicyIndexItem['slug']> = [
  'privacy',
  'terms',
  'shipping',
  'returns',
];

export function CheckoutScreen() {
  const navigation = useNavigation();
  const tabNav = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const { items, subtotal, applyCoupon, resetLocal } = useCartStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [placedOrderNumber, setPlacedOrderNumber] = useState('');
  const [placing, setPlacing] = useState(false);

  const [addr, setAddr] = useState<Address>({
    full_name: '',
    email: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });
  const [addressInit, setAddressInit] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMessage, setPinMessage] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('cod');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [policyModal, setPolicyModal] = useState<{
    title: string;
    content: string;
    loading: boolean;
  } | null>(null);

  const savedAddressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () =>
      api.get<ApiEnvelope<Address[]>>('/users/addresses').then((r) => r.data.data || []),
  });

  const paymentStatusQuery = useQuery({
    queryKey: ['payment-status'],
    queryFn: () =>
      api.get<ApiEnvelope<PaymentStatus>>('/payments/status').then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  });

  const policiesQuery = useQuery({
    queryKey: ['legal-policies-index'],
    queryFn: () =>
      api.get<ApiEnvelope<LegalPolicyIndexItem[]>>('/legal').then((r) => r.data.data || []),
    retry: false,
  });

  const savedAddresses = savedAddressesQuery.data || [];
  const paymentReady = paymentStatusQuery.data?.available === true;
  const publishedPolicies = policiesQuery.data || [];
  const policiesReady = REQUIRED_POLICY_SLUGS.every((slug) =>
    publishedPolicies.some(
      (policy) => policy.slug === slug && /^[a-f0-9]{64}$/.test(policy.content_hash)
    )
  );

  useEffect(() => {
    if (addressInit || savedAddresses.length === 0) return;
    const preferred = savedAddresses.find((a) => a.is_default) || savedAddresses[0];
    if (!preferred) return;
    setAddressInit(true);
    setSelectedAddressId(preferred.id || '');
    setAddr({
      full_name: preferred.full_name || '',
      email: preferred.email || '',
      phone: preferred.phone || '',
      line1: preferred.line1 || '',
      line2: preferred.line2 || '',
      city: preferred.city || '',
      state: preferred.state || '',
      postal_code: preferred.postal_code || '',
      country: preferred.country || 'India',
    });
  }, [savedAddresses, addressInit]);

  const chooseSavedAddress = (selected: Address) => {
    setSelectedAddressId(selected.id || '');
    setPinMessage('');
    setAddr({
      full_name: selected.full_name || '',
      email: selected.email || '',
      phone: selected.phone || '',
      line1: selected.line1 || '',
      line2: selected.line2 || '',
      city: selected.city || '',
      state: selected.state || '',
      postal_code: selected.postal_code || '',
      country: selected.country || 'India',
    });
  };

  const handlePinLookup = async () => {
    const pin = addr.postal_code.trim();
    if (!/^\d{6}$/.test(pin)) {
      Alert.alert('Invalid PIN', 'Enter a 6-digit Indian PIN code.');
      return;
    }
    setPinBusy(true);
    setPinMessage('');
    try {
      const res = await api.get<ApiEnvelope<{ district: string; state: string }>>(
        `/pincode/${pin}`
      );
      setAddr((prev) => ({
        ...prev,
        city: res.data.data.district || prev.city,
        state: res.data.data.state || prev.state,
      }));
      setPinMessage(`${res.data.data.district}, ${res.data.data.state}`);
    } catch (error) {
      setPinMessage(getApiErrorMessage(error, 'PIN lookup unavailable — enter city and state manually.'));
    } finally {
      setPinBusy(false);
    }
  };

  const validateAddress = (): boolean => {
    if (
      !addr.full_name.trim() ||
      !addr.phone.trim() ||
      !addr.line1.trim() ||
      !addr.city.trim() ||
      !addr.state.trim() ||
      !addr.postal_code.trim()
    ) {
      Alert.alert('Incomplete address', 'Complete all required delivery address fields.');
      return false;
    }
    const phoneDigits = addr.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      Alert.alert('Invalid phone', 'Enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (!/^\d{6}$/.test(addr.postal_code.trim())) {
      Alert.alert('Invalid PIN code', 'Enter a valid 6-digit Indian PIN code.');
      return false;
    }
    if (addr.country.trim().toLowerCase() !== 'india') {
      Alert.alert('Delivery restriction', 'STEPUP currently delivers within India only.');
      return false;
    }
    if (addr.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr.email.trim())) {
      Alert.alert('Invalid email', 'Enter a valid email address or leave it blank.');
      return false;
    }
    return true;
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponBusy(true);
    try {
      const coupon = await applyCoupon(couponCode);
      setAppliedCoupon(coupon);
      Alert.alert('Coupon applied', `${coupon.code} discount verified.`);
    } catch (error) {
      Alert.alert('Invalid coupon', getApiErrorMessage(error));
    } finally {
      setCouponBusy(false);
    }
  };

  const openPolicyModal = async (slug: LegalPolicyIndexItem['slug'], fallbackTitle: string) => {
    setPolicyModal({ title: fallbackTitle, content: '', loading: true });
    try {
      const res = await api.get<ApiEnvelope<{ title: string; content: string }>>(`/legal/${slug}`);
      setPolicyModal({
        title: res.data.data.title || fallbackTitle,
        content: res.data.data.content || '',
        loading: false,
      });
    } catch (error) {
      setPolicyModal({
        title: fallbackTitle,
        content: getApiErrorMessage(error, 'Policy content is currently unavailable.'),
        loading: false,
      });
    }
  };

  const handlePlaceOrder = async () => {
    if (!validateAddress()) return;
    if (!policiesReady || !policyAccepted) {
      Alert.alert(
        'Policy consent required',
        'Review and accept all published STEPUP policies before placing your order.'
      );
      return;
    }
    if (paymentMethod === 'razorpay' && !paymentReady) {
      Alert.alert(
        'Online payments unavailable',
        'Razorpay is not configured on the backend yet. Please choose Cash on Delivery.'
      );
      return;
    }
    if (paymentMethod === 'razorpay') {
      Alert.alert(
        'Razorpay mobile build required',
        'Online Razorpay checkout requires native SDK linking in an EAS dev/release build. Please use Cash on Delivery in Expo Go.'
      );
      return;
    }

    const policy_acceptances: PolicyAcceptancePayload[] = REQUIRED_POLICY_SLUGS.map((slug) => {
      const match = publishedPolicies.find((policy) => policy.slug === slug)!;
      return { slug, content_hash: match.content_hash };
    });

    const shippingPayload = {
      ...addr,
      full_name: addr.full_name.trim(),
      phone: addr.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''),
      line1: addr.line1.trim(),
      line2: addr.line2?.trim() || undefined,
      city: addr.city.trim(),
      state: addr.state.trim(),
      postal_code: addr.postal_code.trim(),
      country: 'India',
      email: addr.email?.trim() || undefined,
    };

    setPlacing(true);
    try {
      const res = await api.post<ApiEnvelope<{ order_number: string }>>('/orders', {
        shipping_address: shippingPayload,
        payment_method: 'cod',
        coupon_code: appliedCoupon?.code,
        policy_acceptances,
      });
      setPlacedOrderNumber(res.data.data.order_number);
      resetLocal();
      setStep(3);
    } catch (error) {
      Alert.alert('Order failed', getApiErrorMessage(error));
    } finally {
      setPlacing(false);
    }
  };

  if (step === 3) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <EmptyState
          icon="checkmark-circle"
          title={`Order ${placedOrderNumber} placed`}
          description="Your order has been received. Payment and fulfilment updates will appear in My Orders."
          actionLabel="Track My Orders"
          onAction={() =>
            tabNav.navigate('Profile', { screen: 'Orders' } as never)
          }
        />
      </SafeAreaView>
    );
  }

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Checkout" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="bag-outline"
          title="Your bag is empty"
          description="Add footwear before proceeding to checkout."
          actionLabel="Browse Shop"
          onAction={() => tabNav.navigate('Shop')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={step === 1 ? 'Checkout · Delivery' : 'Checkout · Payment'}
        onBack={() => (step === 2 ? setStep(1) : navigation.goBack())}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Summary pill */}
        <View style={styles.summaryBar}>
          <Text style={styles.summaryLabel}>
            {items.length} {items.length === 1 ? 'item' : 'items'} · Bag Subtotal
          </Text>
          <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
        </View>

        {step === 1 ? (
          <View style={styles.card}>
            {savedAddresses.length > 0 ? (
              <View style={styles.savedBlock}>
                <Text style={styles.cardTitle}>Saved Addresses</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.savedRow}>
                  {savedAddresses.map((saved) => (
                    <TouchableOpacity
                      key={saved.id}
                      style={[
                        styles.savedChip,
                        selectedAddressId === saved.id && styles.savedChipActive,
                      ]}
                      onPress={() => chooseSavedAddress(saved)}
                    >
                      <Text
                        style={[
                          styles.savedChipTitle,
                          selectedAddressId === saved.id && styles.savedChipTitleActive,
                        ]}
                      >
                        {saved.label || 'Address'}
                      </Text>
                      <Text style={styles.savedChipSub} numberOfLines={1}>
                        {saved.city} · {saved.postal_code}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <Text style={styles.cardTitle}>Delivery Details</Text>
            <TextInput
              style={styles.input}
              placeholder="Full name *"
              placeholderTextColor={colors.outline}
              value={addr.full_name}
              onChangeText={(full_name) => setAddr((p) => ({ ...p, full_name }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Email (optional)"
              placeholderTextColor={colors.outline}
              keyboardType="email-address"
              autoCapitalize="none"
              value={addr.email || ''}
              onChangeText={(email) => setAddr((p) => ({ ...p, email }))}
            />
            <TextInput
              style={styles.input}
              placeholder="10-digit Indian mobile *"
              placeholderTextColor={colors.outline}
              keyboardType="number-pad"
              maxLength={10}
              value={addr.phone}
              onChangeText={(phone) => setAddr((p) => ({ ...p, phone: phone.replace(/\D/g, '') }))}
            />
            <TextInput
              style={styles.input}
              placeholder="House / street address *"
              placeholderTextColor={colors.outline}
              value={addr.line1}
              onChangeText={(line1) => setAddr((p) => ({ ...p, line1 }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Apartment / landmark (optional)"
              placeholderTextColor={colors.outline}
              value={addr.line2 || ''}
              onChangeText={(line2) => setAddr((p) => ({ ...p, line2 }))}
            />
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="6-digit PIN *"
                placeholderTextColor={colors.outline}
                keyboardType="number-pad"
                maxLength={6}
                value={addr.postal_code}
                onChangeText={(postal_code) => {
                  setPinMessage('');
                  setAddr((p) => ({ ...p, postal_code: postal_code.replace(/\D/g, '') }));
                }}
              />
              <BrandButton
                label="Lookup"
                variant="outline"
                onPress={handlePinLookup}
                loading={pinBusy}
                style={{ minWidth: 96 }}
              />
            </View>
            {pinMessage ? <Text style={styles.helperText}>{pinMessage}</Text> : null}
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="City *"
                placeholderTextColor={colors.outline}
                value={addr.city}
                onChangeText={(city) => setAddr((p) => ({ ...p, city }))}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="State *"
                placeholderTextColor={colors.outline}
                value={addr.state}
                onChangeText={(state) => setAddr((p) => ({ ...p, state }))}
              />
            </View>

            <BrandButton
              label="Continue to Payment"
              onPress={() => {
                if (validateAddress()) setStep(2);
              }}
            />
          </View>
        ) : (
          <>
            {/* Payment method */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Payment Method</Text>

              <TouchableOpacity
                style={[styles.payOption, paymentMethod === 'cod' && styles.payOptionActive]}
                onPress={() => setPaymentMethod('cod')}
              >
                <Ionicons
                  name={paymentMethod === 'cod' ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={colors.primary}
                />
                <View style={styles.payTextWrap}>
                  <Text style={styles.payTitle}>Cash on Delivery</Text>
                  <Text style={styles.paySub}>Pay in INR when your order arrives.</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.payOption,
                  paymentMethod === 'razorpay' && styles.payOptionActive,
                  !paymentReady && { opacity: 0.55 },
                ]}
                disabled={!paymentReady}
                onPress={() => setPaymentMethod('razorpay')}
              >
                <Ionicons
                  name={paymentMethod === 'razorpay' ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={colors.primary}
                />
                <View style={styles.payTextWrap}>
                  <Text style={styles.payTitle}>UPI, Cards & Netbanking (Razorpay)</Text>
                  <Text style={styles.paySub}>
                    {paymentStatusQuery.isLoading
                      ? 'Checking payment availability…'
                      : paymentReady
                      ? 'Requires native Razorpay build.'
                      : 'Online payments are not configured on this server yet.'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Coupon */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Promo Code</Text>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Enter coupon code"
                  placeholderTextColor={colors.outline}
                  autoCapitalize="characters"
                  editable={!appliedCoupon}
                  value={couponCode}
                  onChangeText={setCouponCode}
                />
                {appliedCoupon ? (
                  <BrandButton
                    label="Remove"
                    variant="danger"
                    onPress={() => {
                      setAppliedCoupon(null);
                      setCouponCode('');
                    }}
                    style={{ minWidth: 96 }}
                  />
                ) : (
                  <BrandButton
                    label="Apply"
                    variant="outline"
                    loading={couponBusy}
                    disabled={!couponCode.trim()}
                    onPress={handleApplyCoupon}
                    style={{ minWidth: 96 }}
                  />
                )}
              </View>
              {appliedCoupon ? (
                <Text style={styles.successNote}>
                  Coupon {appliedCoupon.code} applied (estimated discount {formatPrice(appliedCoupon.discount_amount)}). Final amount is confirmed by the server when placing the order.
                </Text>
              ) : null}
            </View>

            {/* Policy consent */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Required Policies</Text>
              {policiesQuery.isLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : !policiesReady ? (
                <Text style={styles.warningNote}>
                  Checkout is temporarily unavailable because STEPUP has not published all required store policies (Privacy, Terms, Shipping, Returns) on this backend.
                </Text>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.consentRow}
                    onPress={() => setPolicyAccepted((prev) => !prev)}
                  >
                    <Ionicons
                      name={policyAccepted ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={colors.primary}
                    />
                    <Text style={styles.consentText}>
                      I have read and agree to the published Terms of Use, Privacy Policy, Shipping Policy, and Returns & Refund Policy.
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.policyLinksRow}>
                    {REQUIRED_POLICY_SLUGS.map((slug) => {
                      const policy = publishedPolicies.find((p) => p.slug === slug);
                      return (
                        <TouchableOpacity
                          key={slug}
                          style={styles.policyChip}
                          onPress={() => openPolicyModal(slug, policy?.title || slug)}
                        >
                          <Text style={styles.policyChipText}>
                            {policy?.title || slug}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </View>

            <Text style={styles.helperText}>
              Shipping charges, applicable taxes, and final payable amount are calculated and confirmed by STEPUP when the order is created.
            </Text>

            <BrandButton
              label="Place Order — Cash on Delivery"
              onPress={handlePlaceOrder}
              loading={placing}
              disabled={!policiesReady || !policyAccepted}
            />
          </>
        )}
      </ScrollView>

      {/* Policy viewer modal */}
      <Modal
        visible={Boolean(policyModal)}
        animationType="slide"
        onRequestClose={() => setPolicyModal(null)}
      >
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <ScreenHeader
            title={policyModal?.title || 'Policy'}
            onBack={() => setPolicyModal(null)}
          />
          <ScrollView contentContainerStyle={styles.modalBody}>
            {policyModal?.loading ? (
              <ActivityIndicator size="large" color={colors.primary} />
            ) : (
              <Text style={styles.policyBodyText}>{policyModal?.content}</Text>
            )}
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
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryFixed,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onPrimaryFixed,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.onPrimaryFixed,
  },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    gap: spacing.sm + 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  savedBlock: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  savedRow: {
    gap: spacing.sm,
  },
  savedChip: {
    width: 148,
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLow,
  },
  savedChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryFixed,
  },
  savedChipTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurface,
  },
  savedChipTitleActive: {
    color: colors.onPrimaryFixed,
  },
  savedChipSub: {
    fontSize: 11,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  input: {
    height: 48,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.onSurface,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  helperText: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  payOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceLow,
  },
  payTextWrap: {
    flex: 1,
    gap: 2,
  },
  payTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurface,
  },
  paySub: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  successNote: {
    fontSize: 12,
    color: colors.success,
    lineHeight: 18,
    fontWeight: '600',
  },
  warningNote: {
    fontSize: 13,
    color: colors.warning,
    lineHeight: 19,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
  },
  consentText: {
    flex: 1,
    fontSize: 13,
    color: colors.onSurface,
    lineHeight: 19,
  },
  policyLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  policyChip: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  policyChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondary,
  },
  modalBody: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  policyBodyText: {
    fontSize: 14,
    color: colors.onSurface,
    lineHeight: 22,
  },
});
