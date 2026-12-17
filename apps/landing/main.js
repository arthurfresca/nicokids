import { demoEmail } from './site-config.js';

const previews = [...document.querySelectorAll('[data-preview]')];
function showPreview(name) {
  for (const button of previews) {
    const selected = button.dataset.preview === name;
    button.setAttribute('aria-pressed', String(selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
  }
}

for (const button of previews) {
  button.addEventListener('click', () => showPreview(button.dataset.preview));
}
for (const link of document.querySelectorAll('[data-show]')) {
  link.addEventListener('click', () => showPreview(link.dataset.show));
}

const form = document.getElementById('demo-form');
const result = document.getElementById('demo-result');
const draft = document.getElementById('draft');
const status = document.getElementById('demo-status');
const send = document.getElementById('send-draft');
const email = demoEmail.trim();
form.querySelector('[type="submit"]').disabled = false;

if (email) {
  document.getElementById('contact-note').textContent = 'Você revisa o rascunho e envia pelo seu aplicativo de e-mail.';
}

form.addEventListener('input', event => {
  if (event.target === draft) return;
  result.hidden = true;
  status.textContent = '';
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get('nome').trim();
  const school = data.get('escola').trim();
  for (const [field, value] of [['nome', name], ['escola', school]]) {
    if (value) continue;
    const input = form.elements.namedItem(field);
    input.value = '';
    input.reportValidity();
    return;
  }
  draft.value = [
    'Olá, equipe NicoKids!',
    '',
    `Meu nome é ${name} e gostaria de conhecer a NicoKids para a escola ${school}.`,
    '',
    `Interesse: ${data.get('interesse')}`,
    `E-mail para retorno: ${data.get('email').trim()}`,
  ].join('\n');

  if (email) {
    send.href = 'mailto:' + email + '?subject=' + encodeURIComponent('Demonstração NicoKids') + '&body=' + encodeURIComponent(draft.value);
    send.hidden = false;
  }
  result.hidden = false;
  status.textContent = email
    ? 'Rascunho pronto para revisão.'
    : 'Rascunho pronto para copiar. O endereço de atendimento ainda será configurado.';
  draft.focus();
});

document.getElementById('copy-draft').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = 'Mensagem copiada.';
  } catch {
    draft.focus();
    draft.select();
    status.textContent = 'Mensagem selecionada. Use o comando de copiar do seu dispositivo.';
  }
});
