import { type Question, type Quiz, TRUE_FALSE_OPTIONS } from '@quiz/engine';

/** Built-in quizzes: host one as it is, or pick questions from them in the editor. */
export interface Pack {
  id: string;
  group: PackGroup;
  quiz: Quiz;
  /** The Vim TypeTutor lesson that teaches each question, or null. */
  lessons: (string | null)[];
}

/** The Vim packs follow the lessons of Vim TypeTutor (vim007). */
export const PACK_GROUPS = ['Vim', 'Linux', 'More'] as const;
export type PackGroup = (typeof PACK_GROUPS)[number];

interface Draft {
  (position: number): Question;
  lesson?: string;
}

/** Where the correct answer goes in each question of a pack, so nobody can guess a pattern. */
const POSITIONS = [1, 3, 0, 2, 2, 0, 3, 1, 0, 2];

/** Multiple choice, written with the correct answer first. */
const pick =
  (text: string, answer: string, ...wrong: string[]): Draft =>
  (position) => ({ kind: 'choice', text, options: [...wrong.slice(0, position), answer, ...wrong.slice(position)], correct: position, seconds: 20 });

const fact =
  (text: string, isTrue: boolean): Draft =>
  () => ({ kind: 'truefalse', text, options: [...TRUE_FALSE_OPTIONS], correct: isTrue ? 0 : 1, seconds: 15 });

/** Link a question to the Vim TypeTutor lesson that teaches it, by the lesson's slug. */
const learn = (lesson: string, draft: Draft): Draft => Object.assign((position: number) => draft(position), { lesson });

const pack = (group: PackGroup, id: string, title: string, drafts: Draft[]): Pack => ({
  id,
  group,
  quiz: { title, questions: drafts.map((draft, i) => draft(POSITIONS[i % POSITIONS.length]!)) },
  lessons: drafts.map((draft) => draft.lesson ?? null),
});

