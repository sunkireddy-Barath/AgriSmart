import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity, AccessibilityRole } from 'react-native';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  elevation?: 'none' | 'low' | 'medium' | 'high';
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
}

export default function Card({
  children,
  style,
  elevation = 'low',
  onPress,
  accessibilityLabel,
  accessibilityRole,
}: CardProps) {
  const elevationStyle = styles[`elevation_${elevation}`] || styles.elevation_low;

  const content = (
    <View
      style={[styles.card, elevationStyle, style]}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole || (onPress ? 'button' : undefined)}
    >
      {children}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={styles.touchable}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#071837',
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#11324a',
  },
  touchable: {
    // Ensures touch area matches card
  },
  elevation_none: {
    elevation: 0,
    shadowOpacity: 0,
  },
  elevation_low: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  elevation_medium: {
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  elevation_high: {
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
});
