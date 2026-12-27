import {useStyles} from '../../helpers/colors';

export const useFormsStyles = () =>
  useStyles(({theme}) => ({
    input: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      backgroundColor: theme.background,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    focused: {borderColor: theme.link},
    inputText: {color: theme.text, fontSize: 16},
  }));
