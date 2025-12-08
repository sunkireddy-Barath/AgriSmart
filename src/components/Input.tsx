import React, { forwardRef, useState } from 'react';
import { TextInput, Text, View, StyleSheet, TextInputProps, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  maxLength?: number;
  showCharacterCount?: boolean;
  containerStyle?: ViewStyle;
  leftIcon?: string;
  rightIcon?: string;
  success?: boolean;
}

const Input = forwardRef<TextInput, InputProps>(({
  label,
  error,
  helperText,
  maxLength,
  showCharacterCount = false,
  containerStyle,
  leftIcon,
  rightIcon,
  success = false,
  ...props
}, ref) => {
  const { style, value, ...rest } = props as any;
  const [isFocused, setIsFocused] = useState(false);

  const characterCount = value?.length || 0;
  const hasError = !!error;
  const showCounter = showCharacterCount && maxLength;

  const getBorderColor = () => {
    if (hasError) return '#ef4444';
    if (success) return '#22c55e';
    if (isFocused) return '#3b82f6';
    return '#11324a';
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text
          style={styles.label}
          accessibilityRole="text"
        >
          {label}
        </Text>
      )}

      <View style={[
        styles.inputContainer,
        { borderColor: getBorderColor() },
        isFocused && styles.inputFocused,
      ]}>
        {leftIcon && (
          <Ionicons
            name={leftIcon as any}
            size={20}
            color={hasError ? '#ef4444' : '#9aa9b8'}
            style={styles.leftIcon}
          />
        )}

        <TextInput
          ref={ref}
          style={[
            styles.input,
            leftIcon && styles.inputWithLeftIcon,
            rightIcon && styles.inputWithRightIcon,
            style
          ]}
          placeholderTextColor="#6b7280"
          selectionColor="#3b82f6"
          value={value}
          maxLength={maxLength}
          onFocus={(e) => {
            setIsFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            props.onBlur?.(e);
          }}
          accessibilityLabel={label}
          accessibilityHint={helperText}
          {...rest}
        />

        {rightIcon && !success && !hasError && (
          <Ionicons
            name={rightIcon as any}
            size={20}
            color="#9aa9b8"
            style={styles.rightIcon}
          />
        )}

        {success && (
          <Ionicons
            name="checkmark-circle"
            size={20}
            color="#22c55e"
            style={styles.rightIcon}
          />
        )}

        {hasError && (
          <Ionicons
            name="alert-circle"
            size={20}
            color="#ef4444"
            style={styles.rightIcon}
          />
        )}
      </View>

      <View style={styles.bottomRow}>
        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : helperText ? (
          <Text style={styles.helperText}>{helperText}</Text>
        ) : (
          <View />
        )}

        {showCounter && (
          <Text style={[
            styles.charCount,
            characterCount === maxLength && styles.charCountMax
          ]}>
            {characterCount}/{maxLength}
          </Text>
        )}
      </View>
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e6f7ff',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    backgroundColor: '#071837',
  },
  inputFocused: {
    borderWidth: 2,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#e6f7ff',
  },
  inputWithLeftIcon: {
    paddingLeft: 8,
  },
  inputWithRightIcon: {
    paddingRight: 8,
  },
  leftIcon: {
    marginLeft: 14,
  },
  rightIcon: {
    marginRight: 14,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    minHeight: 18,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    flex: 1,
  },
  helperText: {
    color: '#9aa9b8',
    fontSize: 12,
    flex: 1,
  },
  charCount: {
    color: '#9aa9b8',
    fontSize: 12,
  },
  charCountMax: {
    color: '#f59e0b',
  },
});
