import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { space } from '@/lib/theme';

type Marks = {
  place: (id: string, top: number) => void;
  mark: (id: string, invalid: boolean) => void;
};
const FormContext = createContext<Marks>({ place: () => {}, mark: () => {} });

/** 칸을 모아 두는 화면. attempt가 늘면 잘못된 첫 번째 칸으로 움직인다. */
export function FormScroll({
  attempt,
  children,
}: {
  /** 다음이나 저장을 눌렀지만 넘어가지 못한 횟수 */
  attempt: number;
  children: ReactNode;
}) {
  const scrollRef = useRef<ScrollView>(null);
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
    scrollRef.current?.scrollTo({ y: Math.max(0, first - space.l) });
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
        {children}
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
  content: {
    gap: space.xl,
    paddingTop: space.s,
    paddingHorizontal: space.l,
    paddingBottom: space.xl,
  },
});
