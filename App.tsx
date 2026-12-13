import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { SessionProvider } from './src/context/SessionContext';
import AppNavigator from './src/navigation/AppNavigator';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content"/>
      <AuthProvider>
        <SessionProvider>
          <AppNavigator />
        </SessionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default App;
