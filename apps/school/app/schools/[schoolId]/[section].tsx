import { useLocalSearchParams } from 'expo-router';
import { SchoolRoute } from '../../../src/workspace';

export default function Section() {
  const params = useLocalSearchParams<{ schoolId?: string; section?: string; role?: string; create?: string }>();
  return <SchoolRoute {...params} />;
}
