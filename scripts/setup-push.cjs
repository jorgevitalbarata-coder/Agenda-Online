const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const webpush = require('web-push');

const projectRef = 'qycfcmojmhenquilhpvr';
const projectUrl = 'https://' + projectRef + '.supabase.co';
const keys = webpush.generateVAPIDKeys();
const cronSecret = crypto.randomBytes(32).toString('hex');

fs.writeFileSync('push-config.js',
  '// Gerado automaticamente por npm run setup:push.\n' +
  'export const VAPID_PUBLIC_KEY = ' + JSON.stringify(keys.publicKey) + ';\n',
  'utf8'
);

const cli = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const run = args => execFileSync(cli, args, { stdio: 'inherit', shell: process.platform === 'win32' });

console.log('\nA guardar as chaves privadas no Supabase (não serão colocadas no Git)...');
run(['supabase','secrets','set',
  'VAPID_PRIVATE_KEY=' + keys.privateKey,
  'VAPID_PUBLIC_KEY=' + keys.publicKey,
  'VAPID_SUBJECT=https://github.com/jorgevitalbarata-coder/Agenda-Online',
  'CRON_SECRET=' + cronSecret,
  '--project-ref', projectRef
]);

console.log('\nA publicar a função de envio de lembretes...');
run(['supabase','functions','deploy','send-reminders','--no-verify-jwt','--project-ref',projectRef]);

console.log('\nChave pública criada em push-config.js.');
console.log('Agora cola o SQL seguinte no SQL Editor do Supabase para agendar verificações de minuto a minuto:');
console.log('\n--- SQL PARA O SUPABASE ---\n');
console.log(`create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select vault.create_secret('${cronSecret}', 'agenda_push_cron_secret');

select cron.unschedule(jobid)
from cron.job
where jobname = 'agenda-push-reminders';

select cron.schedule(
  'agenda-push-reminders',
  '* * * * *',
  $job$
  select net.http_post(
    url := '${projectUrl}/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'agenda_push_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $job$
);`);
console.log('\nNão partilhes o CRON_SECRET nem a chave privada. A chave pública em push-config.js é segura para o frontend.');
