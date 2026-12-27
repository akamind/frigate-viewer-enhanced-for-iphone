import {StyleSheet, useColorScheme} from 'react-native';
import {selectAppColorScheme} from '../store/settings';
import {useAppSelector} from '../store/store';
import {useMemo} from 'react';

const defaultColorScheme = 'light';

type ColorName =
  | 'surface'
  | 'muted'
  | 'accentSoft'
  | 'background'
  | 'text'
  | 'link'
  | 'border'
  | 'highlighted'
  | 'disabled'
  | 'overlay'
  | 'error'
  | 'tableColumnHeaderBg'
  | 'tableRowHeaderBg'
  | 'tableCellBg'
  | 'tableText';

type Theme = Record<ColorName, string>;

export const palette = {
  white: 'white',
  black: 'black',
  darkgray: '#222',
  blue: 'blue',
  lightblue: 'lightblue',
};

const lightTheme: Theme = {
  background: '#F1F4F8',
  surface: '#FFFFFF',
  text: '#142236',
  link: '#095CC7',
  muted: '#53657D',
  accentSoft: '#E4F0FF',
  border: '#D5DEE9',
  highlighted: '#E6ECF4',
  disabled: '#687B91',
  overlay: '#081B3466',
  error: '#BC263B',
  tableColumnHeaderBg: '#DCE6F1',
  tableRowHeaderBg: '#EBF0F7',
  tableCellBg: '#FFFFFF',
  tableText: '#142236',
};

const darkTheme: Theme = {
  background: '#0A111C',
  surface: '#141F30',
  text: '#F2F6FB',
  link: '#79BFFF',
  muted: '#A6B8D0',
  accentSoft: '#173A5F',
  border: '#304159',
  highlighted: '#233146',
  disabled: '#91A1B6',
  overlay: '#00000099',
  error: '#FF8996',
  tableColumnHeaderBg: '#293D57',
  tableRowHeaderBg: '#213249',
  tableCellBg: '#141F30',
  tableText: '#F2F6FB',
};

export const useAppColorScheme = () => {
  const colorScheme = useAppSelector(selectAppColorScheme);
  const systemColorScheme = useColorScheme();

  const appColorScheme = useMemo(
    () =>
      colorScheme === 'auto'
        ? systemColorScheme
          ? systemColorScheme
          : defaultColorScheme
        : colorScheme,
    [colorScheme, systemColorScheme],
  );

  return appColorScheme;
};

export const useTheme = () => {
  const colorScheme = useAppColorScheme();
  const palette = useMemo(
    () => (colorScheme === 'light' ? lightTheme : darkTheme),
    [colorScheme],
  );
  return palette;
};

export const useStyles = <T>(
  styles: (helpers: {theme: Theme}) => StyleSheet.NamedStyles<T>,
) => {
  const theme = useTheme();
  const computedStyles = useMemo(
    () => StyleSheet.create(styles({theme})),
    [theme],
  );
  return computedStyles;
};
