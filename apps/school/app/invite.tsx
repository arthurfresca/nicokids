import { useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SignIn } from '../src/access';

export default function Invitation() {
  const { token: param } = useLocalSearchParams<{ token?: string }>();
  const [token] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return param;
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1)).get('token');
    if (fragment) {
      url.hash = '';
      window.history.replaceState(null, '', url);
    }
    return fragment ?? param;
  });
  return <SignIn token={token} />;
}
