import { View, Pressable } from 'react-native';
import { Home, Users, Settings } from 'lucide-react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

const TAB_ICONS = [Home, Users, Settings] as const;

export function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  return (
    <View
      className="absolute bottom-[27px] self-center"
      style={{ alignItems: 'center' }}
    >
      <View
        className="flex-row items-center gap-[8px] rounded-[50px] p-[10px] overflow-hidden"
        style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const Icon = TAB_ICONS[index];

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              className={`size-[34px] rounded-full items-center justify-center ${
                isFocused ? 'bg-[#FDFDFD]' : ''
              }`}
            >
              <Icon
                size={18}
                color={isFocused ? '#000000' : '#A4A7AE'}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
