/* Accounts and families: the pages welcome, families, invite and reset, and the sheets for members and the own account. */
(() => {
const {el, t} = FA;
FA.strings({
  /* errors, one per code of the API */
  'acc.e.offline': ['No connection. What you typed is still here: check your internet and try again.', 'Keine Verbindung. Deine Eingaben sind noch da: Prüfe dein Internet und versuch es noch einmal.'],
  'acc.e.slow_down': ['Too many tries in a short time. Wait a few minutes, then try again.', 'Zu viele Versuche in kurzer Zeit. Warte ein paar Minuten und versuch es dann noch einmal.'],
  'acc.e.signed_out': ['You are no longer signed in. Sign in again to go on.', 'Du bist nicht mehr angemeldet. Melde dich wieder an, um weiterzumachen.'],
  'acc.e.not_found': ['This was not found. It may have been removed in the meantime.', 'Das wurde nicht gefunden. Vielleicht wurde es inzwischen entfernt.'],
  'acc.e.forbidden': ['You are not allowed to do this. Your role in the family may have changed.', 'Das darfst du nicht. Vielleicht hat sich deine Rolle in der Familie geändert.'],
  'acc.e.bad_origin': ['The page was opened at an address the server does not accept. Open the site at its usual address.', 'Die Seite wurde unter einer Adresse geöffnet, die der Server nicht annimmt. Öffne sie unter der üblichen Adresse.'],
  'acc.e.invalid': ['Something here is not filled in correctly. Check your entries.', 'Hier stimmt etwas nicht. Prüfe deine Eingaben.'],
  'acc.e.invalid.name': ['Enter a name.', 'Gib einen Namen ein.'], 'acc.e.name.long': ['This name is too long.', 'Dieser Name ist zu lang.'],
  'acc.e.invalid.email': ['Enter an email address such as anna@example.org.', 'Gib eine E-Mail-Adresse ein, zum Beispiel anna@example.org.'],
  'acc.e.invalid.username': ['Use 3 to 30 characters: letters a to z, digits, dot, dash and underscore. Start with a letter or digit.', 'Nimm 3 bis 30 Zeichen: Buchstaben a bis z, Ziffern, Punkt, Bindestrich und Unterstrich. Am Anfang steht ein Buchstabe oder eine Ziffer.'],
  'acc.e.user.none': ['Enter a username.', 'Gib einen Benutzernamen ein.'],
  'acc.e.user.chars': ['“{c}” is not possible here. Use letters a to z, digits, dot, dash and underscore.', '„{c}“ geht hier nicht. Nimm Buchstaben a bis z, Ziffern, Punkt, Bindestrich und Unterstrich.'],
  'acc.e.user.space': ['Spaces are not possible here. You can use a dot or a dash instead.', 'Leerzeichen gehen hier nicht. Du kannst stattdessen einen Punkt oder Bindestrich nehmen.'],
  'acc.e.user.start': ['Start with a letter or a digit.', 'Beginne mit einem Buchstaben oder einer Ziffer.'],
  'acc.e.user.short': ['Use at least 3 characters.', 'Nimm mindestens 3 Zeichen.'], 'acc.e.user.long': ['Use at most 30 characters.', 'Nimm höchstens 30 Zeichen.'],
  'acc.e.username_taken': ['This username is not available. Try another one, for example with a number.', 'Dieser Benutzername ist nicht frei. Nimm einen anderen, zum Beispiel mit einer Zahl.'],
  'acc.e.no_person': ['There is nobody with this username. Check how it is spelled, or invite the person by link.', 'Diesen Benutzernamen hat niemand. Prüfe, wie er geschrieben wird, oder lade die Person mit einem Link ein.'],
  'acc.e.no_family': ['No family was found. Check the code or the username. The username must be that of the person who started the family.', 'Keine Familie gefunden. Prüfe den Code oder den Benutzernamen. Es muss der Name der Person sein, die die Familie verwaltet.'],
  'acc.e.need_code': ['This person runs several families. Ask them for the code of the one you want to join.', 'Diese Person verwaltet mehrere Familien. Bitte sie um den Code der Familie, zu der du möchtest.'],
  'acc.e.already_member': ['This person already belongs to the family.', 'Diese Person gehört schon zur Familie.'], 'acc.e.you_belong': ['You already belong to this family.', 'Du gehörst schon zu dieser Familie.'],
  'acc.e.too_many_requests': ['You already have 10 open requests. Withdraw one of them first.', 'Du hast schon 10 offene Anfragen. Zieh zuerst eine davon zurück.'],
  'acc.e.hand_full': ['This person already runs 3 families, and more are not possible. Choose someone else.', 'Diese Person verwaltet schon 3 Familien, mehr sind nicht möglich. Wähle jemand anderen.'],
  'acc.e.ask_gone': ['This request was withdrawn in the meantime.', 'Diese Anfrage wurde inzwischen zurückgezogen.'], 'acc.e.offer_gone': ['This invitation was withdrawn in the meantime.', 'Diese Einladung wurde inzwischen zurückgezogen.'],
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
  'acc.e.too_many_families': ['You can start up to 3 families. Delete one of them first.', 'Du kannst bis zu 3 Familien anlegen. Lösche zuerst eine davon.'],
  'acc.e.still_owner': ['You run this site and can help others sign in again, so your account stays until all other accounts are deleted.', 'Du betreibst diese Seite und kannst anderen beim Anmelden helfen. Dein Konto bleibt deshalb, bis alle anderen Konten gelöscht sind.'],
  'acc.e.no_account': ['There is no account with this email.', 'Mit dieser E-Mail gibt es kein Konto.'],
  'acc.e.expired': ['This link no longer works.', 'Dieser Link funktioniert nicht mehr.'],
  'acc.e.unknown': ['That did not work. The server reported a problem. Try again in a moment.', 'Das hat nicht geklappt. Der Server meldet ein Problem. Versuch es gleich noch einmal.'],
  /* welcome and sign-up */
  'acc.start.claim.text': ['This link puts one account in charge of the site. You can use the account you are signed in with.', 'Dieser Link überträgt einem Konto die Verwaltung der Seite. Du kannst das Konto nehmen, mit dem du angemeldet bist.'],
  'acc.start.claim': ['Run the site with this account', 'Seite mit diesem Konto verwalten'], 'acc.start.claimed': ['Your account now runs this site', 'Dein Konto verwaltet jetzt diese Seite'], 'acc.start.other': ['Sign out and use another account', 'Abmelden und ein anderes Konto nehmen'],
  'acc.start.title': ['Set up your family archive', 'Richte dein Familienarchiv ein'], 'acc.start.text': ['The account you create here runs this site. Then start your family and invite your relatives.', 'Das Konto, das du hier anlegst, verwaltet diese Seite. Danach legst du deine Familie an und lädst deine Verwandten ein.'],
  'acc.title': ['One place for your family’s photos, letters and stories', 'Ein Ort für die Fotos, Briefe und Geschichten deiner Familie'],
  'acc.about': ['Build the family tree together and add pictures, films and documents to each person. Only the members of your family can see it here.',
    'Ihr baut den Stammbaum gemeinsam und legt zu jeder Person Bilder, Filme und Dokumente ab. Sehen können ihn hier nur die Mitglieder deiner Familie.'],
  'acc.about.server': ['Everything is stored in a private database and file store at the hosting service Supabase. The person who runs this site set it up and has access to it.', 'Alles liegt in einer privaten Datenbank und Dateiablage beim Dienst Supabase. Die Person, die diese Seite betreibt, hat sie eingerichtet und Zugang dazu.'],
  'acc.mode': ['Sign in or create an account', 'Anmelden oder Konto anlegen'],
  'acc.signin': ['Sign in', 'Anmelden'], 'acc.signup': ['Create account', 'Konto anlegen'],
  'acc.up.title': ['Create your account', 'Lege dein Konto an'], 'acc.up.text': ['Then you start your family’s archive, or join one that is already here.', 'Danach beginnst du das Archiv deiner Familie oder trittst einem bei, das es hier schon gibt.'],
  'acc.up.have': ['Do you already have an account?', 'Hast du schon ein Konto?'], 'acc.in.have': ['Already have an account?', 'Schon ein Konto?'],
  'acc.user': ['Username', 'Benutzername'], 'acc.user.hint': ['Your relatives find you by it. Letters a to z, digits, dot, dash and underscore.', 'Damit finden dich deine Verwandten. Buchstaben a bis z, Ziffern, Punkt, Bindestrich und Unterstrich.'],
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
  'acc.role.creator': ['Creator', 'Verwaltet die Familie'], 'acc.role.admin': ['Admin', 'Admin'], 'acc.role.editor': ['Can edit', 'Kann bearbeiten'], 'acc.role.viewer': ['Can view', 'Kann ansehen'],
  'acc.role.editor.sub': ['Adds, changes and deletes people, photos and documents.', 'Fügt Personen, Fotos und Dokumente hinzu, ändert und löscht sie.'],
  'acc.role.viewer.sub': ['Sees everything and can save copies, but changes nothing.', 'Sieht alles und kann Kopien speichern, ändert aber nichts.'],
  'acc.role.creator.sub': ['Also chooses the admins, renames, restores, hands over or deletes the family. There is only one.', 'Bestimmt außerdem die Admins und kann die Familie umbenennen, wiederherstellen, übergeben oder löschen. Das ist immer nur eine Person.'],
  'acc.role.admin.sub': ['Can edit, invites people, answers requests and decides who can edit.', 'Kann bearbeiten, lädt Leute ein, beantwortet Anfragen und bestimmt, wer bearbeiten kann.'],
  /* families */
  'acc.fam.title': ['Your families', 'Deine Familien'], 'acc.fam.first': ['Hello {name}, how do you want to begin?', 'Hallo {name}, wie möchtest du beginnen?'],
  'acc.fam.first.text': ['Is nobody in your family here yet? Then start its archive. Otherwise join the family that is already here.', 'Ist noch niemand aus deiner Familie hier? Dann beginne ihr Archiv. Sonst tritt der Familie bei, die es schon gibt.'],
  'acc.fam.user': ['Relatives can also find and invite you. Tell them your username: {name}', 'Verwandte können dich auch finden und einladen. Nenn ihnen deinen Benutzernamen: {name}'],
  'acc.fam.text': ['Choose the one you want to open.', 'Wähle aus, welche du öffnen möchtest.'],
  'acc.fam.start': ['Start a family', 'Familie beginnen'], 'acc.fam.start.text': ['It starts empty. You add the first person and invite your relatives.', 'Am Anfang ist sie leer. Du trägst die erste Person ein und lädst deine Verwandten ein.'],
  'acc.join': ['Join a family', 'Familie beitreten'], 'acc.join.more': ['Join another family', 'Einer weiteren Familie beitreten'], 'acc.join.text': ['Someone there decides about your request before you can see anything.', 'Dort entscheidet jemand über deine Anfrage, bevor du etwas sehen kannst.'],
  'acc.join.field': ['Family code, username or invitation link', 'Familiencode, Benutzername oder Einladungslink'], 'acc.join.hint': ['The code looks like ABCD-EFGH. The username is that of the person who started the family.', 'Der Code sieht aus wie ABCD-EFGH. Der Benutzername ist der von der Person, die die Familie verwaltet.'],
  'acc.join.do': ['Ask to join', 'Beitritt anfragen'], 'acc.join.none': ['Enter a family code, a username or an invitation link.', 'Gib einen Familiencode, einen Benutzernamen oder einen Einladungslink ein.'],
  'acc.e.what': ['This is neither a family code nor a username or an invitation link. Check what you typed.', 'Das ist weder ein Familiencode noch ein Benutzername oder Einladungslink. Prüfe deine Eingabe.'],
  'acc.req.title': ['Your requests', 'Deine Anfragen'], 'acc.req.wait': ['Request sent, waiting for an answer', 'Anfrage gesendet, noch keine Antwort'], 'acc.req.note': ['You can leave this page open: it moves on when your request is accepted.', 'Du kannst diese Seite offen lassen: Sobald deine Anfrage angenommen ist, geht es weiter.'],
  'acc.req.withdrawn': ['Request withdrawn', 'Anfrage zurückgezogen'],
  'acc.off.title': ['Invitations for you', 'Einladungen für dich'], 'acc.off.text': ['Invitation from {by}. {role}.', 'Einladung von {by}. {role}.'], 'acc.accept': ['Accept', 'Annehmen'], 'acc.accept.label': ['Accept: {what}', 'Annehmen: {what}'], 'acc.decline': ['Decline', 'Ablehnen'], 'acc.decline.label': ['Decline: {what}', 'Ablehnen: {what}'],
  'acc.off.declined': ['Invitation declined', 'Einladung abgelehnt'],
  'acc.fam.asks.one': ['1 person asks to join', '1 Person möchte beitreten'], 'acc.fam.asks.many': ['{n} people ask to join', '{n} Personen möchten beitreten'],
  'acc.fam.people.one': ['1 person', '1 Person'], 'acc.fam.people.many': ['{n} people', '{n} Personen'], 'acc.fam.people.none': ['still empty', 'noch leer'],
  'acc.fam.new': ['Start a new family', 'Neue Familie beginnen'], 'acc.fam.name': ['Name of the family', 'Name der Familie'],
  'acc.fam.name.hint': ['For example “The Hartmann family”. You can change it later.', 'Zum Beispiel „Familie Hartmann“. Du kannst ihn später ändern.'],
  'acc.signedin': ['Signed in as {email}', 'Angemeldet als {email}'],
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
  /* the owner of the site decides who may sign up */
  'acc.site.close': ['Stop new sign-ups', 'Neue Konten nicht mehr zulassen'], 'acc.site.close.sub': ['Now: anyone can create an account and start a family', 'Jetzt: Alle können ein Konto anlegen und eine Familie beginnen'],
  'acc.site.open': ['Let anyone sign up', 'Neue Konten für alle zulassen'], 'acc.site.open.sub': ['Now: only people with an invitation can create an account', 'Jetzt: Nur wer eingeladen ist, kann ein Konto anlegen'],
  'acc.site.closed': ['Only people with an invitation can sign up now', 'Ab jetzt können nur Eingeladene ein Konto anlegen'], 'acc.site.opened': ['Anyone can sign up now', 'Ab jetzt können alle ein Konto anlegen'],
  /* the owner of the site helps someone */
  'acc.help': ['Help someone sign in again', 'Jemandem beim Anmelden helfen'], 'acc.help.sub': ['Create a link for a new password', 'Einen Link für ein neues Passwort erstellen'],
  'acc.help.text': ['Did someone forget their password? Enter the email of their account and send them the link you get. You do not see their password.', 'Hat jemand das Passwort vergessen? Gib die E-Mail des Kontos ein und schick der Person den Link, den du bekommst. Das Passwort siehst du nicht.'],
  'acc.help.link': ['Link for a new password', 'Link für ein neues Passwort'], 'acc.help.link.text': ['It works once, until {time}. Send it only to the owner of the account {email}: whoever opens it can choose the password and sign in.', 'Er gilt einmal, bis {time} Uhr. Schick ihn nur der Person, der das Konto {email} gehört: Wer ihn öffnet, kann das Passwort wählen und sich anmelden.'],
  'acc.help.now': ['The link is shown only now. You can create a new one at any time.', 'Der Link wird nur jetzt angezeigt. Du kannst jederzeit einen neuen erstellen.'], 'acc.help.share': ['With this link you can choose a new password for our family archive:', 'Mit diesem Link kannst du ein neues Passwort für unser Familienarchiv wählen:'],
  /* members */
  'acc.mem': ['Family members', 'Familienmitglieder'], 'acc.mem.sub': ['Who can see and edit this archive', 'Wer dieses Archiv sehen und bearbeiten kann'], 'acc.mem.sub.creator': ['Invite people and decide who can edit', 'Leute einladen und bestimmen, wer bearbeiten kann'],
  'acc.you': ['{name} (you)', '{name} (du)'], 'acc.loading': ['Loading', 'Wird geladen'],
  'acc.mem.role': ['Role of {name}', 'Rolle von {name}'], 'acc.mem.changed.editor': ['{name} can edit now', '{name} kann jetzt bearbeiten'], 'acc.mem.changed.admin': ['{name} is an admin now', '{name} ist jetzt Admin'], 'acc.mem.changed.viewer': ['{name} can view now, but not edit', '{name} kann jetzt ansehen, aber nichts ändern'],
  'acc.mem.alone': ['You are the only one here so far.', 'Bisher bist nur du hier.'],
  'acc.mem.remove': ['Remove {name}', '{name} entfernen'], 'acc.mem.remove.title': ['Remove {name}?', '{name} entfernen?'],
  'acc.mem.remove.text': ['{name} can no longer open this archive. Photos and people they added stay.', '{name} kann dieses Archiv dann nicht mehr öffnen. Hinzugefügte Fotos und Personen bleiben.'], 'acc.remove': ['Remove', 'Entfernen'], 'acc.mem.removed': ['{name} removed', '{name} entfernt'],
  'acc.ask': ['Requests to join', 'Beitrittsanfragen'], 'acc.ask.role': ['Role for {name}', 'Rolle für {name}'], 'acc.ask.in': ['{name} belongs to the family now', '{name} gehört jetzt zur Familie'], 'acc.ask.no': ['Request declined', 'Anfrage abgelehnt'],
  'acc.sent': ['Invited by username', 'Mit Benutzernamen eingeladen'], 'acc.sent.wait': ['{user}, {role}, no answer yet', '{user}, {role}, noch keine Antwort'],
  'acc.code': ['Family code', 'Familiencode'], 'acc.code.text': ['Whoever has this code can ask to join. The creator and the admins decide who gets in.', 'Wer diesen Code hat, kann um Beitritt bitten. Darüber entscheiden die Admins und die Person, die die Familie verwaltet.'],
  'acc.code.new': ['New code', 'Neuer Code'], 'acc.code.new.title': ['Make a new code?', 'Neuen Code erstellen?'], 'acc.code.new.text': ['The old code stops working at once. Requests that were already sent stay.', 'Der alte Code gilt dann sofort nicht mehr. Schon gesendete Anfragen bleiben.'], 'acc.code.new.done': ['The new code is {code}', 'Der neue Code ist {code}'],
  'acc.code.share': ['Join our family archive “{family}”: create an account on the page and enter the family code {code}.', 'Komm in unser Familienarchiv „{family}“: Leg auf der Seite ein Konto an und gib den Familiencode {code} ein.'],
  'acc.copied.code': ['Code copied', 'Code kopiert'], 'acc.copy.code.fail': ['Copying is blocked here. The code is selected, copy it by hand.', 'Kopieren ist hier gesperrt. Der Code ist markiert, kopiere ihn von Hand.'],
  'acc.open': ['Open invitation links', 'Offene Einladungslinks'], 'acc.open.for': ['For {note}', 'Für {note}'], 'acc.open.nobody': ['Invitation without a note', 'Einladung ohne Notiz'],
  'acc.open.until': ['{role}, valid until {date}', '{role}, gültig bis {date}'], 'acc.withdraw': ['Withdraw', 'Zurückziehen'], 'acc.withdraw.label': ['Withdraw: {what}', 'Zurückziehen: {what}'], 'acc.withdrawn': ['Invitation withdrawn', 'Einladung zurückgezogen'],
  'acc.invite': ['Add someone', 'Jemanden hinzufügen'], 'acc.add.way': ['How to invite', 'Art der Einladung'], 'acc.add.user': ['By username', 'Mit Benutzername'], 'acc.add.link': ['By link', 'Mit Link'],
  'acc.add.user.text': ['For someone who already has an account here.', 'Für alle, die hier schon ein Konto haben.'], 'acc.add.link.text': ['For everyone else. You send the link yourself, and the person can create an account with it.', 'Für alle anderen. Du schickst den Link selbst, und die Person kann damit ein Konto anlegen.'],
  'acc.find.hint': ['Enter the exact username. The person finds it in the menu under their own name.', 'Gib den genauen Benutzernamen ein. Die Person findet ihn im Menü unter ihrem Namen.'], 'acc.find': ['Search', 'Suchen'], 'acc.find.you': ['This is your own username.', 'Das ist dein eigener Benutzername.'],
  'acc.offer.send': ['Send invitation', 'Einladung senden'], 'acc.offer.sent': ['Invitation sent. {name} sees it here after signing in.', 'Einladung gesendet. {name} sieht sie hier nach dem Anmelden.'], 'acc.offer.joined': ['{name} had asked to join and belongs to the family now', '{name} hatte schon angefragt und gehört jetzt zur Familie'],
  'acc.invite.role': ['What may this person do?', 'Was darf diese Person?'], 'acc.invite.note': ['Who is it for? (optional)', 'Für wen ist sie? (freiwillig)'],
  'acc.invite.note.hint': ['Helps you tell open invitations apart.', 'Damit du offene Einladungen auseinanderhältst.'], 'acc.invite.make': ['Create link', 'Link erstellen'],
  'acc.link.title': ['Send this link', 'Schick diesen Link'], 'acc.link': ['Invitation link', 'Einladungslink'],
  'acc.link.text': ['It works once, until {date}. Send it only to the person you want to invite, because whoever opens it first can join.', 'Er gilt einmal, bis {date}. Schick ihn nur der Person, die du einladen möchtest, denn wer ihn zuerst öffnet, kann beitreten.'],
  'acc.link.now': ['The link is shown only now. If it gets lost, withdraw the invitation and create a new one.', 'Der Link wird nur jetzt angezeigt. Geht er verloren, zieh die Einladung zurück und erstelle eine neue.'],
  'acc.copy': ['Copy', 'Kopieren'], 'acc.copied': ['Copied', 'Kopiert'], 'acc.copy.fail': ['Copying is blocked here. The link is selected, copy it by hand.', 'Kopieren ist hier gesperrt. Der Link ist markiert, kopiere ihn von Hand.'], 'acc.share': ['Share', 'Teilen'], 'acc.done': ['Done', 'Fertig'],
  'acc.share.text': ['Here is your invitation to our family archive “{family}”:', 'Hier ist deine Einladung in unser Familienarchiv „{family}“:'],
  'acc.hand': ['Hand over the family', 'Familie übergeben'], 'acc.hand.text': ['The person you choose becomes the creator, and you become an admin. Only the new creator can undo this.', 'Die ausgewählte Person verwaltet dann die Familie, und du wirst Admin. Rückgängig machen kann das nur sie.'],
  'acc.hand.to': ['Hand over to', 'Übergeben an'], 'acc.hand.pick': ['Choose a person', 'Wähle eine Person'], 'acc.hand.do': ['Hand over', 'Übergeben'], 'acc.hand.done': ['{name} is the creator now', '{name} verwaltet jetzt die Familie'], 'acc.password.confirm': ['Your password, to confirm', 'Dein Passwort zur Bestätigung'],
  'acc.leave': ['Leave family', 'Familie verlassen'], 'acc.leave.title': ['Leave “{family}”?', '„{family}“ verlassen?'], 'acc.leave.text': ['You can no longer open this archive. To come back you need a new invitation. What you added stays.', 'Du kannst dieses Archiv dann nicht mehr öffnen. Zum Zurückkommen brauchst du eine neue Einladung. Was du hinzugefügt hast, bleibt.'], 'acc.left': ['You left “{family}”', 'Du hast „{family}“ verlassen'],
  /* account */
  'acc.switch': ['Switch family', 'Familie wechseln'], 'acc.switch.sub': ['Open, start or join another family', 'Eine andere Familie öffnen, beginnen oder ihr beitreten'], 'acc.me.sub': ['Your account, sign out', 'Dein Konto, abmelden'],
  'acc.chuser': ['Change username', 'Benutzernamen ändern'], 'acc.user.saved': ['Your username is {name} now', 'Dein Benutzername ist jetzt {name}'],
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
const KNOWN = ['offline', 'slow_down', 'signed_out', 'not_found', 'forbidden', 'bad_origin', 'invalid', 'weak_password', 'email_taken', 'signups_closed', 'wrong_login', 'wrong_password', 'still_creator', 'still_owner', 'too_many_families', 'no_account', 'expired',
  'username_taken', 'no_person', 'no_family', 'need_code', 'already_member', 'you_belong', 'too_many_requests', 'hand_full', 'ask_gone', 'offer_gone', 'what'];
const say = e => { const c = e?.code || e?.message, f = e?.data?.field; if (!KNOWN.includes(c)) console.error(e);
  return c === 'invalid' && ['name', 'email', 'note', 'username'].includes(f) ? t('acc.e.invalid.' + f) : c === 'invalid' && f === 'password' ? t('acc.e.weak_password') : t('acc.e.' + (KNOWN.includes(c) ? c : 'unknown')); };
/* The same error, told in other words */
const as = (e, codes, at) => codes[e.code] ? Object.assign(e, {code: codes[e.code], at}) : e;
const FIELD = {email_taken: 'email', username_taken: 'username', weak_password: 'password', wrong_login: 'password', wrong_password: 'password'};
let nth = 0;
const field = (f, name, label, {hint, type = 'text', live, ...props} = {}) => {
  const id = 'acc-' + name + ++nth, secret = type === 'password', shown = () => secret && f.show?.[name];
  const input = el('input', {id, name, type: shown() ? 'text' : type, value: f.v[name] ?? '', 'aria-describedby': (hint ? id + '-h ' : '') + id + '-e', oninput: () => { f.v[name] = input.value; const bad = live?.(input.value, input); if (bad || f.err[name]) { bad ? f.err[name] = bad : delete f.err[name]; paint(input.form, f); } }, ...props});
  if (secret || props.spellcheck) for (const [k, v] of [['autocapitalize', 'none'], ['autocorrect', 'off'], ['spellcheck', 'false']]) input.setAttribute(k, v);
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
const makeForm = (f, nodes, {check, submit, button, id, quiet}) => {
  const form = f.form = el('form.acc-form', {id, noValidate: true, onsubmit: async e => {
    e.preventDefault(); if (f.busy) return; f.err = check?.(f.v) || {}; paint(form, f, true); if (Object.keys(f.err).length) return;
    const b = document.querySelectorAll(`button[form="${id}"]`), all = [...form.querySelectorAll('button[type=submit]'), ...b]; f.busy = true; all.forEach(x => x.setAttribute('aria-busy', 'true'));
    try { await submit(f.v, form); } catch (x) { fail(f, form.isConnected ? form : f.form, x); } finally { f.busy = false; all.forEach(x => x.removeAttribute('aria-busy')); }
  }}, nodes, errorLine('_'), button ? el(quiet ? 'button.btn.acc-wide' : 'button.btn.main.acc-wide', {type: 'submit'}, button) : null);
  paint(form, f); return form;
};
/* A username as the server keeps it. at() is how it is shown. */
const handle = v => (v || '').trim().replace(/^@/, '').toLowerCase(), at = name => '@' + name;
/* "Jörg Müller" → joerg.mueller */
const suggest = name => { const u = name.trim().toLowerCase().replace(/[äöüß]/g, c => ({ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss'}[c])).normalize('NFD').replace(/[^a-z0-9\s._-]/g, '').replace(/\s+/g, '.').replace(/^[._-]+/, '').slice(0, 30).replace(/[._-]+$/, '');
  return u && u.length < 3 ? u + '.' + new Date().getFullYear() : u; };
const plain = {autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', autocorrect: 'off'};
const userField = (f, props) => field(f, 'username', t('acc.user'), {hint: t('acc.user.hint'), live: wrong.typing, ...plain, ...props});
/* Name and username of a new account. The username follows the name until the person changes it. */
const nameFields = f => { const user = userField(f, {live: v => { f.own = !!v; return wrong.typing(v); }}), input = user.querySelector('input');
  return [field(f, 'name', t('acc.name'), {autocomplete: 'name', hint: t('acc.name.hint'), live: v => { if (!f.own) { f.v.username = input.value = suggest(v); if (f.err.username) { delete f.err.username; paint(input.form, f); } } }}), user]; };
const wrong = {
  name: (v, max = 80) => !v?.trim() ? () => t('acc.e.invalid.name') : v.trim().length > max ? () => t('acc.e.name.long') : null,
  email: v => /^\S+@\S+\.\S+$/.test(v?.trim() || '') ? null : () => t('acc.e.invalid.email'),
  fresh: v => (v || '').length < 10 ? () => t('acc.e.short', {n: (v || '').length}) : v.length > 200 ? () => t('acc.e.long') : null,
  /* What cannot be right however it goes on, for telling while typing */
  typing: v => { const c = handle(v).match(/[^a-z0-9._-]/u)?.[0]; return !c ? /^[._-]/.test(handle(v)) ? () => t('acc.e.user.start') : null : /\s/.test(c) ? () => t('acc.e.user.space') : () => t('acc.e.user.chars', {c}); },
  username: v => !handle(v) ? () => t('acc.e.user.none') : wrong.typing(v) || (handle(v).length < 3 ? () => t('acc.e.user.short') : handle(v).length > 30 ? () => t('acc.e.user.long') : null),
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
const me = () => FA.me?.user, config = () => FA.me?.config || {}, families = () => FA.me?.families || [], offers = () => FA.me?.offers || [], requests = () => FA.me?.requests || [];
const pages = {};
/* draw(state, arg) returns {title, text: [nodes], paper: [nodes]}. The state lasts as long as the page and its argument stay. */
const page = (name, start, draw) => {
  const p = pages[name] = {};
  FA.page(name, (root, arg) => {
    if (!p.s || p.arg !== arg) { p.s = start(arg); p.arg = arg; p.key = null; }
    p.root = root; const key = JSON.stringify([FA.lang, me(), families(), offers(), requests(), config(), p.s.turn]);
    if (p.key === key && p.node?.isConnected && root.contains(p.node)) return;
    const fresh = !p.key, had = p.s.focus, top = p.node?.querySelector('.acc-scroll')?.scrollTop || 0; p.key = key;
    const c = draw(p.s, arg); if (!c) { p.key = null; return; }
    p.node = el('div.acc-page.acc-page-' + name, {onfocusin: e => { p.s.focus = e.target.name || null; }}, FA.backdrop?.() || null,
      el('div.acc-scroll', {}, el('div.acc-wrap', {}, el('div.acc-intro', {}, el('h2', {tabIndex: -1}, c.title), c.text), el('div.acc-paper', {}, c.paper))));
    root.replaceChildren(p.node); p.node.querySelector('.acc-scroll').scrollTop = top;
    if (document.activeElement === document.body && !document.querySelector('dialog[open]')) { const i = !fresh && had && p.node.querySelector(`[name="${had}"]`); (i || p.node.querySelector('h2')).focus({preventScroll: true}); if (i?.type === 'text') i.setSelectionRange(i.value.length, i.value.length); }
  });
  p.redraw = change => { if (!p.s) return; Object.assign(p.s, change); p.s.turn = (p.s.turn || 0) + 1; if (p.node?.isConnected) FA.render(); };
  return p;
};
const away = (name, arg) => { setTimeout(() => FA.go(name, arg)); return null; };
const reload = () => FA.loadMe(), inFamily = () => me() && FA.family && FA.route.view !== 'page';
/* Leaving a page forgets what was typed there, passwords above all. */
addEventListener('hashchange', () => { for (const k in pages) if (FA.route.page !== k) pages[k].s = pages[k].key = null; });

/* Sign in, create an account, or read how to get a new password; also used inside an invitation. s: {mode, f}. The pages #welcome and #signup have one of the two each, the others offer both. */
const authPanel = (p, {invite, setup, done}) => {
  const alone = !invite && !setup;
  const s = p.s, f = s.f, turn = mode => { s.focus = null; f.err = {}; p.redraw({mode}); p.node?.querySelector('.acc-paper input,.acc-paper h3')?.focus(); };
  const email = () => field(f, 'email', t('acc.email'), {type: 'email', inputMode: 'email', autocomplete: s.mode === 'up' ? 'email' : 'username', autocapitalize: 'none'});
  const back = el('button.acc-link', {type: 'button', onclick: () => turn('in')}, t('acc.back'));
  if (s.mode === 'forgot') return [el('h3', {tabIndex: -1}, t('acc.forgot')), para(t('acc.forgot.text')), invite ? para(t('acc.forgot.invite')) : null, back];
  const tab = (mode, label) => el('button', {type: 'button', 'aria-pressed': String(s.mode === mode), onclick: () => s.mode !== mode && turn(mode)}, label);
  const tabs = el('div.acc-tabs', {role: 'group', 'aria-label': t('acc.mode')}, tab('in', t('acc.signin')), tab('up', t('acc.signup')));
  const signIn = alone && el('p.acc-who.acc-rule', {}, el('span', {}, t('acc.up.have')), el('button.acc-link', {type: 'button', onclick: () => FA.go('welcome')}, t('acc.signin')));
  if (s.mode === 'up' && alone && config().signups === 'invite') return [el('h3', {tabIndex: -1}, t('acc.closed.title')), para(t('acc.closed.text')), signIn];
  const send = (path, body) => async v => { await FA.api('POST', path, body(v)); await done(); f.v = {}; };
  if (s.mode === 'up') return [alone ? null : tabs, makeForm(f, [nameFields(f), email(), field(f, 'password', t('acc.password'), {type: 'password', autocomplete: 'new-password', hint: t('acc.rule')})], {
    button: t(invite ? 'acc.signup.join' : 'acc.signup'), check: v => only({name: wrong.name(v.name), username: wrong.username(v.username), email: wrong.email(v.email), password: wrong.fresh(v.password)}),
    submit: send('/api/signup', v => ({name: v.name.trim(), username: handle(v.username), email: v.email.trim(), password: v.password, ...(invite ? {invite} : {}), ...(setup ? {setup} : {})}))}), signIn];
  return [alone ? [el('button.btn.main.acc-wide', {type: 'button', onclick: () => FA.go('signup')}, t('acc.signup')), el('h3.acc-rule', {tabIndex: -1}, t('acc.in.have'))] : tabs, makeForm(f, [email(), field(f, 'password', t('acc.password'), {type: 'password', autocomplete: 'current-password'})], {quiet: alone,
    button: t(invite ? 'acc.signin.join' : 'acc.signin'), check: v => only({email: wrong.email(v.email), password: wrong.now(v.password)}),
    submit: send('/api/login', v => ({email: v.email.trim(), password: v.password}))}),
    el('button.acc-link', {type: 'button', onclick: () => turn('forgot')}, t('acc.forgot'))];
};

let wantForgot = false; /* the welcome page opens on "forgot password" */
const welcome = page('welcome', () => { const mode = wantForgot ? 'forgot' : 'in'; wantForgot = false; return {mode, f: newForm()}; }, s => {
  if (me() && !s.f.busy) return away('families');
  return {title: t('acc.title'), text: [el('p', {}, t('acc.about')), el('p', {}, t('acc.about.server'))], paper: authPanel(welcome, {done: async () => { await reload(); await FA.home(); }})};
});

const signup = page('signup', () => ({mode: 'up', f: newForm()}), s => {
  if (me() && !s.f.busy) return away('families');
  return {title: t('acc.up.title'), text: [el('p', {}, t('acc.up.text'))], paper: authPanel(signup, {done: async () => { await reload(); await FA.home(); }})};
});

/* The link for the account that runs the site: a new one, or one that is there already. */
const start = page('start', () => ({mode: 'up', f: newForm()}), (s, token) => {
  if (me()?.owner && !s.f.busy) return away('families');
  if (me() && !s.f.busy) return {title: t('acc.start.title'), text: [el('p', {}, t('acc.start.claim.text'))], paper: [para(t('acc.signedin', {email: me().email})),
    act(t('acc.start.claim'), t('acc.start.claim'), async () => { await FA.api('POST', '/site/owner', {token}); await reload(); await FA.home(); FA.toast(t('acc.start.claimed')); }, true),
    el('button.acc-link', {type: 'button', onclick: e => signOut(e, () => FA.render())}, t('acc.start.other'))]};
  return {title: t('acc.start.title'), text: [el('p', {}, t('acc.start.text'))], paper: authPanel(start, {setup: token, done: async () => { await reload(); if (me()?.owner) await FA.home(); else { s.f.busy = false; start.redraw({}); } }})};
});

/* Each family is a small print with a linden twig, turned a little differently. */
const print = f => { let h = 7; for (const c of f.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return el('span.acc-print', {'aria-hidden': 'true', style: `--turn:${h % 80 - 40}deg;--flip:${h & 128 ? -1 : 1}`}, FA.sprig?.() || null); };
/* A button that answers something: it works once at a time, tells what went wrong, and shows the new state either way. */
const act = (label, name, run, main) => { const b = el(main ? 'button.btn.main' : 'button.btn', {type: 'button', 'aria-label': name, onclick: async () => { if (b.getAttribute('aria-busy')) return; b.setAttribute('aria-busy', 'true'); try { await run(); } catch (e) { FA.toast(say(e)); } b.removeAttribute('aria-busy'); }}, label); return b; };
const refresh = async () => { await reload(); FA.render(); };
const welcomeTo = async family => { await reload(); if (await FA.openFamily(family.id)) FA.toast(t('acc.inv.welcome', {family: family.name})); };
/* What someone may enter to join: a link (also inside a longer message), a code, or a username */
const LINK = /(?:^|#)invite-([\w-]{43})(?![\w-])/, CODE = /^[A-HJ-NP-Z2-9]{8}$/;
async function askToJoin(v, s) {
  const text = v.join.trim(), link = LINK.exec(text); if (link) return FA.go('invite', link[1]);
  const code = text.replace(/[\s-]/g, '').toUpperCase(), shown = /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(text), name = wrong.username(text) ? null : handle(text), ways = [CODE.test(code) && !text.startsWith('@') && {code}, !shown && name && {username: name}].filter(Boolean);
  if (!ways.length) throw Object.assign(new Error('what'), {code: 'what', at: 'join'});
  /* Eight letters can be either */
  for (const [i, way] of ways.entries()) try {
    const r = await FA.api('POST', '/requests', way); s.f.join.v = {};
    if (r.joined) { await reload(); return await welcomeTo(families().find(f => f.id === r.familyId) || {id: r.familyId, name: ''}); }
    s.open = null; await refresh(); home.node?.querySelector('.acc-waiting')?.scrollIntoView({block: 'nearest'}); return;
  } catch (e) { if (e.code !== 'no_family' || i === ways.length - 1) throw Object.assign(as(e, {already_member: 'you_belong', invalid: 'no_family'}), {at: 'join'}); }
}
const home = page('families', () => ({f: {start: newForm(), join: newForm()}}), s => {
  if (!me()) return away('welcome');
  if (!s.fresh) { s.fresh = true; reload().then(() => FA.route.page === 'families' && FA.render()).catch(() => {}); } /* roles and numbers may have changed */
  const list = families(), first = !list.length, {start: sf, join: jf} = s.f;
  const start = () => makeForm(sf, [field(sf, 'name', t('acc.fam.name'), {hint: t('acc.fam.name.hint'), autocomplete: 'off'})], {button: t('acc.fam.start'), check: v => only({name: wrong.name(v.name)}),
    submit: async v => { const {family} = await FA.api('POST', '/api/families', {name: v.name.trim()}); await reload(); sf.v = {}; s.open = null; await FA.openFamily(family.id); }});
  const join = () => makeForm(jf, [field(jf, 'join', t('acc.join.field'), {hint: t('acc.join.hint'), ...plain, live: v => { const link = LINK.exec(v); if (link) FA.go('invite', link[1]); }})], {button: t('acc.join.do'), check: v => only({join: v.join?.trim() ? null : () => t('acc.join.none')}), submit: v => askToJoin(v, s)});
  const part = (title, text, form) => el('section.acc-way', {}, el('h3', {}, title), text ? para(text) : null, form);
  const opener = (open, icon, label) => el('button.btn.acc-wide', {type: 'button', onclick: () => { home.redraw({open}); home.node.querySelector('.acc-way input')?.focus(); }}, FA.icon(icon), label);
  const invited = offers().length ? el('section.acc-asks', {}, el('h3', {}, t('acc.off.title')), el('ul', {}, offers().map(o => el('li', {}, el('span.acc-name', {}, el('b', {}, o.name), el('small', {}, t('acc.off.text', {by: o.by, role: t('acc.role.' + o.role)}))),
    el('span.acc-answer', {}, act(t('acc.accept'), t('acc.accept.label', {what: o.name}), async () => { try { await welcomeTo((await FA.api('POST', '/offers/' + o.family)).family); } catch (e) { if (e.code === 'expired') await refresh(); throw as(e, {expired: 'offer_gone'}); } }, true),
      act(t('acc.decline'), t('acc.decline.label', {what: o.name}), async () => { await FA.api('DELETE', '/offers/' + o.family); await refresh(); FA.toast(t('acc.off.declined')); })))))) : null;
  const waiting = requests().length ? el('section.acc-asks.acc-waiting', {}, el('h3', {}, t('acc.req.title')), el('ul', {}, requests().map(r => el('li', {}, el('span.acc-name', {}, el('b', {}, r.to), el('small', {}, t('acc.req.wait'))),
    act(t('acc.withdraw'), t('acc.withdraw.label', {what: r.to}), async () => { try { await FA.api('DELETE', '/requests/' + r.id); } catch (e) { if (e.code !== 'not_found') throw e; } await refresh(); FA.toast(t('acc.req.withdrawn')); })))), el('p.acc-hint', {}, t('acc.req.note'))) : null;
  const whole = el('p.acc-who', {}, el('span', {}, t('acc.signedin', {email: me().email})), el('button.acc-link', {type: 'button', onclick: signOut}, t('acc.signout')));
  const known = el('p', {}, t('acc.fam.user', {name: at(me().username)}));
  if (first) return {title: t('acc.fam.first', {name: me().name}), text: [el('p', {}, t('acc.fam.first.text')), known], paper: [invited, waiting,
    part(t('acc.fam.start'), t('acc.fam.start.text'), start()), part(t('acc.join'), t('acc.join.text'), join()), whole]};
  return {title: t('acc.fam.title'), text: [el('p', {}, t('acc.fam.text')), known], paper: [invited,
    el('ul.acc-families', {}, list.map(f => el('li', {}, el('button', {type: 'button', onclick: () => FA.openFamily(f.id)}, print(f),
      el('span', {}, el('b', {}, f.name), el('small', {}, t('acc.role.' + f.role)), el('small', {}, f.people ? FA.tn('acc.fam.people', f.people) : t('acc.fam.people.none')), f.pending ? el('small.acc-news', {}, FA.tn('acc.fam.asks', f.pending)) : null))))),
    waiting, s.open === 'start' ? part(t('acc.fam.new'), '', start()) : opener('start', 'plus', t('acc.fam.new')), s.open === 'join' ? part(t('acc.join.more'), t('acc.join.text'), join()) : opener('join', 'people', t('acc.join.more')), whole]};
});
/* While the page is open: offers appear, and after an accepted request it moves on, unless something is being typed. */
let looking = false;
async function lookAgain() {
  if (looking || FA.route.page !== 'families' || !me() || document.hidden) return; looking = true;
  try {
    const had = families().map(f => f.id), asked = requests().length, s = home.s; await reload(); if (FA.route.page !== 'families' || home.s !== s) return;
    const got = families().find(f => !had.includes(f.id)), typing = [s?.f.start, s?.f.join].some(f => f?.busy || Object.values(f?.v || {}).some(Boolean));
    if (got && requests().length < asked && !typing && !document.querySelector('dialog[open]')) await welcomeTo(got); else FA.render();
  } catch (e) { if (e.code !== 'offline') console.warn(e); } finally { looking = false; }
}
setInterval(lookAgain, 20000); document.addEventListener('visibilitychange', lookAgain);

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
async function signOut(event, next = () => FA.go('welcome')) { try { await FA.api('POST', '/api/logout'); } catch (e) { if (e.code !== 'signed_out') return FA.toast(say(e)); }
  await gone(); next(); }
/* Forget what the pages remember about the last person, then load who is signed in now. */
async function gone() { closeAll(); for (const k in pages) { pages[k].s = pages[k].key = null; } FA.closeFamily(); await reload(); }
FA.signedOut = () => { closeAll(); FA.toast(t('acc.ended')); };

/* ---------- members ---------- */
const date = v => new Date(v).toLocaleDateString(FA.lang === 'de' ? 'de-DE' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
const roleChoice = f => el('fieldset.acc-roles', {}, el('legend', {}, t('acc.invite.role')), ['viewer', 'editor'].map(r => el('label', {}, el('input', {type: 'radio', name: 'role', value: r, checked: f.v.role === r, onchange: () => { f.v.role = r; }}),
  el('span', {}, el('b', {}, t('acc.role.' + r)), el('small', {}, t('acc.role.' + r + '.sub'))))));
const ROLES = ['creator', 'admin', 'editor', 'viewer'];
const options = (roles, now) => roles.map(x => el('option', {value: x, selected: now === x}, t('acc.role.' + x)));
/* Copies, or at least selects the text of the input. The answer appears in status. */
const copyFrom = async (input, status, done, failed) => { let ok = false; try { await navigator.clipboard.writeText(input.value); ok = true; } catch { input.focus(); input.select(); input.setSelectionRange(0, input.value.length); try { ok = document.execCommand('copy'); } catch {} }
  status.textContent = t(ok ? done : failed); };
const members = () => {
  /* The server decides the same way: admins invite, answer requests and look after editors and viewers; the creator also after admins, the code and the family itself. */
  const fam = {...FA.family}, base = '/api/families/' + fam.id, box = el('div.acc-members', {}), boss = FA.isCreator(), runs = FA.isAdmin(); let all = [];
  const d = FA.sheet({title: t('acc.mem'), body: box, foot: [boss ? null : el('button.btn.danger', {type: 'button', onclick: () => leave(fam)}, FA.icon('acc-out'), t('acc.leave')),
    runs ? el('button.btn.main', {type: 'button', onclick: () => addSheet(fam, all, load)}, FA.icon('plus'), t('acc.invite')) : null]});
  async function load() {
    if (!box.firstChild) box.append(el('p.acc-text', {role: 'status'}, t('acc.loading')));
    let r; try { r = await FA.api('GET', base + '/members'); } catch (e) { return box.replaceChildren(el('p.acc-error', {role: 'alert'}, say(e)), el('button.btn', {type: 'button', onclick: load}, t('acc.retry'))); }
    const rank = m => ROLES.indexOf(m.role), list = all = r.members.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, FA.lang)), others = list.filter(m => m.id !== me()?.id);
    if (r.requests && FA.family?.id === fam.id) FA.setPending(r.requests.length);
    const who = (m, name = m.name) => el('span.acc-name', {}, el('b', {}, name), el('small', {}, at(m.username)), m.email ? el('small', {}, m.email) : null);
    const row = m => { const mine = m.id === me()?.id, can = !mine && (boss || (runs && ['editor', 'viewer'].includes(m.role)));
      const pick = can && el('select', {'aria-label': t('acc.mem.role', {name: m.name}), onchange: async () => { const role = pick.value; pick.disabled = true;
        try { await FA.api('PATCH', `${base}/members/${m.id}`, {role}); FA.toast(t('acc.mem.changed.' + role, {name: m.name})); await load(); [...box.querySelectorAll('.acc-tools select')].find(x => x.dataset.id === m.id)?.focus(); } catch (e) { pick.value = m.role; pick.disabled = false; FA.toast(say(e)); pick.focus(); } }},
        options(boss ? ['admin', 'editor', 'viewer'] : ['editor', 'viewer'], m.role)); if (pick) pick.dataset.id = m.id;
      return el('li', {}, who(m, mine ? t('acc.you', {name: m.name}) : m.name),
        can ? el('span.acc-tools', {}, pick, el('button.icon-btn', {type: 'button', 'aria-label': t('acc.mem.remove', {name: m.name}), title: t('acc.mem.remove', {name: m.name}), onclick: () => formSheet({title: t('acc.mem.remove.title', {name: m.name}), nodes: [para(t('acc.mem.remove.text', {name: m.name}))], label: t('acc.remove'), danger: true,
          submit: () => FA.api('DELETE', `${base}/members/${m.id}`), after: async () => { FA.toast(t('acc.mem.removed', {name: m.name})); await load(); }})}, FA.icon('trash'))) : el('span.acc-role', {}, t('acc.role.' + m.role))); };
    /* Answers go to the server, then the list is read again, also if someone else was faster. */
    const answer = (send, done, gone) => async () => { try { await send(); FA.toast(t(...done)); } catch (e) { if (['expired', 'not_found'].includes(e.code)) load(); throw as(e, {expired: gone, not_found: gone}); } await load(); };
    const ask = a => { const role = el('select', {'aria-label': t('acc.ask.role', {name: a.name})}, options(['viewer', 'editor'], 'viewer')), url = `${base}/requests/${a.id}`;
      return el('li', {}, who(a), el('span.acc-answer', {}, role, act(t('acc.accept'), t('acc.accept.label', {what: a.name}), answer(() => FA.api('POST', url, {role: role.value}), ['acc.ask.in', {name: a.name}], 'ask_gone'), true),
        act(t('acc.decline'), t('acc.decline.label', {what: a.name}), answer(() => FA.api('DELETE', url), ['acc.ask.no'], 'ask_gone')))); };
    const offer = o => el('li', {}, el('span.acc-name', {}, el('b', {}, o.name), el('small', {}, t('acc.sent.wait', {user: at(o.username), role: t('acc.role.' + o.role)}))),
      act(t('acc.withdraw'), t('acc.withdraw.label', {what: o.name}), answer(() => FA.api('DELETE', `${base}/offers/${o.id}`), ['acc.withdrawn'], 'not_found')));
    const open = i => { const what = i.note ? t('acc.open.for', {note: i.note}) : t('acc.open.nobody');
      return el('li', {}, el('span.acc-name', {}, el('b', {}, what), el('small', {}, t('acc.open.until', {role: t('acc.role.' + i.role), date: date(i.expires)}))),
        act(t('acc.withdraw'), t('acc.withdraw.label', {what}), answer(() => FA.api('DELETE', `${base}/invites/${i.id}`), ['acc.withdrawn'], 'not_found'))); };
    const part = (title, rows, node) => rows?.length ? el('section', {}, el('h3', {}, t(title)), el('ul', {}, rows.map(node))) : null;
    box.replaceChildren(...[part('acc.ask', r.requests, ask), r.requests?.length ? el('h3', {}, t('acc.mem')) : null, el('ul', {}, list.map(row)), runs && !others.length ? para(t('acc.mem.alone')) : null,
      part('acc.sent', r.offers, offer), part('acc.open', r.invites, open), r.code ? codeBox(fam, r.code, boss, load) : null,
      el('dl.acc-explain', {}, [...ROLES].reverse().flatMap(x => [el('dt', {}, t('acc.role.' + x)), el('dd', {}, t('acc.role.' + x + '.sub'))])),
      boss && others.length ? el('button.btn', {type: 'button', onclick: () => handover(fam, others, d)}, FA.icon('acc-hand'), t('acc.hand')) : null].filter(Boolean));
    if (d.open && !d.contains(document.activeElement)) d.querySelector('.sheet-foot button')?.focus();
  }
  load();
};
const codeBox = (fam, code, boss, reloadList) => {
  const input = el('input', {readOnly: true, value: code, 'aria-label': t('acc.code'), onfocus: () => input.select()}), status = el('p.acc-text', {role: 'status'});
  return el('section.acc-code', {}, el('h3', {}, t('acc.code')), para(t('acc.code.text')), el('div.acc-linkbox', {}, input, el('div', {},
    el('button.btn', {type: 'button', onclick: () => copyFrom(input, status, 'acc.copied.code', 'acc.copy.code.fail')}, FA.icon('acc-copy'), t('acc.copy')),
    navigator.share ? el('button.btn', {type: 'button', onclick: () => navigator.share({title: fam.name, text: t('acc.code.share', {family: fam.name, code}), url: location.origin + location.pathname}).catch(() => {})}, FA.icon('acc-share'), t('acc.share')) : null,
    boss ? el('button.btn', {type: 'button', onclick: () => formSheet({title: t('acc.code.new.title'), nodes: [para(t('acc.code.new.text'))], label: t('acc.code.new'), submit: () => FA.api('POST', `/api/families/${fam.id}/code`), after: async r => { FA.toast(t('acc.code.new.done', {code: r.code})); await reloadList(); }})}, t('acc.code.new')) : null)), status);
};
/* Two ways to add someone: a found account gets an offer, everyone else a link. */
const addSheet = (fam, members, reloadList) => {
  const s = {way: 'user', find: newForm(), offer: newForm({role: 'viewer'}), link: newForm({role: 'viewer'}), person: null}, box = el('div', {}), url = `/api/families/${fam.id}`;
  const draw = focus => {
    const tab = (way, label) => el('button', {type: 'button', 'aria-pressed': String(s.way === way), onclick: () => { s.way = way; draw('[aria-pressed=true]'); }}, t(label));
    const found = el('div', {'aria-live': 'polite'}), show = () => found.replaceChildren(...s.person ? [el('p.acc-found', {}, el('b', {}, s.person.name), ' ', el('span', {}, at(s.person.username))),
      makeForm(s.offer, [roleChoice(s.offer)], {button: t('acc.offer.send'), submit: async v => { const p = s.person; let r; try { r = await FA.api('POST', url + '/offers', {username: p.username, role: v.role}); } catch (e) { throw as(e, {no_account: 'no_person'}); }
        d.close(); FA.toast(t(r.joined ? 'acc.offer.joined' : 'acc.offer.sent', {name: p.name})); await reloadList(); }})] : []);
    const search = () => { const input = field(s.find, 'username', t('acc.user'), {hint: t('acc.find.hint'), ...plain, live: () => { if (s.person) { s.person = null; show(); } }});
      input.children[1].classList.add('acc-find'); input.children[1].append(el('button.btn', {type: 'submit'}, FA.icon('search'), t('acc.find')));
      return makeForm(s.find, [input], {check: v => { const u = handle(v.username); return only({username: !u ? () => t('acc.e.user.none') : u === me().username ? () => t('acc.find.you') : members.some(m => m.username === u) ? () => t('acc.e.already_member') : null}); },
        submit: async v => { const u = handle(v.username); s.person = null; show(); if (wrong.username(u)) throw Object.assign(new Error('no_person'), {code: 'no_person', at: 'username'});
          let p; try { p = await FA.api('GET', '/users/' + encodeURIComponent(u)); } catch (e) { throw as(e, {not_found: 'no_person'}, 'username'); } if (handle(s.find.v.username) !== u) return; s.person = p; show(); found.scrollIntoView({block: 'nearest'}); }}); };
    box.replaceChildren(el('div.acc-tabs', {role: 'group', 'aria-label': t('acc.add.way')}, tab('user', 'acc.add.user'), tab('link', 'acc.add.link')), ...s.way === 'user' ? [para(t('acc.add.user.text')), search(), found]
      : [para(t('acc.add.link.text')), makeForm(s.link, [roleChoice(s.link), field(s.link, 'note', t('acc.invite.note'), {hint: t('acc.invite.note.hint'), maxLength: 80, autocomplete: 'off'})], {button: t('acc.invite.make'),
        submit: async v => { const r = await FA.api('POST', url + '/invites', {role: v.role, note: (v.note || '').trim()}); d.close(); linkSheet(fam, r); reloadList(); }})]);
    show(); if (focus) box.querySelector(focus)?.focus();
  };
  const d = FA.sheet({title: t('acc.invite'), body: box}); d.dataset.form = '1'; draw('[name=username]');
};
const linkSheet = (fam, r) => showLink({url: pageAt('invite-' + r.token), name: fam.name, title: t('acc.link.title'), label: t('acc.link'), text: t('acc.link.text', {date: date(r.expires)}), now: t('acc.link.now'), share: t('acc.share.text', {family: fam.name})});
const pageAt = hash => location.origin + location.pathname + '#' + hash;
/* A link that is shown once, to copy or share */
const showLink = ({url, name, title, label, text, now, share: message}) => {
  const input = el('input', {readOnly: true, value: url, 'aria-label': label, onfocus: () => input.select()});
  const status = el('p.acc-text', {role: 'status'});
  const copy = () => copyFrom(input, status, 'acc.copied', 'acc.copy.fail');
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
  submit: async v => { try { await FA.api('POST', `/api/families/${fam.id}/handover`, {userId: v.userId, password: v.password}); } catch (e) { throw as(e, {too_many_families: 'hand_full'}, 'userId'); } return others.find(m => m.id === v.userId); },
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
const user = () => el('input', {type: 'text', name: 'login', autocomplete: 'username', value: me().email, hidden: true, readOnly: true});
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
  {icon: 'person', label: t('acc.chuser'), sub: at(me().username), run: () => formSheet({title: t('acc.chuser'), f: newForm({username: me().username}), label: t('save'), nodes: userField, check: v => only({username: wrong.username(v.username)}),
    submit: v => FA.api('PATCH', '/api/me', {username: handle(v.username)}), after: async () => { await reload(); FA.render(); FA.toast(t('acc.user.saved', {name: at(me().username)})); }})},
  {icon: 'acc-key', label: t('acc.chpass'), run: () => formSheet({title: t('acc.chpass'), label: t('acc.reset.save'), nodes: f => [user(), field(f, 'current', t('acc.password.now'), {type: 'password', autocomplete: 'current-password'}), field(f, 'password', t('acc.password.new'), {type: 'password', autocomplete: 'new-password', hint: t('acc.rule')}), para(t('acc.reset.text'))],
    check: v => only({current: wrong.now(v.current), password: wrong.fresh(v.password)}), submit: async v => { try { await FA.api('POST', '/api/me/password', {current: v.current, password: v.password}); } catch (e) { if (e.code === 'wrong_password') e.at = 'current'; throw e; } },
    after: () => FA.toast(t('acc.reset.done'))})},
  {icon: 'acc-devices', label: t('acc.others'), sub: t('acc.others.sub'), run: async () => { try { await FA.api('POST', '/api/me/logout-others'); FA.toast(t('acc.others.done')); } catch (e) { FA.toast(say(e)); } }},
  {icon: 'acc-out', label: t('acc.signout'), run: signOut},
  {icon: 'trash', danger: true, label: t('acc.del'), run: deleteAccount},
], el('p.acc-text', {}, t('acc.signedin', {email: me().email})));

FA.menuItems.push(
  () => inFamily() && {icon: 'people', order: 20, label: t('acc.mem'), sub: t(FA.isAdmin() ? 'acc.mem.sub.creator' : 'acc.mem.sub'), badge: FA.family.pending, run: members},
  () => inFamily() && {icon: 'acc-switch', order: 70, label: t('acc.switch'), sub: t('acc.switch.sub'), badge: offers().length, run: () => FA.go('families')},
  () => me() && {icon: 'person', order: 80, label: me().name, sub: t('acc.me.sub'), run: account},
  () => { if (!me()?.owner) return null; const open = config().signups === 'open';
    return {icon: open ? 'close' : 'people', order: 86, label: t(open ? 'acc.site.close' : 'acc.site.open'), sub: t(open ? 'acc.site.close.sub' : 'acc.site.open.sub'), run: async () => {
      try { await FA.api('PATCH', '/site', {signups: open ? 'invite' : 'open'}); await reload(); FA.toast(t(open ? 'acc.site.closed' : 'acc.site.opened')); } catch (e) { FA.toast(say(e)); } }}; },
  () => me()?.owner && {icon: 'acc-key', order: 85, label: t('acc.help'), sub: t('acc.help.sub'), run: helpSignIn},
  () => inFamily() && FA.isCreator() && {icon: 'trash', order: 95, danger: true, label: t('acc.delfam'), sub: t('acc.delfam.sub'), run: deleteFamily});
})();
