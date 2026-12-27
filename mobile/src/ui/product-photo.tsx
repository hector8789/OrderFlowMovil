import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { resolveImageUrl } from '@/media/product-images';
import { colors, radius } from './theme';

interface Props {
  imageUrl: string | null | undefined;
  size: number;
}

/** Decorativa: el nombre del producto siempre está escrito al lado. */
export function ProductPhoto({ imageUrl, size }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const box = { width: size, height: size };

  if (!imageUrl || imageUrl === failedUrl) {
    return (
      <View style={[styles.photo, styles.placeholder, box]}>
        <Ionicons name="cube-outline" size={size * 0.45} color={colors.textMuted} />
      </View>
    );
  }
  return (
    <Image
      accessible={false}
      cachePolicy="disk"
      contentFit="cover"
      onError={() => setFailedUrl(imageUrl)}
      recyclingKey={imageUrl}
      source={resolveImageUrl(imageUrl)}
      style={[styles.photo, box]}
    />
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: radius.sm, backgroundColor: colors.background },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
