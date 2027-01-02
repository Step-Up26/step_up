import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { BrandButton } from '../components/BrandButton';
import { colors, radius, spacing } from '../theme/tokens';
import type { ProfileStackParamList } from '../navigation/types';

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { user, logout } = useAuthStore();
  const resetCart = useCartStore((state) => state.resetLocal);

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out of STEPUP?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          resetCart();
        },
      },
    ]);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.guestWrap}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person-outline" size={30} color={colors.primary} />
          </View>
          <Text style={styles.guestTitle}>Your STEPUP Account</Text>
          <Text style={styles.guestSubtitle}>
            Sign in to manage your shopping bag, saved addresses, wishlist, and order tracking.
          </Text>
          <View style={styles.guestActions}>
            <BrandButton label="Sign In" onPress={() => navigation.navigate('Login')} />
            <BrandButton
              label="Create Account"
              variant="outline"
              onPress={() => navigation.navigate('Register')}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const initials = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'S';

  const menuItems: Array<{
    label: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
  }> = [
    {
      label: 'My Orders',
      subtitle: 'History, tracking & returns',
      icon: 'receipt-outline',
      onPress: () => navigation.navigate('Orders'),
    },
    {
      label: 'Wishlist',
      subtitle: 'Saved footwear',
      icon: 'heart-outline',
      onPress: () => navigation.navigate('Wishlist'),
    },
    {
      label: 'Saved Addresses',
      subtitle: 'Manage delivery locations',
      icon: 'location-outline',
      onPress: () => navigation.navigate('Addresses'),
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.pageTitle}>Account</Text>

        <View style={styles.profileCard}>
          <View style={styles.initialsCircle}>
            <Text style={styles.initialsText}>{initials}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.fullName}>
              {user.first_name} {user.last_name}
            </Text>
            <Text style={styles.email}>{user.email}</Text>
            {user.phone ? <Text style={styles.phone}>{user.phone}</Text> : null}
          </View>
        </View>

        <View style={styles.menuCard}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuRow, idx < menuItems.length - 1 && styles.menuBorder]}
              onPress={item.onPress}
              activeOpacity={0.75}
            >
              <View style={styles.menuIconWrap}>
                <Ionicons name={item.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        <BrandButton label="Sign Out" variant="danger" onPress={handleLogout} />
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
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  guestWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  guestTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  guestSubtitle: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: spacing.xs + 2,
    maxWidth: 300,
  },
  guestActions: {
    width: '100%',
    gap: spacing.sm + 4,
    marginTop: spacing.lg,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
  },
  initialsCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  profileInfo: {
    flex: 1,
  },
  fullName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.onSurface,
  },
  email: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  phone: {
    fontSize: 13,
    color: colors.outline,
    marginTop: 2,
  },
  menuCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    padding: spacing.md,
  },
  menuBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.onSurface,
  },
  menuSubtitle: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
});
