import React, { useMemo } from 'react';
import { StatusBar } from 'react-native';
import {
  DefaultTheme,
  NavigationContainer,
  Theme as NavTheme,
} from '@react-navigation/native';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { useTheme } from '../theme/ThemeContext';
import CookScreen from '../screens/CookScreen';
import FridgeScreen from '../screens/FridgeScreen';
import SavedScreen from '../screens/SavedScreen';
import TabBar from './TabBar';
import type { RootTabParamList } from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

export default function RootNavigator() {
  const { tokens, isDark } = useTheme();
  const navTheme = useMemo<NavTheme>(
    () => ({
      ...DefaultTheme,
      dark: isDark,
      colors: {
        ...DefaultTheme.colors,
        background: tokens.background,
        card: tokens.tabBarBackground,
        text: tokens.primaryText,
        border: tokens.separator,
        primary: tokens.primaryAction,
      },
    }),
    [tokens, isDark],
  );
  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <Tab.Navigator
        initialRouteName="Fridge"
        tabBar={renderTabBar}
        screenOptions={{ headerShown: false }}
      >
        <Tab.Screen name="Fridge" component={FridgeScreen} />
        <Tab.Screen name="Cook" component={CookScreen} />
        <Tab.Screen name="Saved" component={SavedScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
