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
import { getApiErrorMessage } from '../../lib/api';
import { colors, radius, spacing } from '../../theme/tokens';
import type { ProfileStackParamList } from '../../navigation/types';

export function LoginScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { login, sendOtp, resendOtp, verifyOtp, loginWithOtpTicket, isLoading } = useAuthStore();
  const fetchCart = useCartStore((state) => state.fetchCart);

  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpRequestId, setOtpRequestId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const handlePasswordLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing details', 'Enter both your email address and password.');
      return;
    }
    try {
      await login(email, password);
      fetchCart().catch(() => undefined);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Sign-in failed', getApiErrorMessage(error, 'Unable to sign in.'));
    }
  };

  const handleSendOtp = async () => {
    if (!otpIdentifier.trim()) {
      Alert.alert('Missing contact', 'Enter your registered email address or 10-digit mobile number.');
      return;
    }
    setOtpBusy(true);
    try {
      if (otpRequestId) {
        await resendOtp(otpRequestId);
        Alert.alert('OTP resent', 'Please check your email or phone for the new code.');
      } else {
        const result = await sendOtp(otpIdentifier, 'login');
        setOtpRequestId(result.request_id);
        Alert.alert('OTP sent', 'Enter the verification code to continue.');
      }
    } catch (error) {
      Alert.alert('Could not send OTP', getApiErrorMessage(error));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtpLogin = async () => {
    if (!/^\d{4,8}$/.test(otpCode.trim())) {
      Alert.alert('Invalid OTP', 'Enter the 4 to 8 digit numeric OTP.');
      return;
    }
    setOtpBusy(true);
    try {
      const verified = await verifyOtp(otpRequestId, otpCode);
      await loginWithOtpTicket(verified.verification_ticket);
      fetchCart().catch(() => undefined);
      navigation.goBack();
    } catch (error) {
      Alert.alert('OTP sign-in failed', getApiErrorMessage(error));
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Sign In" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Welcome back to STEPUP</Text>
          <Text style={styles.subheading}>
            Sign in with your password or a one-time verification code.
          </Text>

          <View style={styles.segmented}>
            <TouchableOpacity
              style={[styles.segment, mode === 'password' && styles.segmentActive]}
              onPress={() => setMode('password')}
            >
              <Text style={[styles.segmentText, mode === 'password' && styles.segmentTextActive]}>
                Password
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segment, mode === 'otp' && styles.segmentActive]}
              onPress={() => setMode('otp')}
            >
              <Text style={[styles.segmentText, mode === 'otp' && styles.segmentTextActive]}>
                One-Time OTP
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'password' ? (
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={styles.label}>Email address</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@example.com"
                  placeholderTextColor={colors.outline}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Password</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                    <Text style={styles.link}>Forgot password?</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.passwordWrap}>
                  <TextInput
                    style={[styles.input, styles.passwordInput]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    placeholderTextColor={colors.outline}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.toggleBtn}
                  >
                    <Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <BrandButton label="Sign In" onPress={handlePasswordLogin} loading={isLoading} />
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={styles.label}>Email or 10-digit Indian mobile</Text>
                <TextInput
                  style={styles.input}
                  value={otpIdentifier}
                  onChangeText={(value) => {
                    setOtpIdentifier(value);
                    setOtpRequestId('');
                    setOtpCode('');
                  }}
                  placeholder="9876543210 or name@example.com"
                  placeholderTextColor={colors.outline}
                  autoCapitalize="none"
                />
              </View>

              <BrandButton
                label={otpRequestId ? 'Resend OTP' : 'Send OTP'}
                variant={otpRequestId ? 'outline' : 'primary'}
                onPress={handleSendOtp}
                loading={otpBusy && !otpRequestId}
              />

              {otpRequestId ? (
                <View style={styles.field}>
                  <Text style={styles.label}>Enter OTP</Text>
                  <TextInput
                    style={styles.input}
                    value={otpCode}
                    onChangeText={(value) => setOtpCode(value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="6-digit code"
                    placeholderTextColor={colors.outline}
                    keyboardType="number-pad"
                    maxLength={8}
                  />
                  <BrandButton
                    label="Verify & Sign In"
                    onPress={handleVerifyOtpLogin}
                    loading={otpBusy || isLoading}
                    style={{ marginTop: spacing.sm }}
                  />
                </View>
              ) : null}
            </View>
          )}

          <TouchableOpacity
            style={styles.footerLink}
            onPress={() => navigation.replace('Register')}
          >
            <Text style={styles.footerText}>
              New to STEPUP? <Text style={styles.link}>Create an account</Text>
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
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainer,
    borderRadius: radius.pill,
    padding: 4,
    marginTop: spacing.xs,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: colors.surfaceLowest,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  segmentTextActive: {
    color: colors.primary,
  },
  form: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  field: {
    gap: spacing.xs + 2,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.onSurface,
  },
  input: {
    height: 50,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.onSurface,
  },
  passwordWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 64,
  },
  toggleBtn: {
    position: 'absolute',
    right: spacing.md,
    paddingVertical: 6,
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondary,
  },
  footerLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  footerText: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
  },
});
