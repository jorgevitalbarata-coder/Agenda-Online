# Agenda

Aplicação de agenda pessoal e de estudante, com calendário mensal/semanal/diário, tarefas, objetivos, temporizador de concentração, autenticação e sincronização Supabase.

## Publicação
Aplicação estática/PWA. Publica a raiz do repositório no Netlify ou GitHub Pages; index.html é a entrada e não é necessário processo de build.

## Supabase
Projeto independente: qycfcmojmhenquilhpvr (Europa – Paris).
A aplicação usa uma chave pública sb_publishable no cliente. Nunca colocar uma chave secret/service_role no frontend.

Tabelas: profiles, agenda_items, goals, focus_sessions e push_subscriptions. Dados pessoais protegidos por Row Level Security. Realtime atualiza a agenda entre sessões e dispositivos.

## Notificações
A aplicação suporta notificações locais do navegador e lembretes enquanto a agenda está aberta. O service worker está preparado para receber push. Notificações push com a aplicação fechada exigem chaves VAPID privadas no servidor e um emissor seguro de Web Push; a chave privada nunca pode estar no JavaScript público.
