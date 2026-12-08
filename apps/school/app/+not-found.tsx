import { useRouter } from 'expo-router';
import { Text } from 'react-native';
import { AccessFrame } from '../src/access';
import { useAccount } from '../src/session';
import { Button, ui } from '../src/ui';

export default function NotFound() {
  const router = useRouter();
  const { t } = useAccount();
  return <AccessFrame><Text accessibilityRole="header" style={ui.title}>{t('unknownRoute')}</Text>
    <Button label={t('back')} onPress={() => router.replace('/')} /></AccessFrame>;
}
