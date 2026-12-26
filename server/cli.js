/* Maintenance, with the same environment as the server (at least DATA_DIR; PUBLIC_URL for links). Safe while the server runs.

   node server/cli.js reset-link <email>   Prints a link to choose a new password, valid for one hour. For sites without mail.
   node server/cli.js backup <folder>      Copies database and uploads into a new or empty folder. Files are hard-linked where possible,
                                           so copy the folder to another disk afterwards. To restore, use it as DATA_DIR.
   node server/cli.js stats                Prints how much is stored. */
import {copyFileSync, existsSync, linkSync, mkdirSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {cleanEmail, newReset} from './auth.js';
import {fromEnv} from './config.js';
import {openDb} from './db.js';

const fail = message => { console.error(message); process.exit(1); };
const [command, arg] = process.argv.slice(2);

const commands = {
  'reset-link'(db, config) {
    let email; try { email = cleanEmail(arg); } catch { fail('Usage: node server/cli.js reset-link <email>'); }
    const user = db.get('SELECT id FROM users WHERE email = ?', email);
    if (!user) fail('There is no account with this email address.');
    console.log(`${config.publicUrl || `http://localhost:${config.port}`}/#reset-${newReset(db, user.id, config.resetTtl)}`);
  },
  backup(db, config) {
    if (!arg) fail('Usage: node server/cli.js backup <folder>');
    const to = path.resolve(arg), from = path.resolve(config.dataDir);
    if (to === from || to.startsWith(path.join(from, 'files') + path.sep)) fail('Choose a folder outside the data folder.');
    mkdirSync(to, {recursive: true, mode: 0o700});
    if (readdirSync(to).length) fail('The folder is not empty.');
    /* The database first: files never change, so whatever it lists can be copied afterwards. */
    db.run('VACUUM INTO ?', path.join(to, 'archive.db'));
    const copy = openDb(to), rows = copy.all('SELECT family, disk FROM files');
    copy.close();
    let missing = 0;
    for (const {family, disk} of rows) {
      const source = path.join(from, 'files', family, disk), target = path.join(to, 'files', family, disk);
      mkdirSync(path.dirname(target), {recursive: true, mode: 0o700});
      try { try { linkSync(source, target); } catch (e) { if (e.code === 'ENOENT') throw e; copyFileSync(source, target); } }
      catch (e) { if (e.code !== 'ENOENT') throw e; missing++; }
    }
    console.log(`Saved ${rows.length - missing} files and the database in ${to}`);
    if (missing) { console.error(`${missing} files were missing (deleted during the backup, or lost).`); process.exitCode = 1; }
  },
  stats(db) {
    const count = table => db.get(`SELECT count(*) AS n FROM ${table}`).n, {bytes} = db.get('SELECT coalesce(sum(size), 0) AS bytes FROM files');
    console.log(`Accounts: ${count('users')}\nFamilies: ${count('families')}\nPeople: ${count("records WHERE kind = 'people'")}\nItems: ${count("records WHERE kind = 'items'")}\nFiles: ${count('files')} (${(bytes / 1048576).toFixed(1)} MB)`);
  },
};

if (!Object.hasOwn(commands, command ?? '')) fail('Usage: node server/cli.js reset-link <email> | backup <folder> | stats');
let config; try { config = fromEnv(); } catch (e) { fail(e.message); }
if (!existsSync(path.join(config.dataDir, 'archive.db'))) fail(`There is no archive in ${path.resolve(config.dataDir)}. Set DATA_DIR.`);
const db = openDb(config.dataDir);
commands[command](db, config);
db.close();
