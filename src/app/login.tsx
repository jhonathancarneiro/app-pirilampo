import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { GraduationCap } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, Field, PrimaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { getApiBaseUrl } from '@/services/api';
import { isNeonAuthProvider } from '@/lib/auth-provider';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function LoginScreen() {
  const { colors } = useAppTheme();
  const { login } = useAppState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Informe o e-mail cadastrado na escola e a senha.');
      return;
    }
    if (!email.includes('@')) {
      setError('Digite um e-mail válido.');
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22, gap: 24 }}>
          <View style={{ alignItems: 'center' }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              <GraduationCap color={colors.primaryForeground} size={30} />
            </View>
            <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.4 }}>
              PIRILAMPO
            </Text>
            <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '800', marginTop: 4 }}>Bem-vindo de volta</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 13.5, marginTop: 6, textAlign: 'center', lineHeight: 20 }}>
              Entre com a conta da escola. O aplicativo abre no Modo Pais ou no Modo Equipe, conforme o seu vínculo.
            </Text>
          </View>

          <Card style={{ padding: 20 }}>
            <Field
              label="E-mail cadastrado"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              placeholder="seu@email.com"
            />
            <View>
              <Field
                label="Senha"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                placeholder="Sua senha"
              />
              <Pressable onPress={() => setShowPassword((value) => !value)} style={{ position: 'absolute', right: 14, top: 34 }}>
                <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 12 }}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
              </Pressable>
            </View>
            {error ? <Text style={{ color: colors.destructive, marginBottom: 12, fontSize: 13 }}>{error}</Text> : null}
            <PrimaryButton label="Entrar no aplicativo" onPress={submit} loading={loading} />
            {isNeonAuthProvider() ? (
              <Text style={{ color: colors.mutedForeground, fontSize: 12.5, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>
                Primeiro acesso depois da atualização? Crie uma nova senha.
              </Text>
            ) : null}
            <Text style={{ color: colors.mutedForeground, fontSize: 12.5, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>
              Se você é responsável, use o link do convite recebido por e-mail. A escola envia esse convite; o responsável não cria a conta sozinho.
            </Text>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${getApiBaseUrl()}/forgot-password`)}
              style={{ alignItems: 'center', marginTop: 14 }}
            >
              <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>
                {isNeonAuthProvider() ? 'Redefinir senha' : 'Esqueci minha senha'}
              </Text>
            </Pressable>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
