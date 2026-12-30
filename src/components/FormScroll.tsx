import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, space, type } from '@/lib/theme';

type Marks = {
  place: (id: string, top: number) => void;
  mark: (id: string, invalid: boolean) => void;
};
const FormContext = createContext<Marks>({ place: () => {}, mark: () => {} });

/** 칸을 모아 두는 화면. attempt가 늘면 잘못된 첫 번째 칸으로 움직인다. */
export function FormScroll({
  title,
  attempt,
  children,
}: {
  /** 위쪽 줄에 제목이 있으면 비운다. */
  title?: string;
  /** 다음이나 저장을 눌렀지만 넘어가지 못한 횟수 */
  attempt: number;
  children: ReactNode;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const fieldsTop = useRef(0);
  const tops = useRef(new Map<string, number>());
  const invalid = useRef(new Set<string>());
  const marks = useMemo<Marks>(
    () => ({
      place: (id, top) => tops.current.set(id, top),
      mark: (id, isInvalid) => {
        if (isInvalid) invalid.current.add(id);
        else invalid.current.delete(id);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!attempt || !invalid.current.size) return;
    const first = Math.min(
      ...[...invalid.current].map((id) => tops.current.get(id) ?? 0),
    );
    scrollRef.current?.scrollTo({
      y: Math.max(0, fieldsTop.current + first - space.l),
    });
  }, [attempt]);

  return (
    <FormContext.Provider value={marks}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {title ? (
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        ) : null}
        <View
          onLayout={(event) => {
            fieldsTop.current = event.nativeEvent.layout.y;
          }}
          style={styles.fields}
        >
          {children}
        </View>
      </ScrollView>
    </FormContext.Provider>
  );
}

/** FormScroll 바로 아래에 놓는 한 칸. 잘못됐는지와 자리를 알린다. */
export function FormField({
  invalid,
  children,
}: {
  invalid: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { place, mark } = useContext(FormContext);
  useEffect(() => {
    mark(id, invalid);
    return () => mark(id, false);
  }, [id, invalid, mark]);
  return (
    <View onLayout={(event) => place(id, event.nativeEvent.layout.y)}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, color: colors.text, marginBottom: space.l },
  fields: { gap: space.xl },
  content: {
    paddingTop: space.s,
    paddingHorizontal: space.l,
    paddingBottom: space.xl,
  },
});
