/* Accounts and families: the pages welcome, families, invite and reset, and the sheets for members and the own account. */
(() => {
const {el, t} = FA;
FA.strings({
  /* errors, one per code of the API */
  'acc.e.offline': ['No connection. What you typed is still here: check your internet and try again.', 'Keine Verbindung. Deine Eingaben sind noch da: Prüfe dein Internet und versuch es noch einmal.'],
  'acc.e.slow_down': ['Too many tries in a short time. Wait a few minutes, then try again.', 'Zu viele Versuche in kurzer Zeit. Warte ein paar Minuten und versuch es dann noch einmal.'],
  'acc.e.signed_out': ['You are no longer signed in. Sign in again to go on.', 'Du bist nicht mehr angemeldet. Melde dich wieder an, um weiterzumachen.'],
  'acc.e.not_found': ['This was not found. It may have been removed in the meantime.', 'Das wurde nicht gefunden. Vielleicht wurde es inzwischen entfernt.'],
  'acc.e.forbidden': ['Only the creator of the family can do this.', 'Das kann nur, wer die Familie verwaltet.'],
  'acc.e.bad_origin': ['The page was opened at an address the server does not accept. Open the site at its usual address.', 'Die Seite wurde unter einer Adresse geöffnet, die der Server nicht annimmt. Öffne sie unter der üblichen Adresse.'],
  'acc.e.invalid': ['Something here is not filled in correctly. Check your entries.', 'Hier stimmt etwas nicht. Prüfe deine Eingaben.'],
  'acc.e.invalid.name': ['Enter a name.', 'Gib einen Namen ein.'], 'acc.e.name.long': ['This name is too long.', 'Dieser Name ist zu lang.'],
  'acc.e.invalid.email': ['Enter an email address such as anna@example.org.', 'Gib eine E-Mail-Adresse ein, zum Beispiel anna@example.org.'],
  'acc.e.invalid.note': ['This note is too long.', 'Diese Notiz ist zu lang.'],
  'acc.e.needPassword': ['Enter your password.', 'Gib dein Passwort ein.'],
  'acc.e.short': ['Use at least 10 characters. {n} so far.', 'Nimm mindestens 10 Zeichen. Bisher sind es {n}.'],
  'acc.e.long': ['Use at most 200 characters.', 'Nimm höchstens 200 Zeichen.'],
  'acc.e.weak_password': ['This password is too easy to guess. Choose another one, and do not use your email address.', 'Dieses Passwort ist zu leicht zu erraten. Wähle ein anderes, und nimm nicht deine E-Mail-Adresse.'],
  'acc.e.email_taken': ['There is already an account with this email. Sign in instead.', 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich damit an.'],
  'acc.e.signups_closed': ['New accounts need an invitation. Ask the creator of your family for an invitation link.', 'Neue Konten brauchen eine Einladung. Bitte die Person, die deine Familie verwaltet, um einen Einladungslink.'],
  'acc.e.wrong_login': ['Email and password do not match. Check both.', 'E-Mail und Passwort passen nicht zusammen. Prüfe beides.'],
  'acc.e.wrong_password': ['This password is not correct.', 'Dieses Passwort stimmt nicht.'],
  'acc.e.still_creator': ['You are still the creator of a family. Hand it over or delete it first.', 'Du verwaltest noch eine Familie. Übergib oder lösche sie zuerst.'],
  'acc.e.still_owner': ['You run this site and can help others sign in again, so your account stays until all other accounts are deleted.', 'Du betreibst diese Seite und kannst anderen beim Anmelden helfen. Dein Konto bleibt deshalb, bis alle anderen Konten gelöscht sind.'],
  'acc.e.no_account': ['There is no account with this email.', 'Mit dieser E-Mail gibt es kein Konto.'],
  'acc.e.expired': ['This link no longer works.', 'Dieser Link funktioniert nicht mehr.'],
  'acc.e.unknown': ['That did not work. The server reported a problem. Try again in a moment.', 'Das hat nicht geklappt. Der Server meldet ein Problem. Versuch es gleich noch einmal.'],
  /* welcome */
  
  'acc.start.title': ['Set up your family archive', 'Richte dein Familienarchiv ein'], 'acc.start.text': ['Your account comes first. It runs this site, and everyone else joins with an invitation from you.', 'Dein Konto kommt zuerst. Es verwaltet diese Seite, und alle anderen kommen mit einer Einladung von dir dazu.'],
  'acc.title': ['One place for your family’s photos, letters and stories', 'Ein Ort für die Fotos, Briefe und Geschichten deiner Familie'],
  'acc.about': ['Build the family tree together and add pictures, films and documents to each person. Only people invited to your family can see it here.',
    'Ihr baut den Stammbaum gemeinsam und legt zu jeder Person Bilder, Filme und Dokumente ab. Sehen können ihn hier nur Menschen, die zu deiner Familie eingeladen sind.'],
  'acc.about.server': ['Everything is stored in a private database and file store at the hosting service Supabase. The person who runs this site set it up and has access to it.', 'Alles liegt in einer privaten Datenbank und Dateiablage beim Dienst Supabase. Die Person, die diese Seite betreibt, hat sie eingerichtet und Zugang dazu.'],
  'acc.mode': ['Sign in or create an account', 'Anmelden oder Konto anlegen'],
  'acc.signin': ['Sign in', 'Anmelden'], 'acc.signup': ['Create account', 'Konto anlegen'],
  'acc.signin.join': ['Sign in and join', 'Anmelden und beitreten'], 'acc.signup.join': ['Create account and join', 'Konto anlegen und beitreten'],
  'acc.name': ['Your name', 'Dein Name'], 'acc.name.hint': ['This is how your family sees you.', 'So sieht dich deine Familie.'],
  'acc.email': ['Email', 'E-Mail'], 'acc.password': ['Password', 'Passwort'], 'acc.password.new': ['New password', 'Neues Passwort'], 'acc.password.now': ['Current password', 'Jetziges Passwort'],
  'acc.rule': ['At least 10 characters. A few random words are strong and easy to remember.', 'Mindestens 10 Zeichen. Ein paar zufällige Wörter sind sicher und leicht zu merken.'],
  'acc.show': ['Show', 'Zeigen'], 'acc.hide': ['Hide', 'Verbergen'], 'acc.show.label': ['Show password', 'Zeigen: Passwort'], 'acc.hide.label': ['Hide password', 'Verbergen: Passwort'],
  'acc.forgot': ['Forgot your password?', 'Passwort vergessen?'], 'acc.back': ['Back to sign in', 'Zurück zur Anmeldung'],
  'acc.forgot.text': ['Ask the person who runs this site, usually the one who gave you the address. They can create a link for you, and with it you choose a new password. The link works for one hour.',
    'Wende dich an die Person, die diese Seite betreibt, meist die, von der du die Adresse hast. Sie kann dir einen Link erstellen, mit dem du ein neues Passwort wählst. Der Link gilt eine Stunde lang.'],
  'acc.forgot.invite': ['When you have your new password, open the invitation link again.', 'Öffne den Einladungslink noch einmal, sobald du dein neues Passwort hast.'],
  'acc.closed.title': ['You need an invitation', 'Du brauchst eine Einladung'],
  'acc.closed.text': ['New accounts on this site are by invitation only. Ask the creator of your family to send you a link, then open it here.', 'Neue Konten gibt es auf dieser Seite nur mit Einladung. Bitte die Person, die deine Familie verwaltet, um einen Link und öffne ihn dann.'],
  /* roles */
  'acc.role.creator': ['Creator', 'Verwaltet die Familie'], 'acc.role.editor': ['Can edit', 'Kann bearbeiten'], 'acc.role.viewer': ['Can view', 'Kann ansehen'],
  'acc.role.editor.sub': ['Adds, changes and deletes people, photos and documents.', 'Fügt Personen, Fotos und Dokumente hinzu, ändert und löscht sie.'],
  'acc.role.viewer.sub': ['Sees everything and can save copies, but changes nothing.', 'Sieht alles und kann Kopien speichern, ändert aber nichts.'],
  'acc.role.creator.sub': ['Also invites people and decides who can edit.', 'Lädt außerdem Leute ein und bestimmt, wer bearbeiten kann.'],
  /* families */
  'acc.fam.title': ['Your families', 'Deine Familien'], 'acc.fam.first': ['Hello {name}, start your family’s archive', 'Hallo {name}, beginne das Archiv deiner Familie'],
  'acc.fam.first.text': ['It starts empty. You add the first person, then parents, children and partners from there.', 'Am Anfang ist es leer. Du trägst die erste Person ein und danach Eltern, Kinder und Partner.'],
  'acc.fam.text': ['Choose the one you want to open.', 'Wähle aus, welche du öffnen möchtest.'],
  'acc.fam.none': ['Someone in your family already has an archive here? Ask them for an invitation link and open it in this browser.', 'Hat schon jemand aus deiner Familie hier ein Archiv? Bitte um einen Einladungslink und öffne ihn in diesem Browser.'],
  'acc.fam.people.one': ['1 person', '1 Person'], 'acc.fam.people.many': ['{n} people', '{n} Personen'], 'acc.fam.people.none': ['still empty', 'noch leer'],
  'acc.fam.new': ['Start a new family', 'Neue Familie beginnen'], 'acc.fam.name': ['Name of the family', 'Name der Familie'],
  'acc.fam.name.hint': ['For example “The Hartmann family”. You can change it later.', 'Zum Beispiel „Familie Hartmann“. Du kannst ihn später ändern.'],
  'acc.fam.create': ['Start family', 'Familie beginnen'], 'acc.signedin': ['Signed in as {email}', 'Angemeldet als {email}'],
  /* invitation */
  'acc.inv.title': ['{by} invites you to “{family}”', '{by} lädt dich zu „{family}“ ein'],
  'acc.inv.as.editor': ['You will be able to see everything and to add, change and delete people, photos and documents.', 'Du kannst alles ansehen und Personen, Fotos und Dokumente hinzufügen, ändern und löschen.'],
  'acc.inv.as.viewer': ['You will be able to see everything and save copies. Changing things is up to others in the family.', 'Du kannst alles ansehen und Kopien speichern. Ändern können es andere in der Familie.'],
  'acc.inv.need': ['To join, create an account or sign in to one you already have.', 'Lege zum Beitreten ein Konto an oder melde dich mit deinem Konto an.'],
  'acc.inv.join': ['Join as {name}', 'Als {name} beitreten'], 'acc.inv.other': ['Use another account', 'Anderes Konto verwenden'],
  'acc.inv.loading': ['Looking up the invitation', 'Einladung wird geprüft'],
  'acc.inv.member': ['You already belong to “{family}”', 'Du gehörst schon zu „{family}“'], 'acc.inv.member.text': ['The invitation is still unused, so someone else can have the link.', 'Die Einladung ist noch nicht verbraucht. Du kannst den Link also weitergeben.'],
  'acc.inv.open': ['Open family', 'Familie öffnen'], 'acc.inv.welcome': ['You now belong to “{family}”', 'Du gehörst jetzt zu „{family}“'],
  'acc.inv.expired': ['This invitation no longer works', 'Diese Einladung gilt nicht mehr'],
  'acc.inv.expired.text': ['Each link works once and for 14 days. This one was used, withdrawn or is too old. Ask the person who sent it for a new one.', 'Jeder Link gilt einmal und 14 Tage lang. Dieser wurde benutzt, zurückgezogen oder ist zu alt. Bitte die Person, die ihn geschickt hat, um einen neuen.'],
  'acc.inv.expired.in': ['If you already joined with it, simply sign in.', 'Wenn du damit schon beigetreten bist, melde dich einfach an.'],
  'acc.inv.fail': ['The invitation could not be opened', 'Die Einladung ließ sich nicht öffnen'], 'acc.retry': ['Try again', 'Noch einmal versuchen'],
  /* reset */
  'acc.reset.title': ['Choose a new password', 'Wähle ein neues Passwort'], 'acc.reset.text': ['You will be signed out on all other devices.', 'Auf allen anderen Geräten wirst du abgemeldet.'],
  'acc.reset.save': ['Save password', 'Passwort speichern'], 'acc.reset.done': ['Your new password is saved', 'Dein neues Passwort ist gespeichert'],
  'acc.reset.expired': ['This link no longer works', 'Dieser Link gilt nicht mehr'], 'acc.reset.expired.text': ['It was already used or is older than one hour.', 'Er wurde schon benutzt oder ist älter als eine Stunde.'],
  'acc.reset.again': ['How to get a new link', 'So bekommst du einen neuen Link'],
  /* the owner of the site helps someone */
  'acc.help': ['Help someone sign in again', 'Jemandem beim Anmelden helfen'], 'acc.help.sub': ['Create a link for a new password', 'Einen Link für ein neues Passwort erstellen'],
  'acc.help.text': ['Did someone forget their password? Enter the email of their account and send them the link you get. You do not see their password.', 'Hat jemand das Passwort vergessen? Gib die E-Mail des Kontos ein und schick der Person den Link, den du bekommst. Das Passwort siehst du nicht.'],
  'acc.help.link': ['Link for a new password', 'Link für ein neues Passwort'], 'acc.help.link.text': ['It works once, until {time}. Send it only to the owner of the account {email}: whoever opens it can choose the password and sign in.', 'Er gilt einmal, bis {time} Uhr. Schick ihn nur der Person, der das Konto {email} gehört: Wer ihn öffnet, kann das Passwort wählen und sich anmelden.'],
  'acc.help.now': ['The link is shown only now. You can create a new one at any time.', 'Der Link wird nur jetzt angezeigt. Du kannst jederzeit einen neuen erstellen.'], 'acc.help.share': ['With this link you can choose a new password for our family archive:', 'Mit diesem Link kannst du ein neues Passwort für unser Familienarchiv wählen:'],
  /* members */
  'acc.mem': ['Family members', 'Familienmitglieder'], 'acc.mem.sub': ['Who can see and edit this archive', 'Wer dieses Archiv sehen und bearbeiten kann'], 'acc.mem.sub.creator': ['Invite people and decide who can edit', 'Leute einladen und bestimmen, wer bearbeiten kann'],
  'acc.you': ['{name} (you)', '{name} (du)'], 'acc.loading': ['Loading', 'Wird geladen'],
  'acc.mem.role': ['Role of {name}', 'Rolle von {name}'], 'acc.mem.changed.editor': ['{name} can edit now', '{name} kann jetzt bearbeiten'], 'acc.mem.changed.viewer': ['{name} can view now, but not edit', '{name} kann jetzt ansehen, aber nichts ändern'],
  'acc.mem.alone': ['You are the only one here so far.', 'Bisher bist nur du hier.'],
  'acc.mem.remove': ['Remove {name}', '{name} entfernen'], 'acc.mem.remove.title': ['Remove {name}?', '{name} entfernen?'],
  'acc.mem.remove.text': ['{name} can no longer open this archive. Photos and people they added stay.', '{name} kann dieses Archiv dann nicht mehr öffnen. Hinzugefügte Fotos und Personen bleiben.'], 'acc.remove': ['Remove', 'Entfernen'], 'acc.mem.removed': ['{name} removed', '{name} entfernt'],
  'acc.open': ['Open invitations', 'Offene Einladungen'], 'acc.open.for': ['For {note}', 'Für {note}'], 'acc.open.nobody': ['Invitation without a note', 'Einladung ohne Notiz'],
  'acc.open.until': ['{role}, valid until {date}', '{role}, gültig bis {date}'], 'acc.withdraw': ['Withdraw', 'Zurückziehen'], 'acc.withdraw.label': ['Withdraw: {what}', 'Zurückziehen: {what}'], 'acc.withdrawn': ['Invitation withdrawn', 'Einladung zurückgezogen'],
  'acc.invite': ['Invite someone', 'Jemanden einladen'], 'acc.invite.role': ['What may this person do?', 'Was darf diese Person?'], 'acc.invite.note': ['Who is it for? (optional)', 'Für wen ist sie? (freiwillig)'],
  'acc.invite.note.hint': ['Helps you tell open invitations apart.', 'Damit du offene Einladungen auseinanderhältst.'], 'acc.invite.make': ['Create link', 'Link erstellen'],
  'acc.link.title': ['Send this link', 'Schick diesen Link'], 'acc.link': ['Invitation link', 'Einladungslink'],
  'acc.link.text': ['It works once, until {date}. Send it only to the person you want to invite, because whoever opens it first can join.', 'Er gilt einmal, bis {date}. Schick ihn nur der Person, die du einladen möchtest, denn wer ihn zuerst öffnet, kann beitreten.'],
  'acc.link.now': ['The link is shown only now. If it gets lost, withdraw the invitation and create a new one.', 'Der Link wird nur jetzt angezeigt. Geht er verloren, zieh die Einladung zurück und erstelle eine neue.'],
  'acc.copy': ['Copy', 'Kopieren'], 'acc.copied': ['Copied', 'Kopiert'], 'acc.copy.fail': ['Copying is blocked here. The link is selected, copy it by hand.', 'Kopieren ist hier gesperrt. Der Link ist markiert, kopiere ihn von Hand.'], 'acc.share': ['Share', 'Teilen'], 'acc.done': ['Done', 'Fertig'],
  'acc.share.text': ['Here is your invitation to our family archive “{family}”:', 'Hier ist deine Einladung in unser Familienarchiv „{family}“:'],
  'acc.hand': ['Hand over the family', 'Familie übergeben'], 'acc.hand.text': ['The person you choose becomes the creator. You can still edit, but no longer invite people or change roles.', 'Die ausgewählte Person verwaltet dann die Familie. Du kannst weiter bearbeiten, aber niemanden mehr einladen und keine Rollen ändern.'],
  'acc.hand.to': ['Hand over to', 'Übergeben an'], 'acc.hand.pick': ['Choose a person', 'Wähle eine Person'], 'acc.hand.do': ['Hand over', 'Übergeben'], 'acc.hand.done': ['{name} is the creator now', '{name} verwaltet jetzt die Familie'], 'acc.password.confirm': ['Your password, to confirm', 'Dein Passwort zur Bestätigung'],
  'acc.leave': ['Leave family', 'Familie verlassen'], 'acc.leave.title': ['Leave “{family}”?', '„{family}“ verlassen?'], 'acc.leave.text': ['You can no longer open this archive. To come back you need a new invitation. What you added stays.', 'Du kannst dieses Archiv dann nicht mehr öffnen. Zum Zurückkommen brauchst du eine neue Einladung. Was du hinzugefügt hast, bleibt.'], 'acc.left': ['You left “{family}”', 'Du hast „{family}“ verlassen'],
  /* account */
  'acc.switch': ['Switch family', 'Familie wechseln'], 'acc.switch.sub': ['Open another family or start a new one', 'Eine andere Familie öffnen oder eine neue beginnen'], 'acc.me.sub': ['Your account, sign out', 'Dein Konto, abmelden'],
  'acc.chname': ['Change name', 'Namen ändern'], 'acc.name.saved': ['Name saved', 'Name gespeichert'], 'acc.chpass': ['Change password', 'Passwort ändern'],
  'acc.others': ['Sign out on other devices', 'Auf anderen Geräten abmelden'], 'acc.others.sub': ['Useful if you lost a phone or used someone else’s computer', 'Hilft, wenn ein Handy weg ist oder du an einem fremden Computer warst'], 'acc.others.done': ['You are now signed in only here', 'Du bist jetzt nur noch hier angemeldet'],
  'acc.signout': ['Sign out', 'Abmelden'], 'acc.ended': ['You are signed out. Sign in again to go on.', 'Du bist abgemeldet. Melde dich wieder an, um weiterzumachen.'],
  'acc.del': ['Delete account', 'Konto löschen'], 'acc.del.text': ['Your account and your access to every family end at once. What you added to a family stays there. This cannot be undone.', 'Dein Konto und dein Zugang zu allen Familien enden sofort. Was du in einer Familie hinzugefügt hast, bleibt dort. Das lässt sich nicht rückgängig machen.'], 'acc.del.done': ['Your account is deleted', 'Dein Konto ist gelöscht'],
  'acc.del.first': ['Your families come first', 'Zuerst deine Familien'], 'acc.del.still': ['You are the creator of these families. Hand each one over under “Family members”, or delete it from its menu. Then you can delete your account.', 'Du verwaltest diese Familien. Übergib jede unter „Familienmitglieder“ oder lösche sie über ihr Menü. Danach kannst du dein Konto löschen.'],
  'acc.delfam': ['Delete family', 'Familie löschen'], 'acc.delfam.sub': ['The whole archive, for everyone', 'Das ganze Archiv, für alle'], 'acc.delfam.title': ['Delete “{family}”?', '„{family}“ löschen?'],
  'acc.delfam.text': ['The tree and all photos, films and documents are deleted for everyone in the family. This cannot be undone.', 'Der Stammbaum und alle Fotos, Filme und Dokumente werden für alle in der Familie gelöscht. Das lässt sich nicht rückgängig machen.'],
  'acc.delfam.backup': ['Save a backup first', 'Vorher sichern'], 'acc.delfam.backup.text': ['With a backup you can bring everything back later.', 'Mit einer Sicherung kannst du später alles wiederherstellen.'], 'acc.delfam.type': ['Type the name “{family}” to confirm', 'Gib zur Bestätigung den Namen „{family}“ ein'],
  'acc.delfam.no': ['This is not the name of the family. It must match exactly.', 'Das ist nicht der Name der Familie. Er muss genau stimmen.'], 'acc.delfam.done': ['“{family}” is deleted', '„{family}“ ist gelöscht'],
});

/* ---------- icons beyond those in core.js ---------- */
const paths = {
  'acc-key': 'M8 19a4 4 0 100-8 4 4 0 000 8zM11 12l8-8M15 8l3 3M18 5l2 2', 'acc-out': 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4', 'acc-copy': 'M9 9h11v11H9zM5 15H4V4h11v1',
  'acc-share': 'M12 15V4M8 7l4-4 4 4M7 11H5v9h14v-9h-2', 'acc-devices': 'M3 5h13v5M3 5v10h9M1 19h11M15 11h6v9h-6z', 'acc-switch': 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', 'acc-hand': 'M3 12h13M12 8l4 4-4 4M20 5v14',
};
const coreIcon = FA.icon;
FA.icon = name => { const s = coreIcon(name); if (paths[name]) s.querySelector('path').setAttribute('d', paths[name]); return s; };

/* ---------- forms. A form keeps its values and errors in `f`, so a redraw (another language) loses nothing ---------- */
const newForm = (v = {}) => ({v, err: {}, busy: false});
const KNOWN = ['offline', 'slow_down', 'signed_out', 'not_found', 'forbidden', 'bad_origin', 'invalid', 'weak_password', 'email_taken', 'signups_closed', 'wrong_login', 'wrong_password', 'still_creator', 'still_owner', 'no_account', 'expired'];
const say = e => { const c = e?.code || e?.message, f = e?.data?.field; if (!KNOWN.includes(c)) console.error(e);
  return c === 'invalid' && ['name', 'email', 'note'].includes(f) ? t('acc.e.invalid.' + f) : c === 'invalid' && f === 'password' ? t('acc.e.weak_password') : t('acc.e.' + (KNOWN.includes(c) ? c : 'unknown')); };
const FIELD = {email_taken: 'email', weak_password: 'password', wrong_login: 'password', wrong_password: 'password'};
let nth = 0;
const field = (f, name, label, {hint, type = 'text', ...props} = {}) => {
  const id = 'acc-' + name + ++nth, secret = type === 'password', shown = () => secret && f.show?.[name];
  const input = el('input', {id, name, type: shown() ? 'text' : type, value: f.v[name] ?? '', 'aria-describedby': (hint ? id + '-h ' : '') + id + '-e', oninput: () => { f.v[name] = input.value; if (f.err[name]) { delete f.err[name]; paint(input.form, f); } }, ...props});
  if (secret) for (const [k, v] of [['autocapitalize', 'none'], ['autocorrect', 'off'], ['spellcheck', 'false']]) input.setAttribute(k, v);
  const eye = secret && el('button.acc-eye', {type: 'button', onclick: () => { f.show = {...f.show, [name]: !shown()}; input.type = shown() ? 'text' : 'password'; label2(); }});
  const label2 = () => { eye.textContent = t(shown() ? 'acc.hide' : 'acc.show'); eye.setAttribute('aria-label', t(shown() ? 'acc.hide.label' : 'acc.show.label')); }; if (eye) label2();
  return el('div.field.acc-field', {}, el('label', {htmlFor: id}, label), el(secret ? 'div.acc-secret' : 'div', {}, input, eye || null), hint ? el('small', {id: id + '-h'}, hint) : null, errorLine(name, id + '-e'));
};
const errorLine = (name, id) => el('p.acc-error', {id, role: 'alert', 'data-err': name, hidden: true});
/* Shows f.err in the form; the errors are functions, so they follow the language. */
const paint = (form, f, focus) => {
  for (const p of form.querySelectorAll('[data-err]')) { const e = f.err[p.dataset.err]; p.hidden = !e; p.textContent = e ? e() : ''; const i = form.elements[p.dataset.err]; if (i?.setAttribute) e ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); }
  if (focus) { const bad = Object.keys(f.err)[0], i = form.elements[bad]; if (i?.focus) i.focus(); else form.querySelector(`[data-err="${bad}"]`)?.scrollIntoView({block: 'nearest'}); }
};
const fail = (f, form, e) => { const c = e?.code, name = e?.at || FIELD[c] || (c === 'invalid' ? e.data?.field : ''); f.err = {[name && form.elements[name] ? name : '_']: () => say(e)}; if (form.isConnected) paint(form, f, true); };
/* check(v) returns {field: () => text} for what is wrong. submit(v) does the work and may throw an API error. */
const makeForm = (f, nodes, {check, submit, button, id}) => {
  const form = el('form.acc-form', {id, noValidate: true, onsubmit: async e => {
    e.preventDefault(); if (f.busy) return; f.err = check?.(f.v) || {}; paint(form, f, true); if (Object.keys(f.err).length) return;
    const b = document.querySelectorAll(`button[form="${id}"]`), all = [...form.querySelectorAll('button[type=submit]'), ...b]; f.busy = true; all.forEach(x => x.setAttribute('aria-busy', 'true'));
    try { await submit(f.v, form); } catch (x) { fail(f, form.isConnected ? form : document.querySelector('.acc-form') || form, x); } finally { f.busy = false; all.forEach(x => x.removeAttribute('aria-busy')); }
  }}, nodes, errorLine('_'), button ? el('button.btn.main.acc-wide', {type: 'submit'}, button) : null);
  paint(form, f); return form;
};
const wrong = {
  name: (v, max = 80) => !v?.trim() ? () => t('acc.e.invalid.name') : v.trim().length > max ? () => t('acc.e.name.long') : null,
  email: v => /^\S+@\S+\.\S+$/.test(v?.trim() || '') ? null : () => t('acc.e.invalid.email'),
  fresh: v => (v || '').length < 10 ? () => t('acc.e.short', {n: (v || '').length}) : v.length > 200 ? () => t('acc.e.long') : null,
  now: v => v ? null : () => t('acc.e.needPassword'),
};
const only = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

/* A sheet with a form of this kind. submit runs while it is open, after runs once it is closed. */
const formSheet = ({title, nodes, label, danger, check, submit, after, f = newForm(), extra = []}) => {
  const id = FA.id('acc'); let result;
  const form = makeForm(f, typeof nodes === 'function' ? nodes(f) : nodes, {id, check, submit: async v => { result = await submit(v); d.close(); await after?.(result); }});
  const d = FA.sheet({title, body: form, foot: [...extra, el('button.btn', {type: 'button', onclick: () => d.close()}, t('cancel')), el(danger ? 'button.btn.acc-danger' : 'button.btn.main', {type: 'submit'}, label)]});
  d.querySelector('.sheet-foot [type=submit]').setAttribute('form', id); d.dataset.form = '1'; form.querySelector('input:not([type=radio]),select')?.focus(); return d;
};
const para = (...x) => el('p.acc-text', {}, ...x);
const closeAll = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());

/* ---------- pages: a sheet of paper on the quiet ground ---------- */
const me = () => FA.me?.user, config = () => FA.me?.config || {}, families = () => FA.me?.families || [];
const pages = {};
/* draw(state, arg) returns {title, text: [nodes], paper: [nodes]}. The state lasts as long as the page and its argument stay. */
const page = (name, start, draw) => {
  const p = pages[name] = {};
  FA.page(name, (root, arg) => {
    if (!p.s || p.arg !== arg) { p.s = start(arg); p.arg = arg; p.key = null; }
    p.root = root; const key = JSON.stringify([FA.lang, me(), families(), config(), p.s.turn]);
    if (p.key === key && p.node?.isConnected && root.contains(p.node)) return;
    const fresh = !p.key, had = p.s.focus, top = p.node?.querySelector('.acc-scroll')?.scrollTop || 0; p.key = key;
    const c = draw(p.s, arg); if (!c) { p.key = null; return; }
    p.node = el('div.acc-page.acc-page-' + name, {onfocusin: e => { p.s.focus = e.target.name || null; }}, FA.backdrop?.() || null,
      el('div.acc-scroll', {}, el('div.acc-wrap', {}, el('div.acc-intro', {}, el('h2', {tabIndex: -1}, c.title), c.text), el('div.acc-paper', {}, c.paper))));
    root.replaceChildren(p.node); p.node.querySelector('.acc-scroll').scrollTop = top;
    if (document.activeElement === document.body && !document.querySelector('dialog[open]')) { const i = !fresh && had && p.node.querySelector(`[name="${had}"]`); (i || p.node.querySelector('h2')).focus({preventScroll: true}); }
  });
  p.redraw = change => { if (!p.s) return; Object.assign(p.s, change); p.s.turn = (p.s.turn || 0) + 1; if (p.node?.isConnected) FA.render(); };
  return p;
};
const away = (name, arg) => { setTimeout(() => FA.go(name, arg)); return null; };
const reload = () => FA.loadMe(), inFamily = () => me() && FA.family && FA.route.view !== 'page';
/* Leaving a page forgets what was typed there, passwords above all. */
addEventListener('hashchange', () => { for (const k in pages) if (FA.route.page !== k) pages[k].s = pages[k].key = null; });

/* Sign in, create an account, or read how to get a new password; also used inside an invitation. s: {mode, f}. */
const authPanel = (p, {invite, setup, done}) => {
  const s = p.s, f = s.f, turn = mode => { s.focus = null; f.err = {}; p.redraw({mode}); p.node?.querySelector('.acc-paper input,.acc-paper h3')?.focus(); };
  const email = () => field(f, 'email', t('acc.email'), {type: 'email', inputMode: 'email', autocomplete: s.mode === 'up' ? 'email' : 'username', autocapitalize: 'none'});
  const back = el('button.acc-link', {type: 'button', onclick: () => turn('in')}, t('acc.back'));
  if (s.mode === 'forgot') return [el('h3', {tabIndex: -1}, t('acc.forgot')), para(t('acc.forgot.text')), invite ? para(t('acc.forgot.invite')) : null, back];
  const tab = (mode, label) => el('button', {type: 'button', 'aria-pressed': String(s.mode === mode), onclick: () => s.mode !== mode && turn(mode)}, label);
  const tabs = el('div.acc-tabs', {role: 'group', 'aria-label': t('acc.mode')}, tab('in', t('acc.signin')), tab('up', t('acc.signup')));
  if (s.mode === 'up' && !invite && !setup && config().signups === 'invite') return [tabs, el('h3', {tabIndex: -1}, t('acc.closed.title')), para(t('acc.closed.text'))];
  const send = (path, body) => async v => { await FA.api('POST', path, body(v)); await done(); f.v = {}; };
  if (s.mode === 'up') return [tabs, makeForm(f, [field(f, 'name', t('acc.name'), {autocomplete: 'name', hint: t('acc.name.hint')}), email(), field(f, 'password', t('acc.password'), {type: 'password', autocomplete: 'new-password', hint: t('acc.rule')})], {
    button: t(invite ? 'acc.signup.join' : 'acc.signup'), check: v => only({name: wrong.name(v.name), email: wrong.email(v.email), password: wrong.fresh(v.password)}),
    submit: send('/api/signup', v => ({name: v.name.trim(), email: v.email.trim(), password: v.password, ...(invite || setup ? {invite: invite || setup} : {})}))})];
  return [tabs, makeForm(f, [email(), field(f, 'password', t('acc.password'), {type: 'password', autocomplete: 'current-password'})], {
    button: t(invite ? 'acc.signin.join' : 'acc.signin'), check: v => only({email: wrong.email(v.email), password: wrong.now(v.password)}),
    submit: send('/api/login', v => ({email: v.email.trim(), password: v.password}))}),
    el('button.acc-link', {type: 'button', onclick: () => turn('forgot')}, t('acc.forgot'))];
};

let wantForgot = false; /* the welcome page opens on "forgot password" */
const welcome = page('welcome', () => { const mode = wantForgot ? 'forgot' : 'in'; wantForgot = false; return {mode, f: newForm()}; }, s => {
  if (me() && !s.f.busy) return away('families');
  return {title: t('acc.title'), text: [el('p', {}, t('acc.about')), el('p', {}, t('acc.about.server'))], paper: authPanel(welcome, {done: async () => { await reload(); await FA.home(); }})};
});

/* The link for the very first account, which runs the site. */
const start = page('start', () => ({mode: 'up', f: newForm()}), (s, token) => {
  if (me() && !s.f.busy) return away('families');
  return {title: t('acc.start.title'), text: [el('p', {}, t('acc.start.text'))], paper: authPanel(start, {setup: token, done: async () => { await reload(); await FA.home(); }})};
});

/* Each family is a small print with a linden twig, turned a little differently. */
const print = f => { let h = 7; for (const c of f.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return el('span.acc-print', {'aria-hidden': 'true', style: `--turn:${h % 80 - 40}deg;--flip:${h & 128 ? -1 : 1}`}, FA.sprig?.() || null); };
const home = page('families', () => ({f: newForm()}), s => {
  if (!me()) return away('welcome');
  if (!s.fresh) { s.fresh = true; reload().then(() => FA.route.page === 'families' && FA.render()).catch(() => {}); } /* roles and numbers may have changed */
  const list = families(), first = !list.length;
  const form = makeForm(s.f, [field(s.f, 'name', t('acc.fam.name'), {hint: t('acc.fam.name.hint'), autocomplete: 'off'})], {button: t('acc.fam.create'), check: v => only({name: wrong.name(v.name)}),
    submit: async v => { const {family} = await FA.api('POST', '/api/families', {name: v.name.trim()}); await reload(); s.f.v = {}; s.open = false; await FA.openFamily(family.id); }});
  const whole = el('p.acc-who', {}, el('span', {}, t('acc.signedin', {email: me().email})), el('button.acc-link', {type: 'button', onclick: signOut}, t('acc.signout')));
  if (first) return {title: t('acc.fam.first', {name: me().name}), text: [el('p', {}, t('acc.fam.first.text'))], paper: [form, el('p.acc-text.acc-rule', {}, t('acc.fam.none')), whole]};
  return {title: t('acc.fam.title'), text: [el('p', {}, t('acc.fam.text'))], paper: [
    el('ul.acc-families', {}, list.map(f => el('li', {}, el('button', {type: 'button', onclick: () => FA.openFamily(f.id)}, print(f),
      el('span', {}, el('b', {}, f.name), el('small', {}, t('acc.role.' + f.role)), el('small', {}, f.people ? FA.tn('acc.fam.people', f.people) : t('acc.fam.people.none'))))))),
    s.open ? el('div.acc-new', {}, el('h3', {}, t('acc.fam.new')), form)
      : el('button.btn.acc-wide', {type: 'button', onclick: () => { home.redraw({open: true}); home.node.querySelector('input')?.focus(); }}, FA.icon('plus'), t('acc.fam.new')), whole]};
});

/* An invitation. s.look: null while it is being looked up, else {ok}, {expired} or {error}. */
const invite = page('invite', () => ({mode: 'up', f: newForm()}), (s, token) => {
  const who = me()?.id || '';
  if (s.who !== who && !s.f.busy) { s.who = who; s.look = null; look(s, token); }
  const start = () => el('button.btn.main.acc-wide', {type: 'button', onclick: () => FA.go(me() ? 'families' : 'welcome')}, t(me() ? 'acc.fam.title' : 'acc.signin'));
  if (!s.look) return {title: t('acc.inv.loading'), text: [], paper: [el('p.acc-text', {role: 'status'}, t('acc.loading'))]};
  if (s.look.expired) return {title: t('acc.inv.expired'), text: [], paper: [para(t('acc.inv.expired.text')), me() ? null : para(t('acc.inv.expired.in')), start()]};
  if (s.look.error) return {title: t('acc.inv.fail'), text: [], paper: [el('p.acc-error', {role: 'alert'}, say(s.look.error)), el('button.btn.main.acc-wide', {type: 'button', onclick: () => { s.who = null; invite.redraw(); }}, t('acc.retry'))]};
  const {family, by, role, member, familyId} = s.look.ok;
  if (member) return {title: t('acc.inv.member', {family}), text: [], paper: [para(t('acc.inv.member.text')), el('button.btn.main.acc-wide', {type: 'button', onclick: () => FA.openFamily(familyId)}, t('acc.inv.open'))]};
  const join = async () => {
    try { const r = await FA.api('POST', '/api/invites/accept', {token}); await reload(); await FA.openFamily(r.family.id); FA.toast(t('acc.inv.welcome', {family: r.family.name})); }
    catch (e) { if (e.code === 'expired') { s.who = me()?.id || ''; invite.redraw({look: {expired: true}}); } else throw e; }
  };
  const c = {title: t('acc.inv.title', {by, family}), text: [el('p', {}, t('acc.inv.as.' + role))]};
  if (who) c.paper = [makeForm(s.f, [], {button: t('acc.inv.join', {name: me().name}), submit: join}), el('p.acc-who', {}, el('span', {}, t('acc.signedin', {email: me().email})),
    el('button.acc-link', {type: 'button', onclick: async () => { try { await FA.api('POST', '/api/logout'); await reload(); s.mode = 'in'; s.f = newForm(); invite.redraw(); } catch (e) { FA.toast(say(e)); } }}, t('acc.inv.other')))];
  /* Signed in but not joined (the connection broke in between): the page then shows "Join as". */
  else c.paper = [para(t('acc.inv.need')), authPanel(invite, {invite: token, done: async () => { await reload(); s.who = me()?.id || ''; try { await join(); } catch (e) { s.f = newForm(); s.f.err = {_: () => say(e)}; invite.redraw(); } }})];
  return c;
});
async function look(s, token) {
  const who = s.who; let r;
  try { r = {ok: await FA.api('POST', '/api/invites/look', {token})}; } catch (e) { r = e.code === 'expired' || e.code === 'invalid' ? {expired: true} : {error: e}; }
  if (invite.s === s && s.who === who) invite.redraw({look: r});
}

const reset = page('reset', () => ({f: newForm()}), (s, token) => s.expired
  ? {title: t('acc.reset.expired'), text: [], paper: [para(t('acc.reset.expired.text')), me() ? el('button.btn.main.acc-wide', {type: 'button', onclick: () => FA.home()}, t('acc.inv.open')) : el('button.btn.main.acc-wide', {type: 'button', onclick: () => { wantForgot = true; welcome.s = null; FA.go('welcome'); }}, t('acc.reset.again'))]}
  : {title: t('acc.reset.title'), text: [el('p', {}, t('acc.reset.text'))], paper: [makeForm(s.f, [field(s.f, 'password', t('acc.password.new'), {type: 'password', autocomplete: 'new-password', hint: t('acc.rule')})], {
      button: t('acc.reset.save'), check: v => only({password: wrong.fresh(v.password)}),
      submit: async v => { try { await FA.api('POST', '/api/reset', {token, password: v.password}); } catch (e) { if (e.code !== 'expired') throw e; return reset.redraw({expired: true}); }
        await reload(); s.f.v = {}; await FA.home(); FA.toast(t('acc.reset.done')); }})]});

/* ---------- signing out ---------- */
async function signOut() { try { await FA.api('POST', '/api/logout'); } catch (e) { if (e.code !== 'signed_out') return FA.toast(say(e)); }
  await gone(); FA.go('welcome'); }
/* Forget what the pages remember about the last person, then load who is signed in now. */
async function gone() { closeAll(); for (const k in pages) { pages[k].s = pages[k].key = null; } FA.closeFamily(); await reload(); }
FA.signedOut = () => { closeAll(); FA.toast(t('acc.ended')); };

/* ---------- members ---------- */
const date = v => new Date(v).toLocaleDateString(FA.lang === 'de' ? 'de-DE' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
const roleChoice = f => el('fieldset.acc-roles', {}, el('legend', {}, t('acc.invite.role')), ['viewer', 'editor'].map(r => el('label', {}, el('input', {type: 'radio', name: 'role', value: r, checked: f.v.role === r, onchange: () => { f.v.role = r; }}),
  el('span', {}, el('b', {}, t('acc.role.' + r)), el('small', {}, t('acc.role.' + r + '.sub'))))));
const members = () => {
  const fam = {...FA.family}, base = '/api/families/' + fam.id, box = el('div.acc-members', {}), boss = FA.isCreator();
  const d = FA.sheet({title: t('acc.mem'), body: box, foot: boss ? [el('button.btn.main', {type: 'button', onclick: () => inviteSheet(fam, load)}, FA.icon('plus'), t('acc.invite'))]
    : [el('button.btn.danger', {type: 'button', onclick: () => leave(fam)}, FA.icon('acc-out'), t('acc.leave'))]});
  async function load() {
    if (!box.firstChild) box.append(el('p.acc-text', {role: 'status'}, t('acc.loading')));
    let r; try { r = await FA.api('GET', base + '/members'); } catch (e) { return box.replaceChildren(el('p.acc-error', {role: 'alert'}, say(e)), el('button.btn', {type: 'button', onclick: load}, t('acc.retry'))); }
    const rank = m => ['creator', 'editor', 'viewer'].indexOf(m.role), list = r.members.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, FA.lang)), others = list.filter(m => m.id !== me()?.id);
    const row = m => { const mine = m.id === me()?.id, can = boss && !mine;
      const pick = can && el('select', {'aria-label': t('acc.mem.role', {name: m.name}), onchange: async () => { const role = pick.value; pick.disabled = true;
        try { await FA.api('PATCH', `${base}/members/${m.id}`, {role}); m.role = role; FA.toast(t('acc.mem.changed.' + role, {name: m.name})); } catch (e) { pick.value = m.role; FA.toast(say(e)); } pick.disabled = false; pick.focus(); }},
        ['editor', 'viewer'].map(x => el('option', {value: x, selected: m.role === x}, t('acc.role.' + x))));
      return el('li', {}, el('span.acc-name', {}, el('b', {}, mine ? t('acc.you', {name: m.name}) : m.name), m.email ? el('small', {}, m.email) : null),
        can ? el('span.acc-tools', {}, pick, el('button.icon-btn', {type: 'button', 'aria-label': t('acc.mem.remove', {name: m.name}), title: t('acc.mem.remove', {name: m.name}), onclick: () => formSheet({title: t('acc.mem.remove.title', {name: m.name}), nodes: [para(t('acc.mem.remove.text', {name: m.name}))], label: t('acc.remove'), danger: true,
          submit: () => FA.api('DELETE', `${base}/members/${m.id}`), after: async () => { FA.toast(t('acc.mem.removed', {name: m.name})); await load(); }})}, FA.icon('trash'))) : el('span.acc-role', {}, t('acc.role.' + m.role))); };
    const open = i => { const what = i.note ? t('acc.open.for', {note: i.note}) : t('acc.open.nobody');
      return el('li', {}, el('span.acc-name', {}, el('b', {}, what), el('small', {}, t('acc.open.until', {role: t('acc.role.' + i.role), date: date(i.expires)}))),
        el('button.btn', {type: 'button', 'aria-label': t('acc.withdraw.label', {what}), onclick: async () => { try { await FA.api('DELETE', `${base}/invites/${i.id}`); FA.toast(t('acc.withdrawn')); await load(); } catch (e) { FA.toast(say(e)); if (e.code === 'not_found') load(); } }}, t('acc.withdraw'))); };
    box.replaceChildren(...[el('ul', {}, list.map(row)), boss && !others.length ? para(t('acc.mem.alone')) : null,
      r.invites?.length ? el('section', {}, el('h3', {}, t('acc.open')), el('ul', {}, r.invites.map(open))) : null,
      el('dl.acc-explain', {}, ['editor', 'viewer', 'creator'].flatMap(x => [el('dt', {}, t('acc.role.' + x)), el('dd', {}, t('acc.role.' + x + '.sub'))])),
      boss && others.length ? el('button.btn', {type: 'button', onclick: () => handover(fam, others, d)}, FA.icon('acc-hand'), t('acc.hand')) : null].filter(Boolean));
    if (d.open && !d.contains(document.activeElement)) d.querySelector('.sheet-foot button')?.focus();
  }
  load();
};
const inviteSheet = (fam, reloadList) => formSheet({title: t('acc.invite'), f: newForm({role: 'viewer'}), label: t('acc.invite.make'), nodes: f => [roleChoice(f), field(f, 'note', t('acc.invite.note'), {hint: t('acc.invite.note.hint'), maxLength: 80, autocomplete: 'off'})],
  submit: v => FA.api('POST', `/api/families/${fam.id}/invites`, {role: v.role, note: (v.note || '').trim()}), after: r => { linkSheet(fam, r); reloadList(); }});
const linkSheet = (fam, r) => showLink({url: pageAt('invite-' + r.token), name: fam.name, title: t('acc.link.title'), label: t('acc.link'), text: t('acc.link.text', {date: date(r.expires)}), now: t('acc.link.now'), share: t('acc.share.text', {family: fam.name})});
const pageAt = hash => location.origin + location.pathname + '#' + hash;
/* A link that is shown once, to copy or share */
const showLink = ({url, name, title, label, text, now, share: message}) => {
  const input = el('input', {readOnly: true, value: url, 'aria-label': label, onfocus: () => input.select()});
  const status = el('p.acc-text', {role: 'status'});
  const copy = async () => { let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch { input.focus(); input.select(); input.setSelectionRange(0, url.length); try { ok = document.execCommand('copy'); } catch {} }
    status.textContent = t(ok ? 'acc.copied' : 'acc.copy.fail'); };
  const share = navigator.share && el('button.btn', {type: 'button', onclick: () => navigator.share({title: name, text: message, url}).catch(() => {})}, FA.icon('acc-share'), t('acc.share'));
  const d = FA.sheet({title, body: el('div', {}, para(text), el('div.acc-linkbox', {}, input, el('div', {}, el('button.btn.main', {type: 'button', onclick: copy}, FA.icon('acc-copy'), t('acc.copy')), share || null)), status, para(now)),
    foot: [el('button.btn', {type: 'button', onclick: () => d.close()}, t('acc.done'))]});
  d.dataset.form = '1'; d.querySelector('.acc-linkbox button').focus();
};
const helpSignIn = () => formSheet({title: t('acc.help'), label: t('acc.invite.make'), nodes: f => [para(t('acc.help.text')), field(f, 'email', t('acc.email'), {type: 'email', inputMode: 'email', autocomplete: 'off', autocapitalize: 'none'})],
  check: v => only({email: wrong.email(v.email)}),
  submit: async v => { const email = v.email.trim(); try { return {email, ...await FA.api('POST', '/reset-links', {email})}; } catch (e) { throw e.code === 'not_found' ? Object.assign(e, {code: 'no_account', at: 'email'}) : e; } },
  after: r => showLink({url: pageAt('reset-' + r.token), name: t('archive.default'), title: t('acc.link.title'), label: t('acc.help.link'), now: t('acc.help.now'), share: t('acc.help.share'),
    text: t('acc.help.link.text', {email: r.email, time: new Date(r.expires).toLocaleTimeString(FA.lang === 'de' ? 'de-DE' : 'en-GB', {hour: '2-digit', minute: '2-digit'})})})});
const handover = (fam, others, sheet) => formSheet({title: t('acc.hand'), label: t('acc.hand.do'), nodes: f => [para(t('acc.hand.text')),
  el('div.field.acc-field', {}, el('label', {htmlFor: 'acc-to'}, t('acc.hand.to')), el('select', {id: 'acc-to', name: 'userId', onchange: e => { f.v.userId = e.target.value; }}, el('option', {value: ''}, t('acc.hand.pick')), others.map(m => el('option', {value: m.id}, m.name))), errorLine('userId')),
  field(f, 'password', t('acc.password.confirm'), {type: 'password', autocomplete: 'current-password'})],
  check: v => only({userId: v.userId ? null : () => t('acc.hand.pick'), password: wrong.now(v.password)}),
  submit: async v => { await FA.api('POST', `/api/families/${fam.id}/handover`, {userId: v.userId, password: v.password}); return others.find(m => m.id === v.userId); },
  after: async m => { sheet.close(); await reload(); await FA.openFamily(fam.id); FA.toast(t('acc.hand.done', {name: m.name})); }});
const leftFamily = async text => { closeAll(); FA.closeFamily(); await reload(); FA.go('families'); FA.toast(text); };
const leave = fam => formSheet({title: t('acc.leave.title', {family: fam.name}), nodes: [para(t('acc.leave.text'))], label: t('acc.leave'), danger: true,
  submit: () => FA.api('DELETE', `/api/families/${fam.id}/members/${me().id}`), after: () => leftFamily(t('acc.left', {family: fam.name}))});
const deleteFamily = () => { const fam = {...FA.family}, backup = FA.menuItems.map(x => x()).find(x => x?.icon === 'save');
  formSheet({title: t('acc.delfam.title', {family: fam.name}), label: t('acc.delfam'), danger: true, nodes: f => [para(t('acc.delfam.text')),
    backup ? el('div.acc-backup', {}, para(t('acc.delfam.backup.text')), el('button.btn', {type: 'button', onclick: () => backup.run()}, FA.icon('save'), t('acc.delfam.backup'))) : null, field(f, 'name', t('acc.delfam.type', {family: fam.name}), {autocomplete: 'off'})],
    check: v => only({name: (v.name || '').trim() === fam.name.trim() ? null : () => t('acc.delfam.no')}), submit: () => FA.api('DELETE', '/api/families/' + fam.id, {name: fam.name}), after: () => leftFamily(t('acc.delfam.done', {family: fam.name}))}); };

/* ---------- the own account ---------- */
/* Lets password managers know which account a password belongs to. */
const user = () => el('input', {type: 'text', name: 'username', autocomplete: 'username', value: me().email, hidden: true, readOnly: true});
const deleteAccount = () => {
  const own = families().filter(f => f.role === 'creator').map(f => f.name), first = names => FA.sheet({title: t('acc.del.first'), body: el('div', {}, para(t('acc.del.still')), el('ul.acc-own', {}, names.map(n => el('li', {}, n))))});
  if (own.length) return first(own);
  const d = formSheet({title: t('acc.del'), label: t('acc.del'), danger: true, nodes: f => [para(t('acc.del.text')), user(), field(f, 'password', t('acc.password.confirm'), {type: 'password', autocomplete: 'current-password'})],
    check: v => only({password: wrong.now(v.password)}), submit: async v => { try { await FA.api('DELETE', '/api/me', {password: v.password}); return true; } catch (e) { if (e.code !== 'still_creator') throw e; return e.data?.families || []; } },
    after: async r => { if (r !== true) return first(r); await gone(); FA.go('welcome'); FA.toast(t('acc.del.done')); }}); return d;
};
const account = () => FA.actions(me().name, [
  {icon: 'edit', label: t('acc.chname'), run: () => formSheet({title: t('acc.chname'), f: newForm({name: me().name}), label: t('save'), nodes: f => field(f, 'name', t('acc.name'), {autocomplete: 'name', hint: t('acc.name.hint')}), check: v => only({name: wrong.name(v.name)}),
    submit: v => FA.api('PATCH', '/api/me', {name: v.name.trim()}), after: async () => { await reload(); FA.toast(t('acc.name.saved')); }})},
  {icon: 'acc-key', label: t('acc.chpass'), run: () => formSheet({title: t('acc.chpass'), label: t('acc.reset.save'), nodes: f => [user(), field(f, 'current', t('acc.password.now'), {type: 'password', autocomplete: 'current-password'}), field(f, 'password', t('acc.password.new'), {type: 'password', autocomplete: 'new-password', hint: t('acc.rule')}), para(t('acc.reset.text'))],
    check: v => only({current: wrong.now(v.current), password: wrong.fresh(v.password)}), submit: async v => { try { await FA.api('POST', '/api/me/password', {current: v.current, password: v.password}); } catch (e) { if (e.code === 'wrong_password') e.at = 'current'; throw e; } },
    after: () => FA.toast(t('acc.reset.done'))})},
  {icon: 'acc-devices', label: t('acc.others'), sub: t('acc.others.sub'), run: async () => { try { await FA.api('POST', '/api/me/logout-others'); FA.toast(t('acc.others.done')); } catch (e) { FA.toast(say(e)); } }},
  {icon: 'acc-out', label: t('acc.signout'), run: signOut},
  {icon: 'trash', danger: true, label: t('acc.del'), run: deleteAccount},
], el('p.acc-text', {}, t('acc.signedin', {email: me().email})));

FA.menuItems.push(
  () => inFamily() && {icon: 'people', order: 20, label: t('acc.mem'), sub: t(FA.isCreator() ? 'acc.mem.sub.creator' : 'acc.mem.sub'), run: members},
  () => inFamily() && {icon: 'acc-switch', order: 70, label: t('acc.switch'), sub: t('acc.switch.sub'), run: () => FA.go('families')},
  () => me() && {icon: 'person', order: 80, label: me().name, sub: t('acc.me.sub'), run: account},
  () => me()?.owner && {icon: 'acc-key', order: 85, label: t('acc.help'), sub: t('acc.help.sub'), run: helpSignIn},
  () => inFamily() && FA.isCreator() && {icon: 'trash', order: 95, danger: true, label: t('acc.delfam'), sub: t('acc.delfam.sub'), run: deleteFamily});
})();
