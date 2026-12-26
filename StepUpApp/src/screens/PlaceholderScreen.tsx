import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '../components/ScreenHeader';
import { EmptyState } from '../components/EmptyState';
import { colors } from '../theme/tokens';

interface PlaceholderScreenProps {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export function PlaceholderScreen({ title, description, icon }: PlaceholderScreenProps) {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={['top']}>
      <ScreenHeader
        title={title}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <EmptyState icon={icon} title={title} description={description} />
    </SafeAreaView>
  );
}
