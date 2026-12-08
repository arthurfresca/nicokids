import { useLocalSearchParams } from 'expo-router';
import { SchoolRoute } from '../../../src/workspace';

export default function Section() {
  const { schoolId, section } = useLocalSearchParams<{ schoolId?: string; section?: string }>();
  return <SchoolRoute schoolId={schoolId} section={section} />;
}
