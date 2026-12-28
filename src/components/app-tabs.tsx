import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { useAppTheme } from '@/contexts/ThemeContext';

export default function AppTabs() {
  const { palette } = useAppTheme();

  return (
    <NativeTabs
      backgroundColor={palette.surface}
      indicatorColor={palette.goldSoft}
      labelStyle={{ selected: { color: palette.goldDeep } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Katalog</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
