# Pirilampo — app mobile multi-perfil

Aplicativo **React Native + Expo + TypeScript** (Expo Router) para responsáveis e equipe da escola. Um único app **multi-escola** para iOS e Android, com a identidade visual **v3.0** (Manhã Escolar e Noite Acolhedora).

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

3. O login tenta `POST /api/auth/login`. O seletor `EXPO_PUBLIC_AUTH_PROVIDER` começa em `supabase`. Enquanto o backend autenticar pelo Supabase Auth, preencha também as variáveis **públicas**:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Quando o Jhonathan virar a chave no backend, use no app:

```env
EXPO_PUBLIC_AUTH_PROVIDER=neon
EXPO_PUBLIC_NEON_AUTH_URL=https://<endpoint>.neonauth.<region>.aws.neon.tech/<dbname>/auth
EXPO_PUBLIC_AUTH_ORIGIN=https://edufinance-five.vercel.app
```

O SDK `@neon/auth` 0.10.0 não declara suporte a React Native/Expo: os exports são React, Next e vanilla, e o cliente Managed recusa plugins extras, então `@better-auth/expo` não entra. O app fala com o HTTP do Better Auth em `EXPO_PUBLIC_NEON_AUTH_URL` (`/sign-in/email`, `/get-session`, `/token`, `/sign-out`). O JWT EdDSA de 15 minutos vai no `Authorization` da API. O cookie de sessão fica no armazenamento seguro para renovar o JWT ao reabrir o app. `EXPO_PUBLIC_AUTH_ORIGIN` precisa estar nos domínios confiáveis, porque o Auth recusa `Origin` desconhecida.

As senhas do Supabase não migram. No primeiro acesso depois da atualização, use **Redefinir senha**. O responsável entra pelo link do convite recebido por e-mail.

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
npx expo export --platform web
```

## Estrutura

```text
src/app/                 # rotas Expo Router (login, pais, equipe)
src/app/(tabs)/          # Modo Pais: Início, Agenda, Mensagens, Financeiro, Perfil
src/app/(staff)/         # Modo Equipe: Chat, Agenda, Chamada, Ocorrências, Comunicados
src/theme/tokens.ts      # design system v3.0 (cores, 12 badges, tipografia)
src/services/api.ts      # cliente HTTP tipado (Bearer + X-Organization-Id)
src/services/session.ts  # JWT, modo, escola e filho no armazenamento seguro
src/lib/                 # permissões, anexos, Visualizado, enquetes
src/components/          # cabeçalho multi-escola/perfil, chat, badges
__tests__/               # testes unitários
```

## Navegação

- **Login** (`/login`): e-mail e senha. Com `EXPO_PUBLIC_AUTH_PROVIDER=neon`, o app autentica no Neon Auth e envia o JWT para a API. Depois da autenticação o app chama `GET /api/mobile/me` (com fallback para `GET /api/auth/me` + `GET /api/parent/me`).
- **Modo Pais**: Início, Agenda, Mensagens (comunicados + chat com anexos), Financeiro e Perfil.
- **Modo Equipe**: Chat, Agenda diária, Chamada, Ocorrências e Comunicados. Perfil e troca de modo/escola ficam no cabeçalho.
- Contas com os dois vínculos alternam **Modo Pais ↔ Modo Equipe** no bottom sheet do cabeçalho e no Perfil.

A escola ativa vai no header `X-Organization-Id`. A sessão (token, modo, escola e filho) fica no `expo-secure-store`.

No chat dos pais o app marca as mensagens como lidas e **não** mostra “Visualizado”. No Modo Equipe, mensagens da escola exibem **Visualizado às HH:mm** quando `read_by_parent_at` estiver preenchido. Anexos têm limite de **3 MB** no cliente. A aba Chat da equipe tem **Nova conversa** para iniciar o fio com um responsável ainda sem histórico.

A conversa aberta **não** faz polling. Ela recarrega ao abrir, ao voltar do segundo plano, ao puxar para atualizar e quando chega um push `chat_message`. Com a conversa em foco, o banner dessa mesma conversa fica oculto. Enquanto o `projectId` do EAS e o FCM não estiverem configurados, o gesto de puxar para atualizar cobre a lista da equipe, a aba Mensagens dos pais e o fio aberto.

No Modo Pais o token Expo vai para `POST /api/parent/push-tokens`. No Modo Equipe o app registra o mesmo token com `POST /api/mobile/push-tokens` em cada escola com `permissions.can_chat`, e desativa com `DELETE /api/mobile/push-tokens`. A rota dos pais não é usada pela equipe.

O Modo Equipe respeita `staff_memberships[].access` de `GET /api/mobile/me`. Sem o campo `access` (backend antigo) o acesso segue liberado. Com `allowed_now=false` ou `403 outside_access_window`, o app mostra **Fora do seu horário de acesso** e o próximo horário em America/Sao_Paulo. `403 access_disabled` mostra que o acesso está desativado. A decisão é sempre do servidor. Owner e admin entram sem restrição de faixa.

Owner e admin configuram a equipe em **Equipe e horários**: `GET /api/team/members/access` e `PUT /api/team/members/:userId/access`. Owner/admin aparecem como **Sempre liberado** e não são editáveis. Sem faixas, o acesso vale a qualquer hora. Se o backend ainda não tiver o endpoint (404), a tela mostra um aviso amigável.

Sem `can_receive_messages` a aba Chat some. Sem `can_send_messages` o envio fica desligado. Owner/admin (`can_view_all_conversations`) veem todas as conversas, com filtro de professor (`GET /api/team/teachers`) e de turma (`GET /api/staff/classes`). No fio da equipe, cada mensagem da escola mostra `sender_staff_name` ou **Escola**. Pais com filhos em várias escolas usam o guardian da escola ativa. A preferência de push **Mensagens do chat** vai em `GET/PUT /api/parent/push-preferences`. A categoria **Cobranças e mensalidades** (`billing`) já aparece na mesma tela.

O toque no push `billing_reminder` troca para o Modo Pais, seleciona a escola `organization_id` e o aluno `student_id`, e abre `/(tabs)/financeiro/[chargeId]` com Pix e boleto da cobrança (`GET /api/parent/billing`). Com o app em primeiro plano o banner aparece e a lista de cobranças recarrega. O Modo Equipe ainda não tem tela de mensalidades; o botão **Cobrar no WhatsApp** fica para quando essa tela existir (o painel web cobre a cobrança da equipe).

## Tema

O app respeita o tema do sistema e permite escolha manual no Perfil, usando os tokens:

- Claro · Manhã Escolar: `#F6F8FC`, `#FFFFFF`, `#2563EB`
- Escuro · Noite Acolhedora: `#0F172A`, `#1E293B`, `#60A5FA`

O QR Code Pix é sempre desenhado sobre fundo branco `#FFFFFF`, inclusive no modo escuro.
