import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ScreenHeader } from '../../components/ScreenHeader';
import { BrandButton } from '../../components/BrandButton';
import { useAuthStore } from '../../store/authStore';
import { getApiErrorMessage } from '../../lib/api';
import { colors, radius, spacing } from '../../theme/tokens';

export function ForgotPasswordScreen() {
  const navigation = useNavigation();
  const forgotPassword = useAuthStore((state) => state.forgotPassword);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) {
      Alert.alert('Missing email', 'Enter the email address associated with your account.');
      return;
    }
    setBusy(true);
    try {
      const message = await forgotPassword(email);
      Alert.alert('Check your email', message);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Request failed', getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Reset Password" onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        <Text style={styles.description}>
          Enter your registered email address and we will send a password reset link if an account exists.
        </Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          placeholderTextColor={colors.outline}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <BrandButton label="Send Reset Link" onPress={handleSubmit} loading={busy} />
      </View>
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
  description: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    lineHeight: 20,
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
});
