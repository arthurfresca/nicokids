import { Stack } from 'expo-router';
import { theme } from '@minha-escolinha/ui';

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: theme.colors.text,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
