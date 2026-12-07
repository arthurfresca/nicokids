const catalogs = {
  pt: {
    ownerName: 'Nome do responsável pela escola',
    ownerEmail: 'E-mail do responsável pela escola',
    confirmPayment: (name: string) => 'Você confirma o pagamento de ' + name + '?',
    activationError: 'Não foi possível ativar a escola.',
    activate: 'Confirmar pagamento e ativar',
    temporaryAccess: 'Acesso temporário',
    sharePrivately: 'Compartilhe esta senha só com o responsável. Ela é exibida uma vez.',
    expires: (date: string) => 'Expira em ' + date,
    dismiss: 'Fechar',
  },
  en: {
    ownerName: 'School owner name',
    ownerEmail: 'School owner email',
    confirmPayment: (name: string) => 'Confirm payment for ' + name + '?',
    activationError: 'The school could not be activated.',
    activate: 'Confirm payment and activate',
    temporaryAccess: 'Temporary access',
    sharePrivately: 'Share this password only with the school owner. It is shown once.',
    expires: (date: string) => 'Expires on ' + date,
    dismiss: 'Close',
  },
};

export const schoolProvisioning = catalogs[navigator.language.startsWith('en') ? 'en' : 'pt'];
