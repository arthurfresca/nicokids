import { useState } from 'react';
import { SchoolAccessScreen } from '../src/components/SchoolAccessScreen';

export default function Invite() {
  const [token] = useState(() => typeof window === 'undefined'
    ? undefined : new URLSearchParams(window.location?.hash.slice(1)).get('token') ?? undefined);
  return <SchoolAccessScreen invitationToken={token} />;
}
