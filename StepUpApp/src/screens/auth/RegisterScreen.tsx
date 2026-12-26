import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScreenHeader } from '../../components/ScreenHeader';
import { BrandButton } from '../../components/BrandButton';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { isStrongPassword } from '../../lib/formatters';
import { getApiErrorMessage } from '../../lib/api';
import { colors, radius, spacing } from '../../theme/tokens';
import type { ProfileStackParamList } from '../../navigation/types';

export function RegisterScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { sendOtp, resendOtp, verifyOtp, register, isLoading } = useAuthStore();
  const fetchCart = useCartStore((state) => state.fetchCart);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otpChannel, setOtpChannel] = useState<'email' | 'mobile'>('email');
  const [otpRequestId, setOtpRequestId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verificationTicket, setVerificationTicket] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const resetVerification = () => {
    setOtpRequestId('');
    setOtpCode('');
    setVerificationTicket('');
  };

  const handleSendOtp = async () => {
    const identifier = otpChannel === 'email' ? email.trim() : phone.trim();
    if (!identifier) {
      Alert.alert(
        'Missing contact',
        otpChannel === 'email'
          ? 'Enter your email address first.'
          : 'Enter your 10-digit Indian mobile number first.'
      );
      return;
    }
    if (otpChannel === 'mobile' && !/^[6-9]\d{9}$/.test(phone.trim())) {
      Alert.alert('Invalid mobile number', 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setOtpBusy(true);
    try {
      if (otpRequestId) {
        await resendOtp(otpRequestId);
        Alert.alert('OTP resent', 'A new verification code has been sent.');
      } else {
        const res = await sendOtp(identifier, 'register');
        setOtpRequestId(res.request_id);
        setVerificationTicket('');
        Alert.alert('OTP sent', 'Enter the verification code below.');
      }
    } catch (error) {
      Alert.alert('Could not send OTP', getApiErrorMessage(error));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpRequestId || !/^\d{4,8}$/.test(otpCode.trim())) {
      Alert.alert('Invalid OTP', 'Enter the 4 to 8 digit numeric OTP.');
      return;
    }
    setOtpBusy(true);
    try {
      const verified = await verifyOtp(otpRequestId, otpCode);
      setVerificationTicket(verified.verification_ticket);
      Alert.alert('Verified', 'Your contact is verified. You can now create your account.');
    } catch (error) {
      Alert.alert('Verification failed', getApiErrorMessage(error));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert('Missing details', 'First name, last name, and email are required.');
      return;
    }
    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim())) {
      Alert.alert('Invalid mobile number', 'Enter exactly 10 digits for an Indian mobile number.');
      return;
    }
    if (!isStrongPassword(password)) {
      Alert.alert(
        'Weak password',
        'Use 10–72 characters with uppercase, lowercase, a number, and a symbol (no spaces).'
      );
      return;
    }
    if (!verificationTicket) {
      Alert.alert('Verification required', 'Verify your email or mobile number with OTP first.');
      return;
    }
    try {
      await register({
        first_name: firstName,
        last_name: lastName,
        email,
        phone: phone.trim() || undefined,
        password,
        verification_ticket: verificationTicket,
      });
      fetchCart().catch(() => undefined);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Registration failed', getApiErrorMessage(error));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Create Account" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Join STEPUP</Text>
          <Text style={styles.subheading}>
            Backend registration requires OTP verification and a strong 10+ character password.
          </Text>

          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>First name *</Text>
              <TextInput
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor={colors.outline}
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Last name *</Text>
              <TextInput
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor={colors.outline}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email address *</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (otpChannel === 'email') resetVerification();
              }}
              placeholder="name@example.com"
              placeholderTextColor={colors.outline}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mobile number (optional unless verifying via SMS)</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={(value) => {
                setPhone(value.replace(/\D/g, '').slice(0, 10));
                if (otpChannel === 'mobile') resetVerification();
              }}
              placeholder="10-digit Indian mobile"
              placeholderTextColor={colors.outline}
              keyboardType="number-pad"
              maxLength={10}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password *</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="10+ chars, upper, lower, digit, symbol"
              placeholderTextColor={colors.outline}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.otpCard}>
            <Text style={styles.otpTitle}>Verify contact with OTP</Text>
            <View style={styles.channelRow}>
              <TouchableOpacity
                style={[styles.chip, otpChannel === 'email' && styles.chipActive]}
                onPress={() => {
                  setOtpChannel('email');
                  resetVerification();
                }}
              >
                <Text style={[styles.chipText, otpChannel === 'email' && styles.chipTextActive]}>
                  Email OTP
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, otpChannel === 'mobile' && styles.chipActive]}
                onPress={() => {
                  setOtpChannel('mobile');
                  resetVerification();
                }}
              >
                <Text style={[styles.chipText, otpChannel === 'mobile' && styles.chipTextActive]}>
                  Mobile OTP
                </Text>
              </TouchableOpacity>
            </View>

            {verificationTicket ? (
              <Text style={styles.verifiedText}>Contact verified ✓</Text>
            ) : (
              <>
                <BrandButton
                  label={otpRequestId ? 'Resend OTP' : 'Send OTP'}
                  variant="outline"
                  onPress={handleSendOtp}
                  loading={otpBusy && !otpRequestId}
                />
                {otpRequestId ? (
                  <View style={styles.verifyRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={otpCode}
                      onChangeText={(value) => setOtpCode(value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="Enter OTP"
                      placeholderTextColor={colors.outline}
                      keyboardType="number-pad"
                      maxLength={8}
                    />
                    <BrandButton
                      label="Verify"
                      onPress={handleVerifyOtp}
                      loading={otpBusy}
                      style={{ minWidth: 110 }}
                    />
                  </View>
                ) : null}
              </>
            )}
          </View>

          <BrandButton
            label="Create Account"
            onPress={handleRegister}
            loading={isLoading}
          />

          <TouchableOpacity
            style={styles.footerLink}
            onPress={() => navigation.replace('Login')}
          >
            <Text style={styles.footerText}>
              Already have an account? <Text style={styles.link}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },
  subheading: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
  },
  field: {
    gap: spacing.xs + 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  input: {
    height: 48,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.onSurface,
  },
  otpCard: {
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    gap: spacing.sm + 4,
  },
  otpTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  channelRow: {
    flexDirection: 'row',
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
  verifyRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  verifiedText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.success,
  },
  footerLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  footerText: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
  },
  link: {
    fontWeight: '600',
    color: colors.secondary,
  },
});
