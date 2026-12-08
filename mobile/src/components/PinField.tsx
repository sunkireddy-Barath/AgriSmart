import { Field } from '@/components/ui';

export const PIN_LENGTH = 4;

/** A hidden 4-digit PIN with the number pad. */
export function PinField({ label, value, onChange, autoFocus }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <Field
      label={label}
      value={value}
      onChangeText={(next) => onChange(next.replace(/\D/g, '').slice(0, PIN_LENGTH))}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={PIN_LENGTH}
      autoFocus={autoFocus}
      style={{ fontSize: 30, letterSpacing: 14, textAlign: 'center' }}
    />
  );
}
