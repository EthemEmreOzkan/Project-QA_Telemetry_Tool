import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { STRINGS } from '../src/config/strings';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    signInSilently: jest.fn().mockResolvedValue({ type: 'noSavedCredentialFound' }),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

test('shows the sign-in screen when there is no saved account', async () => {
  let app!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    app = ReactTestRenderer.create(<App />);
  });

  try {
    expect(JSON.stringify(app.toJSON())).toContain(STRINGS.login.googleSignInButton);
  } finally {
    await ReactTestRenderer.act(async () => {
      app.unmount();
    });
  }
});
