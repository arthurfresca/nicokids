import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Platform, StyleSheet, Text, View } from 'react-native';
import { fetchServiceStatus, type Service, type ServiceStatus } from '@minha-escolinha/api-client';
import { theme } from '@minha-escolinha/ui';

const labels: Record<ServiceStatus, string> = {
  checking: 'Verificando conexão…',
  available: 'Serviço disponível',
  unavailable: 'Serviço indisponível',
};

export function FeatureStatus({ title, service }: { title: string; service: Service }) {
  const [status, setStatus] = useState<ServiceStatus>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const baseUrl = process.env.EXPO_PUBLIC_API_URL;
    if (Platform.OS !== 'web' && !baseUrl) {
      setStatus('unavailable');
      return;
    }

    void fetchServiceStatus(service, baseUrl, controller.signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result);
    });
    return () => controller.abort();
  }, [service, attempt]);

  return (
    <View style={styles.content}>
      <Stack.Screen options={{ title }} />
      <Text accessibilityLiveRegion="polite" style={styles.status}>{labels[status]}</Text>
      <Button
        title="Verificar novamente"
        disabled={status === 'checking'}
        color={theme.colors.accent}
        onPress={() => {
          setStatus('checking');
          setAttempt((current) => current + 1);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.lg, gap: theme.spacing.md, alignItems: 'flex-start' },
  status: { color: theme.colors.text, fontSize: 18 },
});
