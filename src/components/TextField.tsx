import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, radius, size, space, type, weight } from '@/lib/theme';
import { DesignIcon } from './DesignIcon';
import { FieldMessage } from './FieldMessage';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** 규칙이 있는 칸 아래에 늘 보여 주는 한 줄 */
  help?: string;
  error?: string;
  /** 도움말을 다른 곳에 그릴 때 테두리만 오류 색으로 바꾼다. */
  invalid?: boolean;
  /** 오른쪽 안쪽에 옅게 쓰는 단위 */
  suffix?: string;
  ref?: Ref<TextInput>;
};

export function TextField({
  label,
  help,
  error,
  invalid = false,
  suffix,
  ref,
  onFocus,
  onBlur,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const inputRef = useRef<TextInput>(null);
  useImperativeHandle(ref, () => inputRef.current!);
  const [uncontrolledText, setUncontrolledText] = useState(
    inputProps.defaultValue ?? '',
  );
  const empty = (inputProps.value ?? uncontrolledText).length === 0;
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessible={false}
        onPress={() => inputRef.current?.focus()}
        style={[
          styles.field,
          focused && styles.focused,
          (error || invalid) && styles.invalid,
        ]}
      >
        <View style={styles.line}>
          <TextInput
            ref={inputRef}
            accessibilityLabel={label}
            accessibilityHint={error ?? help ?? placeholder}
            {...inputProps}
            secureTextEntry={secureTextEntry && !revealed}
            placeholder=""
            onChangeText={(text) => {
              if (inputProps.value === undefined) setUncontrolledText(text);
              onChangeText?.(text);
            }}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            style={styles.input}
          />
          {empty && placeholder ? (
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.placeholderLayer}
            >
              <Text style={styles.placeholder}>{placeholder}</Text>
            </View>
          ) : null}
        </View>
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label} ${revealed ? '가리기' : '보기'}`}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => setRevealed((current) => !current)}
            style={styles.eye}
          >
            <DesignIcon name={revealed ? 'eye-off' : 'eye'} />
          </Pressable>
        ) : null}
      </Pressable>
      <FieldMessage help={help} error={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...type.body,
    fontWeight: weight.bold,
    color: colors.text,
    marginBottom: space.m,
  },
  field: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    borderWidth: size.border,
    borderColor: colors.line,
    borderRadius: radius.field,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    paddingHorizontal: space.l,
  },
  focused: { borderColor: colors.icon },
  invalid: { borderColor: colors.danger },
  line: { flex: 1, justifyContent: 'center' },
  placeholderLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
  },
  placeholder: { ...type.body, color: colors.textHint },
  // TextInput의 lineHeight는 iOS에서 글자를 아래로 밀어 쓰지 않는다.
  input: {
    minHeight: size.field - size.border * 2,
    padding: 0,
    fontSize: type.body.fontSize,
    color: colors.text,
  },
  suffix: { ...type.body, color: colors.textSub },
  eye: {
    width: size.touch,
    height: size.touch,
    marginRight: -space.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
