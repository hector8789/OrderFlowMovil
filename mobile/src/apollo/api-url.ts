import Constants from 'expo-constants';

const configured = process.env.EXPO_PUBLIC_API_URL || null;
let chosen: string | null = null;

/** Si la app se compiló con una dirección fija, quien la usa no tiene que elegirla. */
export const isApiUrlFixed = configured !== null;

export function getApiUrl(): string {
  if (configured) return configured;
  if (chosen) return chosen;
  // En desarrollo, el servidor corre en la misma computadora que Metro.
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:4000`;
}

export function setApiUrl(url: string | null): void {
  chosen = url;
}
