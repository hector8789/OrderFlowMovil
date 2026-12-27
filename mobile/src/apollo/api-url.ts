import Constants from 'expo-constants';

/** En desarrollo, el servidor corre en la misma computadora que Metro. */
export function getApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:4000/`;
}