export const PACKS: Pack[] = [
  pack('Vim', 'vim-basics', 'Vim basics', [
    learn('survival', pick('Which key takes you from Insert mode back to Normal mode?', '`Esc`', '`Enter`', '`Tab`', '`F1`')),
    learn('survival', fact('Vim opens a file in Insert mode.', false)),
    learn('survival', pick('Which key starts inserting text before the cursor?', '`i`', '`a`', '`o`', '`x`')),
    learn('survival', pick('Which key moves the cursor down one line?', '`j`', '`k`', '`h`', '`l`')),
    learn('insert-append', pick('Which key starts inserting at the end of the line?', '`A`', '`a`', '`I`', '`O`')),
    learn('insert-append', pick('Which key opens a new line below the cursor, ready for typing?', '`o`', '`O`', '`i`', '`J`')),
    pick('Which command saves the file and quits?', '`:wq`', '`:q!`', '`:w`', '`:e`'),
    pick('Which command quits and throws away your changes?', '`:q!`', '`:wq`', '`:x`', '`:w`'),
    learn('undo-redo', pick('Which key undoes the last change?', '`u`', '`r`', '`x`', '`z`')),
    learn('undo-redo', pick('Which keys redo a change you have just undone?', '`Ctrl-r`', '`Ctrl-u`', '`Ctrl-z`', '`Ctrl-d`')),
  ]),
  pack('Vim', 'vim-motions', 'Vim motions', [
    learn('horizontal-motions', pick('Which key jumps to the start of the next word?', '`w`', '`b`', '`e`', '`0`')),
    learn('line-starts', pick('Which key jumps to the first non-blank character of the line?', '`^`', '`0`', '`$`', '`%`')),
    learn('vertical-motions', pick('Which keys jump to the first line of the file?', '`gg`', '`G`', '`0`', '`{`')),
    learn('vertical-motions', fact('`42G` jumps to line 42.', true)),
    learn('matching-pairs', pick('The cursor is on an opening bracket. Which key jumps to its partner?', '`%`', '`#`', '`*`', '`&`')),
    learn('find-till', pick('What does `t;` do?', 'Moves to just before the next `;`', 'Moves onto the next `;`', 'Deletes up to the next `;`', 'Moves to the end of the file')),
    learn('find-till', pick('You jumped to a comma with `f,`. Which key jumps to the next one?', '`;`', '`,`', '`n`', '`.`')),
    learn('big-word-motions', pick('The line is `foo.bar baz` and the cursor is on the `f`. Where does `W` land?', 'On the `b` of `baz`', 'On the `.`', 'On the `b` of `bar`', 'On the `r` of `bar`')),
    learn('vertical-motions', pick('Which key jumps forward one paragraph?', '`}`', '`{`', '`(`', '`$`')),
    learn('backward-word-ends', pick('Which keys jump back to the end of the previous word?', '`ge`', '`b`', '`e`', '`gg`')),
  ]),
  pack('Vim', 'vim-editing', 'Vim editing', [
    learn('operators', pick('Which command deletes the whole current line?', '`dd`', '`dw`', '`D`', '`x`')),
    learn('quick-edits', pick('What does `D` delete?', 'From the cursor to the end of the line', 'The whole line', 'The word under the cursor', 'From the cursor to the start of the line')),
    learn('counts-repeat', pick('What does `d3w` do?', 'Deletes three words', 'Deletes three lines', 'Deletes only the third word', 'Moves forward three words')),
    learn('counts-repeat', pick('Which key repeats the last change?', '`.`', '`;`', '`n`', '`u`')),
    learn('swap-duplicate', pick('You typed `teh`. With the cursor on the `e`, which keys make it `the`?', '`xp`', '`dd`', '`rp`', '`yp`')),
    learn('swap-duplicate', pick('Which command makes a copy of the current line below it?', '`yyp`', '`ddp`', '`xp`', '`yy`')),
    learn('replace-join', pick('Which key joins the line below onto the current line?', '`J`', '`j`', '`o`', '`K`')),
    learn('changing-case', pick('Which command makes the whole line uppercase, whatever case it was?', '`gUU`', '`guu`', '`g~~`', '`gg`')),
    learn('increment-numbers', pick('The cursor is on the number `7`. What does `Ctrl-a` do?', 'Changes it to `8`', 'Selects the whole file', 'Deletes the number', 'Moves to the start of the line')),
    learn('replace-join', fact('After `cc` clears a line, you are in Insert mode.', true)),
  ]),
  pack('Vim', 'vim-objects', 'Vim text objects', [
    learn('quote-objects', pick('What does `ci"` do?', 'Changes the text inside the quotes', 'Changes the text and the quotes', 'Copies the text inside the quotes', 'Inserts a pair of quotes')),
    learn('operators', fact('`daw` deletes a word and a space beside it. `diw` deletes only the word.', true)),
    learn('text-objects', pick('The cursor is inside `(a, b)`. Which command leaves just `()`?', '`di(`', '`da(`', '`yi(`', '`dd`')),
    learn('tag-objects', pick('Which command deletes the text between two HTML tags but keeps the tags?', '`dit`', '`dat`', '`dip`', '`yit`')),
    learn('text-objects', pick('In `ciw`, what does the `i` mean?', 'Inner', 'Insert', 'Indent', 'Item')),
    learn('visual-mode', pick('Which key selects whole lines?', '`V`', '`v`', '`Ctrl-v`', '`S`')),
    learn('visual-block', pick('Which keys start a block selection, for editing columns?', '`Ctrl-v`', '`V`', '`v`', '`Ctrl-b`')),
    learn('visual-block', pick('You selected a column with `Ctrl-v`. Which key inserts text before it on every line?', '`I`', '`o`', '`u`', '`r`')),
    learn('bracket-objects', pick('Which command copies everything inside the curly braces?', '`yi{`', '`ya{`', '`di{`', '`y{`')),
    learn('paragraph-objects', pick('Which command deletes a paragraph and the blank line after it?', '`dap`', '`dip`', '`dd`', '`yap`')),
  ]),
  pack('Vim', 'vim-search', 'Vim search and replace', [
    learn('backward-search', pick('Which key opens a prompt to search backward?', '`?`', '`/`', '`:`', '`!`')),
    learn('search-replace', pick('Which key repeats the last search in the same direction?', '`n`', '`N`', '`.`', '`;`')),
    learn('search-replace', pick('Which key searches forward for the word under the cursor?', '`*`', '`#`', '`%`', '`&`')),
    learn('search-replace', pick('In `:%s/cat/dog/g`, what does the `%` mean?', 'Every line in the file', 'The current line', 'The current word', 'The last search')),
    learn('search-replace', pick('In `:s/cat/dog/g`, what does the `g` add?', 'It replaces every match on the line', 'It replaces in every open file', 'It ignores upper and lower case', 'It asks before each change')),
    learn('search-replace', pick('Which flag makes `:%s/cat/dog/` ask before each change?', '`c`', '`i`', '`n`', '`e`')),
    learn('ex-line-commands', pick('Which command deletes lines 2 to 4?', '`:2,4d`', '`:2-4d`', '`:d2-4`', '`:2d4`')),
    learn('global-commands', pick('What does `:g/TODO/d` do?', 'Deletes every line containing TODO', 'Deletes the word TODO everywhere', 'Deletes lines without TODO', 'Goes to the next TODO')),
    learn('sort-lines', pick('Which command sorts the lines and removes duplicates?', '`:sort u`', '`:sort!`', '`:sort n`', '`:sort i`')),
    learn('global-commands', fact('`:v/error/d` deletes every line that contains `error`.', false)),
  ]),
  pack('Vim', 'vim-macros', 'Vim macros and marks', [
    learn('macros', pick('Which keys start recording a macro into register `a`?', '`qa`', '`@a`', '`ma`', '`"a`')),
    learn('macros', pick('You are recording a macro. Which key stops the recording?', '`q`', '`Esc`', '`@`', '`Enter`')),
    learn('macros', pick('Which keys play the macro in register `a`?', '`@a`', '`qa`', '`ma`', '`"a`')),
    learn('macros', pick('Which keys repeat the last macro you played?', '`@@`', '`qq`', '`mm`', '`""`')),
    learn('macros', fact('`5@a` plays the macro in register `a` five times.', true)),
    learn('registers', pick('What does `"ayy` do?', 'Copies the line into register `a`', 'Pastes register `a`', 'Records a macro called `a`', 'Sets mark `a` on the line')),
    learn('registers', pick('Which register still holds your last yank after you delete a line?', '`"0`', '`"1`', '`""`', '`"_`')),
    learn('registers', pick('You want to delete text without keeping it in any register. Which register do you use?', '`"_`', '`"0`', '`"a`', '`"1`')),
    learn('marks', pick('Which keys set mark `a` at the cursor?', '`ma`', '`qa`', '`@a`', '`\'a`')),
    learn('marks', pick('Which keys jump to the line of mark `a`?', '`\'a`', '`ma`', '`"a`', '`@a`')),
  ]),
  pack('Linux', 'linux-files', 'Linux files and folders', [
    pick('Which command prints the folder you are in?', '`pwd`', '`cd`', '`ls`', '`who`'),
    pick('Which option makes `ls` show hidden files?', '`-a`', '`-l`', '`-h`', '`-r`'),
    pick('What does `cd -` do?', 'Goes back to the previous folder', 'Goes up one folder', 'Goes to your home folder', 'Goes to the root folder'),
    pick('Which command creates `a/b/c`, including any missing parent folders?', '`mkdir -p a/b/c`', '`mkdir a/b/c`', '`touch a/b/c`', '`mkdir -v a/b/c`'),
    pick('Which command renames a file?', '`mv`', '`cp`', '`ln`', '`cat`'),
    fact('By default, `rm` moves files to a trash folder, so you can restore them.', false),
    pick('Where are system-wide configuration files usually kept?', '`/etc`', '`/tmp`', '`/bin`', '`/home`'),
    pick('Which command makes a symbolic link?', '`ln -s`', '`ln`', '`cp -r`', '`mv -n`'),
    pick('Which command finds every `.log` file under the current folder?', '`find . -name \'*.log\'`', '`grep \'*.log\' .`', '`ls \'*.log\'`', '`cd \'*.log\'`'),
    pick('Which command shows how much space is free on each mounted disk?', '`df -h`', '`du -h`', '`ls -lh`', '`free -h`'),
  ]),
  pack('Linux', 'linux-text', 'Linux text tools', [
    pick('Which option makes `grep` ignore upper and lower case?', '`-i`', '`-v`', '`-n`', '`-c`'),
    pick('What does `grep -v error` print?', 'Lines without `error`', 'Lines with `error`', 'How many lines match', 'The names of matching files'),
    pick('How many lines does `head` print by default?', '10', '5', '20', '100'),
    pick('Which command keeps showing new lines as a log file grows?', '`tail -f app.log`', '`head -f app.log`', '`cat app.log`', '`wc -l app.log`'),
    pick('Which command counts the lines in a file?', '`wc -l`', '`wc -w`', '`ls -l`', '`nl -w`'),
    fact('`uniq` only removes duplicate lines that are next to each other.', true),
    pick('What does `sed \'s/cat/dog/g\'` do?', 'Replaces every `cat` with `dog`', 'Deletes lines containing `cat`', 'Prints only lines with `dog`', 'Renames the file `cat` to `dog`'),
    pick('What does `awk \'{print $2}\'` print?', 'The second field of each line', 'The second line', 'Every line twice', 'The first two characters'),
    pick('What does `cut -d: -f1 /etc/passwd` list?', 'User names', 'Passwords', 'Home folders', 'Login shells'),
    pick('Which command sorts numbers so that 9 comes before 100?', '`sort -n`', '`sort`', '`sort -r`', '`sort -u`'),
  ]),
  pack('Linux', 'linux-permissions', 'Linux users and permissions', [
    pick('Which permissions does `chmod 755` set?', '`rwxr-xr-x`', '`rw-r--r--`', '`rwxrwxrwx`', '`rwx------`'),
    pick('Which command makes `run.sh` executable?', '`chmod +x run.sh`', '`chown +x run.sh`', '`chmod +r run.sh`', '`exec +x run.sh`'),
    pick('In `chmod` numbers, what is read worth?', '4', '1', '2', '7'),
    pick('Which number means `rw-r--r--`?', '644', '755', '600', '777'),
    pick('Which command changes who owns a file?', '`chown`', '`chmod`', '`passwd`', '`whoami`'),
    pick('What is the user ID of root?', '0', '1', '100', '1000'),
    pick('Which command runs one command with administrator rights?', '`sudo`', '`touch`', '`login`', '`users`'),
    pick('Where does a modern Linux system usually keep password hashes?', '`/etc/shadow`', '`/etc/passwd`', '`/etc/hosts`', '`/etc/group`'),
    pick('What does execute permission on a folder let you do?', 'Enter it', 'Delete it', 'Rename it', 'Change its owner'),
    fact('A file with permissions `rw-------` can be read by everyone in its group.', false),
  ]),
  pack('Linux', 'linux-processes', 'Linux processes and services', [
    pick('Which command shows running processes and keeps updating?', '`top`', '`ps`', '`jobs`', '`kill`'),
    pick('Which signal does `kill` send by default?', '`SIGTERM`', '`SIGKILL`', '`SIGINT`', '`SIGSTOP`'),
    pick('Which signal can a process never catch or ignore?', '`SIGKILL`', '`SIGTERM`', '`SIGINT`', '`SIGHUP`'),
    pick('What does `Ctrl-z` do to a program running in the terminal?', 'Suspends it', 'Ends it for good', 'Restarts it', 'Undoes its last action'),
    pick('Which command resumes a suspended job in the background?', '`bg`', '`fg`', '`jobs`', '`wait`'),
    pick('What does `&` at the end of a command do?', 'Runs it in the background', 'Runs it as root', 'Runs it twice', 'Hides its output'),
    pick('What is the process ID of the first process, such as systemd?', '1', '0', '100', '1000'),
    pick('Which command shows whether the `nginx` service is running?', '`systemctl status nginx`', '`systemctl enable nginx`', '`journalctl --vacuum-time=1d`', '`systemctl daemon-reload`'),
    pick('When does the cron schedule `0 3 * * *` run?', 'Every day at 03:00', 'Every three minutes', 'Every three hours', 'On the third of each month'),
    fact('`journalctl` reads the logs collected by systemd.', true),
  ]),
  pack('Linux', 'linux-shell', 'Bash shell', [
    pick('What does `|` do between two commands?', 'Sends the output of one into the other', 'Runs the second only if the first fails', 'Saves the output to a file', 'Runs both in the background'),
    pick('Which operator adds output to the end of a file?', '`>>`', '`>`', '`<`', '`|`'),
    pick('What does `2>` redirect?', 'Error messages', 'Normal output', 'Keyboard input', 'The second argument'),
    pick('In `make && ./app`, when does `./app` run?', 'Only if `make` succeeds', 'Only if `make` fails', 'Always', 'At the same time as `make`'),
    pick('What does `$?` hold?', 'The exit status of the last command', 'The name of the script', 'The process ID of the shell', 'The number of arguments'),
    pick('Which exit status means success?', '0', '1', '-1', '255'),
    pick('Which keys search backward through your command history?', '`Ctrl-r`', '`Ctrl-c`', '`Ctrl-l`', '`Ctrl-d`'),
    pick('What does `!!` stand for?', 'The previous command', 'The last exit status', 'The current folder', 'Your user name'),
    pick('Which line sets a Bash variable?', '`name="Ana"`', '`name = "Ana"`', '`$name="Ana"`', '`name: "Ana"`'),
    fact('A `#!/bin/bash` line must be the last line of a script.', false),
  ]),
  pack('Linux', 'linux-network', 'Linux networking and SSH', [
    pick('Which port does SSH use by default?', '22', '21', '80', '443'),
    pick('Which port does HTTPS use by default?', '443', '80', '22', '8080'),
    pick('Which command copies a file to another machine over SSH?', '`scp`', '`cp`', '`mv`', '`ping`'),
    pick('Which command creates an SSH key pair?', '`ssh-keygen`', '`ssh-add`', '`ssh-agent`', '`ssh-copy-id`'),
    fact('To log in with an SSH key, you copy your private key to the server.', false),
    pick('Which file on a server lists the public keys allowed to log in?', '`~/.ssh/authorized_keys`', '`~/.ssh/known_hosts`', '`~/.ssh/config`', '`~/.ssh/id_ed25519`'),
    pick('Which address always means this computer?', '127.0.0.1', '8.8.8.8', '192.168.1.1', '255.255.255.255'),
    pick('Which command lists listening TCP ports?', '`ss -ltn`', '`ping -c 4`', '`ip route`', '`dig +short`'),
    pick('Which file can map a host name to an IP address without DNS?', '`/etc/hosts`', '`/etc/passwd`', '`/etc/fstab`', '`/etc/shells`'),
    pick('Which command looks up DNS records?', '`dig`', '`scp`', '`wc`', '`df`'),
  ]),
  pack('More', 'history', 'Vim and Linux history', [
    pick('What does Vim stand for?', 'Vi Improved', 'Visual Mode', 'Virtual Machine', 'Very Important'),
    pick('Who created Vim?', 'Bram Moolenaar', 'Linus Torvalds', 'Richard Stallman', 'Dennis Ritchie'),
    pick('Who wrote the original vi editor?', 'Bill Joy', 'Ken Thompson', 'Guido van Rossum', 'Brian Kernighan'),
    pick('In which year did Linus Torvalds announce Linux?', '1991', '1969', '1984', '2001'),
    pick('What animal is Tux, the Linux mascot?', 'Penguin', 'Gnu', 'Elephant', 'Fox'),
    pick('What does GNU stand for?', 'GNU’s Not Unix', 'General Network Utility', 'Global New Unix', 'Graphical Native Utility'),
    pick('Which other tool did Linus Torvalds create?', 'Git', 'Docker', 'Python', 'Nginx'),
    pick('Which distribution is Ubuntu based on?', 'Debian', 'Fedora', 'Arch Linux', 'Slackware'),
    fact('Neovim began as a fork of Vim.', true),
    fact('Android uses the Linux kernel.', true),
  ]),
  pack('More', 'web', 'Computers and the web', [
    pick('What does HTTP status code 404 mean?', 'Not found', 'Server error', 'Redirect', 'Unauthorized'),
    fact('HTTPS encrypts traffic between your browser and the website.', true),
    pick('Which language styles web pages?', 'CSS', 'HTML', 'Python', 'SQL'),
    pick('What does DNS turn a domain name into?', 'An IP address', 'A password', 'A web page', 'An email'),
    fact('A WebSocket keeps a connection open so the server can push messages.', true),
    pick('How many bits are in a byte?', 'Eight', 'Two', 'Four', 'Sixteen'),
    pick('What is the binary number 101 in decimal?', 'Five', 'Three', 'Six', 'Ten'),
    fact('Data in RAM is normally kept after the power is switched off.', false),
    pick('Which Git command records staged changes?', 'git commit', 'git clone', 'git fetch', 'git status'),
    pick('What does CPU stand for?', 'Central Processing Unit', 'Core Program Unit', 'Computer Power Unit', 'Central Print Utility'),
  ]),
];

export const TUTOR_URL = 'https://vim.zayarnaing.com';

const lessonByText = new Map(PACKS.flatMap((p) => p.quiz.questions.map((q, i) => [q.text, p.lessons[i]] as const)));

/** Where to learn the answer to a built-in question, also when it was copied into someone's own quiz. */
export function lessonUrl(questionText: string): string | null {
  const slug = lessonByText.get(questionText);
  return slug ? `${TUTOR_URL}/lesson/${slug}` : null;
}
