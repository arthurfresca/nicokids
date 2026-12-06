import { Link, Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { brand, theme } from '@minha-escolinha/ui';

const areas = [
  { route: '/management', title: 'Gestão escolar', description: 'Escola, turmas e pessoas' },
  { route: '/communication', title: 'Comunicação', description: 'Mensagens e comunicados' },
  { route: '/agenda', title: 'Agenda Digital', description: 'Registros da rotina infantil' },
] as const;

export default function Home() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: brand }} />
      {areas.map(({ route, title, description }) => (
        <Link key={route} href={route} style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text>{'\n' + description}</Text>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.lg, gap: theme.spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: {
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    color: theme.colors.muted,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius,
  },
  title: { color: theme.colors.text, fontWeight: '700', fontSize: 20 },
});
