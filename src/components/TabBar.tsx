import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space, type } from '@/lib/theme';
import { DesignIcon, type DesignIconName } from './DesignIcon';
import { FadeEdge } from './FadeEdge';
import { useToastInset } from './Toast';

const icons: Record<string, DesignIconName> = {
  recommend: 'paw-print',
  match: 'users',
  dogs: 'dog',
  profile: 'user',
};
// 탭 이름만 16에서 멈춘다. 더 커지면 네 칸에 들어가지 않는다.
const MAX_SCALE = 16 / type.tab.fontSize;

/** 화면 아래의 네 탭. 이동은 라우터가 맡고 여기서는 모양만 그린다. */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const [height, setHeight] = useState(0);
  useToastInset(height);
  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={styles.bar}
    >
      <FadeEdge />
      <View accessibilityRole="tablist" style={styles.tabs}>
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const label = descriptors[route.key].options.title ?? route.name;
          function press() {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!selected && !event.defaultPrevented)
              navigation.navigate(route.name, route.params);
          }
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={press}
              style={styles.tab}
            >
              <View style={[styles.mark, selected && styles.markSelected]}>
                <DesignIcon
                  name={icons[route.name]}
                  color={selected ? colors.icon : colors.textSub}
                />
              </View>
              <Text
                maxFontSizeMultiplier={MAX_SCALE}
                style={[styles.label, selected && styles.labelSelected]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.background },
  tabs: { flexDirection: 'row', paddingHorizontal: space.m },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
  },
  mark: {
    width: 52,
    height: 28,
    borderRadius: radius.inner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markSelected: { backgroundColor: colors.selected },
  label: { ...type.tab, color: colors.textSub },
  labelSelected: { color: colors.text },
});
