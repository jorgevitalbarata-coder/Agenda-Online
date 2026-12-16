# Agenda Online

Aplicação pessoal de agenda e estudante, em português de Portugal, adaptada a computador e telemóvel (PWA).

## Funcionalidades
- Utilização imediata sem conta, com dados guardados localmente no dispositivo.
- Conta pessoal com email e palavra-passe, disponível em Definições → Conta.
- Sincronização na nuvem entre computador e telemóvel depois de iniciar sessão.
- Calendário mensal, semanal e diário.
- Eventos, tarefas, testes e trabalhos, com prioridades e oito lembretes automáticos (7 a 1 dia antes e no próprio dia).
- Objetivos, estatísticas e temporizador de concentração.
- Sincronização na nuvem entre dispositivos e atualizações em tempo real.
- Notificações do navegador e notificações push quando o serviço de envio está configurado.
- Sem partilha de agendas e sem assistente de IA.

## Executar localmente
Não é necessário build. Serve a pasta por HTTP local, por exemplo com:
```powershell
npx.cmd http-server . -p 8080
```
Depois abre http://localhost:8080. Para testar push, usa HTTPS ou localhost.

## Supabase
Projeto independente: `qycfcmojmhenquilhpvr` (Europa – Paris).
Sem iniciar sessão, a agenda usa o armazenamento local do navegador. Ao criar conta ou iniciar sessão, os dados locais são importados para a conta. A aplicação usa apenas a chave pública `sb_publishable` no cliente. Os fundos e a imagem personalizada também sincronizam com a conta. Nunca colocar uma chave secret/service_role no frontend.
As tabelas `profiles`, `agenda_items`, `goals`, `focus_sessions`, `push_subscriptions` e `agenda_reminder_deliveries` têm RLS. As preferências de aparência são guardadas no perfil e sincronizadas entre dispositivos. Os dados ficam isolados por `auth.uid()`. Realtime está ativo para agenda, objetivos e sessões.

## Configurar notificações push (uma vez)
No terminal, na pasta do projeto:
```powershell
npm.cmd install
npx.cmd supabase login
npm.cmd run setup:push
```
O script gera um par VAPID, grava a chave pública em `push-config.js`, guarda as chaves privadas nos secrets do Supabase e publica a Edge Function `send-reminders`. O serviço verifica os lembretes de 7, 6, 5, 4, 3, 2 e 1 dia antes e no próprio dia, sem repetir o mesmo aviso. No fim, imprime SQL que deve ser executado no SQL Editor do projeto Supabase para agendar a verificação de lembretes a cada minuto.

Depois:
```powershell
git add push-config.js package-lock.json
git commit -m "Configurar notificações push"
git push
```
A chave pública é segura para o frontend; a chave privada e o segredo do cron ficam apenas nos secrets do Supabase/Vault. Não publiques esses segredos.

## Publicação
Publica a raiz do repositório no Netlify (sem comando de build; pasta de publicação `.`). A app precisa de HTTPS para autenticação e notificações. No Supabase, configura também o URL final do site em Authentication → URL Configuration (Site URL e Redirect URLs).
