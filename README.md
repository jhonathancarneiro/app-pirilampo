# Pirilampo Família — app mobile dos pais

Aplicativo **React Native + Expo + TypeScript** (Expo Router) para responsáveis acompanharem o dia a dia escolar, comunicados, boletim e mensalidades. Um único app **multi-escola** para iOS e Android, com a identidade visual **v3.0** (Manhã Escolar e Noite Acolhedora).

## Pré-requisitos

- Node.js 20+
- npm
- Expo Go no celular, ou emulador Android / simulador iOS

## Configuração

1. Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

2. Confira a URL da API (já aponta para produção):

```env
EXPO_PUBLIC_API_URL=https://edufinance-five.vercel.app
```

3. O login tenta `POST /api/auth/login`. Enquanto o backend autenticar pelo Supabase Auth, preencha também as variáveis **públicas**:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Nunca coloque service role, senhas ou tokens reais no repositório. O arquivo `.env` está no `.gitignore`.

## Como rodar

```bash
npm install
npx expo start
```

Depois:

- leia o QR Code no **Expo Go**
- pressione `a` para o **Android Emulator**
- pressione `i` para o **iOS Simulator** (macOS)
- pressione `w` para a versão web de apoio

## Qualidade

```bash
npm test
npm run typecheck
npm run lint
```

## Estrutura

```text
src/app/                 # rotas Expo Router (login + abas)
src/app/(tabs)/          # Início, Agenda, Mensagens, Financeiro, Perfil
src/theme/tokens.ts      # design system v3.0 (cores, 12 badges, tipografia)
src/services/api.ts      # cliente HTTP tipado (Bearer + x-organization-id)
src/services/session.ts  # JWT, escola e filho no armazenamento seguro
src/lib/                 # permissões, cobranças, formatação, push
src/components/          # cabeçalho multi-escola, badges, sheet Pix
__tests__/               # testes unitários
```

## Navegação

- **Login** (`/login`): e-mail e senha do responsável
- **Início**: saudação, atalhos em 1 toque, agenda do dia, comunicados e próxima cobrança
- **Agenda**: Diário, Boletim (PDF), Tarefas e Ocorrências
- **Mensagens**: Comunicados/enquetes e Chat
- **Financeiro**: mensalidades e cobranças avulsas, Pix e boleto — oculto quando o responsável não é financeiro na escola ativa
- **Perfil**: escolas, tema (Automático / Claro / Escuro), preferências de push e sair

A escola ativa vai no header `x-organization-id`. A sessão (token, escola e filho) fica no `expo-secure-store`.

## Tema

O app respeita o tema do sistema e permite escolha manual no Perfil, usando os tokens:

- Claro · Manhã Escolar: `#F6F8FC`, `#FFFFFF`, `#2563EB`
- Escuro · Noite Acolhedora: `#0F172A`, `#1E293B`, `#60A5FA`

O QR Code Pix é sempre desenhado sobre fundo branco `#FFFFFF`, inclusive no modo escuro.
