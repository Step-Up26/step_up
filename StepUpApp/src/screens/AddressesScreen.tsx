import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useNavigation } from '@react-navigation/native';
import { api, getApiErrorMessage } from '../lib/api';
import { ScreenHeader } from '../components/ScreenHeader';
import { BrandButton } from '../components/BrandButton';
import { EmptyState } from '../components/EmptyState';
import { colors, radius, spacing } from '../theme/tokens';
import type { Address, ApiEnvelope } from '../types/api';

const EMPTY_FORM = {
  label: 'Home',
  full_name: '',
  phone: '',
  line1: '',
  line2: '',
  postal_code: '',
  city: '',
  state: '',
  is_default: false,
};

export function AddressesScreen() {
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pinBusy, setPinBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () =>
      api.get<ApiEnvelope<Address[]>>('/users/addresses').then((r) => r.data.data || []),
  });

  const handleLookupPin = async () => {
    const pin = form.postal_code.trim();
    if (!/^\d{6}$/.test(pin)) {
      Alert.alert('Invalid PIN', 'Enter a 6-digit Indian PIN code.');
      return;
    }
    setPinBusy(true);
    try {
      const res = await api.get<ApiEnvelope<{ district: string; state: string }>>(
        `/pincode/${pin}`
      );
      setForm((prev) => ({
        ...prev,
        city: res.data.data.district || prev.city,
        state: res.data.data.state || prev.state,
      }));
    } catch (error) {
      Alert.alert('PIN lookup unavailable', getApiErrorMessage(error));
    } finally {
      setPinBusy(false);
    }
  };

  const handleSave = async () => {
    if (
      !form.full_name.trim() ||
      !form.phone.trim() ||
      !form.line1.trim() ||
      !form.city.trim() ||
      !form.state.trim() ||
      !form.postal_code.trim()
    ) {
      Alert.alert('Incomplete address', 'Fill in all required delivery fields.');
      return;
    }
    const phoneDigits = form.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      Alert.alert('Invalid mobile number', 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(form.postal_code.trim())) {
      Alert.alert('Invalid PIN code', 'Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/users/addresses', {
        ...form,
        phone: phoneDigits,
        line2: form.line2.trim() || null,
        country: 'India',
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
    } catch (error) {
      Alert.alert('Could not save address', getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id?: string) => {
    if (!id) return;
    Alert.alert('Delete address', 'Remove this saved delivery address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/users/addresses/${id}`);
            await queryClient.invalidateQueries({ queryKey: ['addresses'] });
          } catch (error) {
            Alert.alert('Error', getApiErrorMessage(error));
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Saved Addresses"
        onBack={() => navigation.goBack()}
        rightSlot={
          <TouchableOpacity onPress={() => setShowForm((prev) => !prev)} hitSlop={8}>
            <Text style={styles.addToggle}>{showForm ? 'Cancel' : '+ Add'}</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {showForm ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>New Delivery Address</Text>

            <TextInput
              style={styles.input}
              placeholder="Label (Home, Office)"
              placeholderTextColor={colors.outline}
              value={form.label}
              onChangeText={(label) => setForm((p) => ({ ...p, label }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Full name *"
              placeholderTextColor={colors.outline}
              value={form.full_name}
              onChangeText={(full_name) => setForm((p) => ({ ...p, full_name }))}
            />
            <TextInput
              style={styles.input}
              placeholder="10-digit Indian mobile *"
              placeholderTextColor={colors.outline}
              keyboardType="number-pad"
              maxLength={10}
              value={form.phone}
              onChangeText={(phone) => setForm((p) => ({ ...p, phone: phone.replace(/\D/g, '') }))}
            />
            <TextInput
              style={styles.input}
              placeholder="House / street address *"
              placeholderTextColor={colors.outline}
              value={form.line1}
              onChangeText={(line1) => setForm((p) => ({ ...p, line1 }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Apartment / landmark (optional)"
              placeholderTextColor={colors.outline}
              value={form.line2}
              onChangeText={(line2) => setForm((p) => ({ ...p, line2 }))}
            />

            <View style={styles.pinRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="6-digit PIN code *"
                placeholderTextColor={colors.outline}
                keyboardType="number-pad"
                maxLength={6}
                value={form.postal_code}
                onChangeText={(postal_code) =>
                  setForm((p) => ({ ...p, postal_code: postal_code.replace(/\D/g, '') }))
                }
              />
              <BrandButton
                label="Lookup"
                variant="outline"
                onPress={handleLookupPin}
                loading={pinBusy}
                style={{ minWidth: 100 }}
              />
            </View>

            <View style={styles.twoCol}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="City *"
                placeholderTextColor={colors.outline}
                value={form.city}
                onChangeText={(city) => setForm((p) => ({ ...p, city }))}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="State *"
                placeholderTextColor={colors.outline}
                value={form.state}
                onChangeText={(state) => setForm((p) => ({ ...p, state }))}
              />
            </View>

            <TouchableOpacity
              style={styles.defaultToggle}
              onPress={() => setForm((p) => ({ ...p, is_default: !p.is_default }))}
            >
              <Ionicons
                name={form.is_default ? 'checkbox' : 'square-outline'}
                size={20}
                color={colors.primary}
              />
              <Text style={styles.defaultToggleText}>Set as default address</Text>
            </TouchableOpacity>

            <BrandButton label="Save Address" onPress={handleSave} loading={saving} />
          </View>
        ) : null}

        {addressesQuery.isLoading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : addressesQuery.isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Could not load addresses"
            description={getApiErrorMessage(addressesQuery.error)}
            actionLabel="Retry"
            onAction={() => {
              void addressesQuery.refetch();
            }}
          />
        ) : (addressesQuery.data?.length || 0) === 0 && !showForm ? (
          <EmptyState
            icon="location-outline"
            title="No saved addresses"
            description="Add an Indian delivery address for faster checkout."
            actionLabel="Add Address"
            onAction={() => setShowForm(true)}
          />
        ) : (
          (addressesQuery.data || []).map((addr) => (
            <View key={addr.id} style={styles.addrCard}>
              <View style={styles.addrHeader}>
                <View style={styles.addrTitleRow}>
                  <Text style={styles.addrLabel}>{addr.label || 'Address'}</Text>
                  {addr.is_default ? (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                    </View>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => handleDelete(addr.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={colors.outline} />
                </TouchableOpacity>
              </View>
              <Text style={styles.addrName}>{addr.full_name}</Text>
              <Text style={styles.addrText}>{addr.phone}</Text>
              <Text style={styles.addrText}>
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}
              </Text>
              <Text style={styles.addrText}>
                {addr.city}, {addr.state} – {addr.postal_code}
              </Text>
            </View>
          ))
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
  addToggle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondary,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  formCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    gap: spacing.sm + 2,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  input: {
    height: 48,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.onSurface,
  },
  pinRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  defaultToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  defaultToggleText: {
    fontSize: 14,
    color: colors.onSurface,
  },
  addrCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    gap: 4,
  },
  addrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  addrTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addrLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  defaultBadge: {
    backgroundColor: colors.primaryFixed,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  defaultBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.onPrimaryFixed,
  },
  addrName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.onSurface,
  },
  addrText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
});
