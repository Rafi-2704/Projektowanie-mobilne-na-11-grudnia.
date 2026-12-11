import { Redirect } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, Screen } from '../src/components/ui/EventScoutUI';
import { PASSWORD_MIN_LENGTH } from '../src/domain/utils/authValidation';
import { useAuthStore } from '../src/store/useAuthStore';

type Mode = 'login' | 'register';

export default function LoginScreen() {
  const { status, login, register } = useAuthStore();
  const [mode, setMode] = useState<Mode>('login');
  const [userLogin, setUserLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') {
    return <Redirect href="/" />;
  }

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      // bcrypt runs here (about 1 s on a phone), hence the spinner.
      if (mode === 'login') {
        await login(userLogin, password);
      } else {
        await register(userLogin, password);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Coś poszło nie tak. Spróbuj ponownie.');
    } finally {
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <Screen>
      <KeyboardAvoidingView
        style={s.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Text style={s.logo}>🧭</Text>
        <Text style={s.eyebrow}>EVENTSCOUT · CITYQUEST</Text>
        <Text style={s.title}>{isLogin ? 'Zaloguj się' : 'Załóż konto'}</Text>
        <Text style={s.subtitle}>
          {isLogin ? 'Twoje odkrycia i XP czekają.' : 'Konto jest zapisane tylko na tym telefonie.'}
        </Text>

        <TextInput
          value={userLogin}
          onChangeText={setUserLogin}
          placeholder="Login"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          style={s.input}
          editable={!busy}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder={isLogin ? 'Hasło' : `Hasło (min. ${PASSWORD_MIN_LENGTH} znaków)`}
          placeholderTextColor={colors.muted}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={isLogin ? 'password' : 'new-password'}
          style={s.input}
          editable={!busy}
          onSubmitEditing={() => void submit()}
        />

        {error ? <Text style={s.error}>{error}</Text> : null}

        <Pressable
          style={[s.primary, busy && s.disabled]}
          disabled={busy || userLogin.trim() === '' || password === ''}
          onPress={() => void submit()}
        >
          {busy ? (
            <ActivityIndicator color="#092016" />
          ) : (
            <Text style={s.primaryText}>{isLogin ? 'Zaloguj' : 'Zarejestruj'}</Text>
          )}
        </Pressable>

        <Pressable
          style={s.switch}
          disabled={busy}
          onPress={() => {
            setMode(isLogin ? 'register' : 'login');
            setError(null);
          }}
        >
          <Text style={s.switchText}>
            {isLogin ? 'Nie masz konta? Zarejestruj się' : 'Masz już konto? Zaloguj się'}
          </Text>
        </Pressable>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  logo: { fontSize: 46, textAlign: 'center' },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    color: colors.green,
    textAlign: 'center',
    marginTop: 14,
  },
  title: {
    fontSize: 29,
    fontWeight: '900',
    color: colors.text,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 26,
  },
  input: {
    backgroundColor: colors.panel,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    color: colors.text,
    fontSize: 15,
    marginBottom: 12,
  },
  error: { color: '#FCA5A5', fontSize: 13, marginBottom: 12 },
  primary: {
    backgroundColor: colors.green,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  disabled: { opacity: 0.55 },
  primaryText: { color: '#092016', fontSize: 15, fontWeight: '900' },
  switch: { paddingVertical: 16, alignItems: 'center' },
  switchText: { color: colors.green, fontSize: 13, fontWeight: '700' },
});
