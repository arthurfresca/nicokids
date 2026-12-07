const catalogs = {
  pt: { title: 'Alterar senha temporária', newPassword: 'Nova senha', submit: 'Trocar senha e entrar' },
  en: { title: 'Change temporary password', newPassword: 'New password', submit: 'Change password and sign in' },
};

export const temporaryPasswordMessages =
  catalogs[Intl.DateTimeFormat().resolvedOptions().locale.startsWith('en') ? 'en' : 'pt'];
