import {useEffect} from 'react';
import {Navigation, OptionsTopBarButton} from 'react-native-navigation';
import {logDiagnostic} from '../../helpers/diagnostics';

export type MenuId =
  | 'camerasList'
  | 'cameraEvents'
  | 'retained'
  | 'storage'
  | 'system'
  | 'diagnostics'
  | 'logs'
  | 'settings'
  | 'author'
  | 'report';

export const useSelectedMenuItem = (current?: MenuId) => {
  useEffect(() => {
    Navigation.updateProps('Menu', {
      current,
    });
  }, [current]);
};

export const useMenu = (componentId: string, current?: MenuId) => {
  useSelectedMenuItem(current);
  useEffect(() => {
    if (current) logDiagnostic('menu.' + current);
  }, [componentId, current]);
};

export const menuButton: OptionsTopBarButton = {
  id: 'menu',
  component: {
    name: 'TopBarButton',
    passProps: {
      icon: 'menu',
      onPress: () => {
        Navigation.mergeOptions('Menu', {
          sideMenu: {
            left: {
              visible: true,
            },
          },
        });
      },
    },
  },
};
