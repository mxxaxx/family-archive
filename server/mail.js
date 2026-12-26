const texts = {
  en: (name, link) => ({subject: 'Family archive: choose a new password',
    text: `Hello ${name},\n\nopen this link to choose a new password for your family archive. It works once, for one hour:\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password stays as it is.\n`}),
  de: (name, link) => ({subject: 'Familienarchiv: neues Passwort wählen',
    text: `Hallo ${name},\n\nüber diesen Link kannst du ein neues Passwort für dein Familienarchiv wählen. Er funktioniert einmal und gilt eine Stunde:\n\n${link}\n\nWenn du das nicht angefordert hast, kannst du diese E-Mail ignorieren. Dein Passwort bleibt, wie es ist.\n`}),
};
export const resetMail = (lang, name, link) => (lang === 'de' ? texts.de : texts.en)(name, link);

export function mailer({mailer: given, smtpUrl, publicUrl, mailFrom}) {
  /* A link built from the request's Host header could be forged by whoever asks for it, so mail needs PUBLIC_URL. */
  const on = !!(given || smtpUrl) && !!publicUrl, from = mailFrom || (publicUrl && `noreply@${new URL(publicUrl).hostname}`);
  let transport = given;
  return {
    on,
    /* Not awaited by the caller */
    async send(message) {
      try {
        transport ??= (await import('nodemailer')).default.createTransport(smtpUrl);
        await transport.sendMail({from, ...message});
      } catch (e) { console.error('Mail could not be sent:', e.code || e.name); }
    },
  };
}
