import {
  createContext,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToastInset } from '@/components/Toast';
import { colors, radius, space } from '@/lib/theme';

const FocusContext = createContext<(top: number) => void>(() => {});

/**
 * 위쪽은 폭을 채우는 사진, 아래쪽은 사진 위로 겹쳐 올라온 판이다.
 * 공간이 부족하면 사진이 먼저 줄고, 그래도 모자라면 판 안에서 움직인다.
 */
export function PhotoPanel({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  // 아래에 고정한 것이 없어 짧은 알림은 홈 막대 위에 뜬다.
  useToastInset(bottom);
  const scrollRef = useRef<ScrollView>(null);
  const focusedTop = useRef(0);
  const rememberFocus = useMemo(
    () => (top: number) => {
      focusedTop.current = top;
    },
    [],
  );
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="산책 중인 강아지 사진"
        style={styles.cover}
      >
        <Image
          source={require('../../../../assets/images/login-dog.png')}
          resizeMode="cover"
          style={styles.photo}
        />
      </View>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        // 키보드가 올라와 판이 줄면 쓰고 있는 칸이 보이게 움직인다.
        onLayout={() => scrollRef.current?.scrollTo({ y: focusedTop.current })}
        style={styles.panel}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(bottom, space.l) },
        ]}
      >
        <FocusContext.Provider value={rememberFocus}>
          {children}
        </FocusContext.Provider>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** PhotoPanel 바로 아래에 놓는 입력칸 자리. 쓰기 시작하면 자리를 기억해 둔다. */
export function PanelField({ children }: { children: ReactNode }) {
  const rememberFocus = useContext(FocusContext);
  const top = useRef(0);
  return (
    <View
      onLayout={(event) => {
        top.current = event.nativeEvent.layout.y;
      }}
      onFocus={() => rememberFocus(Math.max(0, top.current - space.l))}
      onBlur={() => rememberFocus(0)}
      style={styles.field}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  cover: {
    flexGrow: 1,
    // 판보다 훨씬 잘 줄어 최소 높이까지는 사진만 줄어든다.
    flexShrink: 100,
    flexBasis: 300,
    minHeight: 150,
    backgroundColor: colors.placeholder,
  },
  photo: { position: 'absolute', width: '100%', height: '100%' },
  panel: {
    flexGrow: 0,
    flexShrink: 1,
    marginTop: -radius.card,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderCurve: 'continuous',
  },
  content: { paddingTop: space.xl, paddingHorizontal: space.l },
  field: { marginBottom: space.l },
});
