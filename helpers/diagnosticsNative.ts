import {AppState} from 'react-native';
import RNFetchBlob from 'rn-fetch-blob';
import {flushDiagnostics, logDiagnostic, startDiagnostics} from './diagnostics';

export function registerDiagnostics() {
  const fs = RNFetchBlob.fs;
  const path = fs.dirs.CacheDir + '/frigate-diagnostics.json';
  void startDiagnostics({
    read: () => fs.readFile(path, 'utf8'),
    write: contents => fs.writeFile(path, contents, 'utf8'),
  });
  logDiagnostic('app.start');
  AppState.addEventListener('change', state => {
    if (state === 'background') void flushDiagnostics();
  });
  AppState.addEventListener('memoryWarning', () =>
    logDiagnostic('app.memory.warning', {}, 'warn'),
  );
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, fatal) => {
    logDiagnostic(
      fatal ? 'app.javascript.fatal' : 'app.javascript.error',
      {},
      'error',
    );
    void flushDiagnostics();
    previous(error, fatal);
  });
}
