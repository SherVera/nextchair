import { View } from 'react-native';
import { C } from '@/lib/theme';
import { H, T } from './ui';

export function Brand() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' }}>
        <T weight="black" size={24} color="#fff">N</T>
        <View style={{ position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />
      </View>
      <H size={26}>Nextchair</H>
    </View>
  );
}

