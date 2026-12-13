import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, readableTextOn } from '../../../theme';
import type { Member } from '../../../types/trip';

interface MemberAvatarProps {
  member: Pick<Member, 'displayName' | 'color' | 'photoURL' | 'initials'>;
  size?: number;
  overlap?: boolean;
}

export default function MemberAvatar({ member, size = 28, overlap = false }: MemberAvatarProps) {
  const dimensionStyle = { width: size, height: size, borderRadius: size / 2 };

  if (member.photoURL) {
    return (
      <Image
        source={{ uri: member.photoURL }}
        accessibilityLabel={member.displayName}
        style={[styles.base, dimensionStyle, overlap && styles.overlap]}
      />
    );
  }

  return (
    <View
      style={[styles.base, styles.initialsCircle, dimensionStyle, overlap && styles.overlap, { backgroundColor: member.color }]}
      accessibilityLabel={member.displayName}
    >
      <Text style={[styles.initialsText, { fontSize: Math.round(size * 0.4), color: readableTextOn(member.color) }]}>{member.initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 2,
    borderColor: colors.surface,
  },
  overlap: {
    marginLeft: -10,
  },
  initialsCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: colors.surface,
    fontWeight: '700',
  },
});
