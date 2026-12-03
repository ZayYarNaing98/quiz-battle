import { type Draft, fact, pick } from './drafts';

export interface LessonQuiz {
  /** The lesson's slug on Vim TypeTutor, the last part of its address. */
  slug: string;
  title: string;
  /** Added to the questions in `packs.ts` that name this lesson, for five in total. */
  questions: Draft[];
}

/** One short quiz for each Vim TypeTutor lesson, in lesson order. */
export const LESSONS: LessonQuiz[] = [
  {
    slug: 'survival',
    title: 'Survival Basics',
    questions: [pick('Which key deletes the character under the cursor?', '`x`', '`h`', '`i`', '`k`')],
  },
  {
    slug: 'horizontal-motions',
    title: 'Horizontal Motions',
    questions: [
      pick('Which key jumps back to the start of a word?', '`b`', '`w`', '`e`', '`$`'),
      pick('Which key jumps to the end of the line?', '`$`', '`0`', '`e`', '`w`'),
      pick('Which key jumps forward to the end of a word?', '`e`', '`w`', '`b`', '`0`'),
      pick('The cursor is at the start of `let total = 5`. Where does `w` land?', 'On the `t` of `total`', 'On the `t` of `let`', 'On the `l` of `total`', 'On the `=`'),
    ],
  },
  {
    slug: 'operators',
    title: 'Operators: Delete & Change',
    questions: [
      pick('What does `cw` do that `dw` does not?', 'Starts Insert mode', 'Copies the word', 'Moves to the next line', 'Deletes the whole line'),
      pick('The cursor is at the start of `one two`. Which command leaves `two`?', '`dw`', '`dd`', '`yw`', '`x`'),
      pick('The cursor is in the middle of a word. Which command lets you retype the whole word?', '`ciw`', '`cw`', '`diw`', '`cc`'),
    ],
  },
  {
    slug: 'vertical-motions',
    title: 'Vertical Motions',
    questions: [
      pick('Which key jumps to the last line of the file?', '`G`', '`gg`', '`$`', '`0`'),
      pick('Which key jumps back one paragraph?', '`{`', '`}`', '`(`', '`^`'),
    ],
  },
  {
    slug: 'counts-repeat',
    title: 'Counts & Repeat',
    questions: [
      pick('Which command deletes two whole lines?', '`2dd`', '`dd`', '`2x`', '`2yy`'),
      pick('You deleted a word with `dw`. What does `.` do?', 'Deletes another word', 'Undoes the deletion', 'Pastes the word', 'Moves to the next word'),
      pick('Which command moves the cursor ten lines down?', '`10j`', '`10G`', '`10k`', '`10l`'),
    ],
  },
  {
    slug: 'visual-mode',
    title: 'Visual Mode',
    questions: [
      pick('Which key starts selecting text character by character?', '`v`', '`V`', '`s`', '`y`'),
      pick('You selected some text. Which key deletes it?', '`d`', '`y`', '`v`', '`o`'),
      pick('You selected some text. Which key copies it and leaves it in place?', '`y`', '`d`', '`x`', '`c`'),
      pick('What does `vaw` do?', 'Selects a word and a space beside it', 'Deletes a word', 'Selects the whole line', 'Copies a word'),
    ],
  },
  {
    slug: 'yank-paste',
    title: 'Yank & Paste',
    questions: [
      pick('Which command copies the current line and leaves it in place?', '`yy`', '`dd`', '`cc`', '`yw`'),
      pick('You copied a word. Which key pastes it after the cursor?', '`p`', '`P`', '`y`', '`v`'),
      pick('You copied a line with `yy`. Where does `P` paste it?', 'Above the current line', 'Below the current line', 'At the end of the file', 'At the end of the current line'),
      pick('Which command copies from the cursor to the start of the next word?', '`yw`', '`yy`', '`yb`', '`y0`'),
      fact('Text you delete with `dd` can be pasted with `p`.', true),
    ],
  },
  {
    slug: 'text-objects',
    title: 'Text Objects',
    questions: [
      pick('The cursor is inside `"hello"`. Which command deletes the word and its quotes?', '`da"`', '`di"`', '`ci"`', '`yi"`'),
      fact('To use `ci(`, the cursor must be on the opening bracket.', false),
      pick('In `da"`, what does the `a` add to what `di"` deletes?', 'The quotes', 'The whole line', 'The next word', 'Nothing'),
    ],
  },
  { slug: 'search-replace', title: 'Search & Replace', questions: [] },
  {
    slug: 'insert-append',
    title: 'Insert & Append',
    questions: [
      pick('Which key starts inserting just after the cursor?', '`a`', '`i`', '`o`', '`I`'),
      pick('From anywhere on a line, which key starts inserting before its first non-blank character?', '`I`', '`i`', '`A`', '`a`'),
      pick('Which key opens a new line above the cursor, ready for typing?', '`O`', '`o`', '`I`', '`A`'),
    ],
  },
  {
    slug: 'replace-join',
    title: 'Replace, Case & Join',
    questions: [
      pick('What does `rx` do?', 'Replaces the character under the cursor with `x`', 'Deletes the character under the cursor', 'Replaces the whole word with `x`', 'Redoes the last deletion'),
      pick('Which key switches a letter between upper and lower case?', '`~`', '`^`', '`r`', '`J`'),
      fact('After `rx`, you are in Insert mode.', false),
    ],
  },
  {
    slug: 'indentation',
    title: 'Indentation',
    questions: [
      pick('Which command indents the current line?', '`>>`', '`<<`', '`gg`', '`yy`'),
      pick('Which command removes one level of indentation from the current line?', '`<<`', '`>>`', '`dd`', '`D`'),
      pick('What does `3>>` do?', 'Indents three lines', 'Indents one line three times', 'Indents only line 3', 'Moves down three lines'),
      pick('You selected some lines with `V`. Which key indents them?', '`>`', '`<`', '`~`', '`y`'),
      pick('You indented a line with `>>`. Which key indents it once more?', '`.`', '`;`', '`n`', '`u`'),
    ],
  },
  {
    slug: 'find-till',
    title: 'Find & Till',
    questions: [
      pick('Which command jumps back onto the previous `x` on the line?', '`Fx`', '`fx`', '`Tx`', '`tx`'),
      pick('What does `f(` do?', 'Moves onto the next `(` on the line', 'Moves to just before the next `(`', 'Deletes up to the next `(`', 'Moves to the matching bracket'),
      pick('You jumped with `fa`. Which key repeats the jump in the other direction?', '`,`', '`;`', '`.`', '`N`'),
    ],
  },
  {
    slug: 'operators-targets',
    title: 'Operators with Targets',
    questions: [
      pick('Which command deletes from the current line to the end of the file?', '`dG`', '`d$`', '`dd`', '`dgg`'),
      pick('The cursor is at the start of `one;two`. What is left after `dt;`?', '`;two`', '`two`', '`one;`', '`one`'),
      pick('The cursor is at the start of `one;two`. What is left after `df;`?', '`two`', '`;two`', '`one;`', '`one`'),
      pick('What does `d$` delete?', 'From the cursor to the end of the line', 'The whole line', 'From the cursor to the start of the line', 'Everything to the end of the file'),
      pick('Which command deletes from the cursor back to the start of the line?', '`d0`', '`d$`', '`dd`', '`dw`'),
    ],
  },
  { slug: 'macros', title: 'Macros', questions: [] },
  {
    slug: 'big-word-motions',
    title: 'Big-WORD Motions',
    questions: [
      pick('The line is `foo.bar baz` and the cursor is on the `f`. Where does a small `w` land?', 'On the `.`', 'On the `b` of `baz`', 'On the `b` of `bar`', 'On the `z` of `baz`'),
      pick('Which key jumps back to the start of a WORD, skipping punctuation?', '`B`', '`b`', '`W`', '`E`'),
      pick('The cursor is at the start of `a-b-c d`. Which command leaves just `d`?', '`dW`', '`dw`', '`dE`', '`dB`'),
      pick('What separates one WORD from the next?', 'Only white space', 'Any punctuation', 'Only commas', 'Capital letters'),
    ],
  },
  {
    slug: 'changing-case',
    title: 'Changing Case',
    questions: [
      pick('Which command makes only the current word uppercase?', '`gUiw`', '`guiw`', '`gUU`', '`g~~`'),
      pick('Which command makes the whole line lowercase, whatever case it was?', '`guu`', '`gUU`', '`g~~`', '`guw`'),
      pick('The cursor is on `Hello`. What does `g~iw` make it?', '`hELLO`', '`HELLO`', '`hello`', '`olleH`'),
      pick('The cursor is at the start of `foo bar`. What does `gUw` make the line?', '`FOO bar`', '`FOO BAR`', '`Foo bar`', '`foo BAR`'),
    ],
  },
  {
    slug: 'registers',
    title: 'Registers',
    questions: [
      pick('Which command pastes what is in register `a`?', '`"ap`', '`@a`', '`"ayy`', '`ap`'),
      fact('Deleting a line with `dd` overwrites what you saved in register `a`.', false),
    ],
  },
  {
    slug: 'quick-edits',
    title: 'Shortcut Edits',
    questions: [
      pick('Which key deletes to the end of the line and starts Insert mode?', '`C`', '`D`', '`S`', '`A`'),
      pick('Which key deletes the character under the cursor and starts Insert mode?', '`s`', '`x`', '`r`', '`S`'),
      pick('Which key does the same as `cc`?', '`S`', '`C`', '`s`', '`D`'),
      pick('The cursor is on the `b` of `foobar`. What is left after `D`?', '`foo`', '`bar`', '`fooar`', 'An empty line'),
    ],
  },
  {
    slug: 'matching-pairs',
    title: 'Matching Pairs',
    questions: [
      pick('The cursor is on the `(` of `f(a, b) + 1`. What is left after `d%`?', '`f + 1`', '`f() + 1`', '`f(`', '`f`'),
      pick('Which of these pairs does `%` jump between?', '`{` and `}`', '`"` and `"`', '`\'` and `\'`', '`-` and `-`'),
      fact('`%` finds the right partner even when brackets are nested.', true),
      pick('The cursor is on a `{`. Which command copies everything up to its `}` and changes nothing?', '`y%`', '`d%`', '`c%`', '`yw`'),
    ],
  },
  {
    slug: 'marks',
    title: 'Marks',
    questions: [
      fact('`\'a` returns to the exact column where you set mark `a`.', false),
      pick('What does `mb` do?', 'Sets mark `b` at the cursor', 'Jumps to mark `b`', 'Moves back one word', 'Copies the line to register `b`'),
      pick('You set mark `a` on line 5 and move to line 20. What does `d\'a` delete?', 'Lines 5 to 20', 'Only line 5', 'Only line 20', 'Only the mark'),
    ],
  },
  {
    slug: 'undo-redo',
    title: 'Undo & Redo',
    questions: [
      pick('You deleted three lines with `3dd`. How many times do you press `u` to get them all back?', 'Once', 'Twice', 'Three times', 'You cannot get them back'),
      fact('One `u` can undo everything you typed since you pressed `i`.', true),
      pick('You press `dd` twice, then `u` once. Which lines come back?', 'Only the second one you deleted', 'Only the first one you deleted', 'Both', 'Neither'),
    ],
  },
  {
    slug: 'paragraph-objects',
    title: 'Paragraph Objects',
    questions: [
      pick('Which command deletes a whole paragraph but keeps the blank line after it?', '`dip`', '`dap`', '`dd`', '`yip`'),
      pick('Which command copies the whole paragraph, wherever the cursor is in it?', '`yip`', '`vip`', '`yiw`', '`y$`'),
      pick('Which command selects the current paragraph?', '`vip`', '`yip`', '`viw`', '`v$`'),
      pick('What separates two paragraphs in Vim?', 'A blank line', 'A full stop', 'An indented line', 'A capital letter'),
    ],
  },
  {
    slug: 'tag-objects',
    title: 'Tag Objects',
    questions: [
      pick('The line is `<b>Hi</b>` and the cursor is on the `H`. What is left after `dat`?', 'An empty line', '`Hi`', '`<b></b>`', '`</b>`'),
      pick('Which command clears all the text between two HTML tags and starts Insert mode?', '`cit`', '`cat`', '`dit`', '`ciw`'),
      pick('In `dat`, what does the `t` stand for?', 'Tag', 'Till', 'Text', 'Tab'),
      pick('Which command copies an HTML element together with its tags?', '`yat`', '`yit`', '`yiw`', '`dit`'),
    ],
  },
  {
    slug: 'replace-mode',
    title: 'Replace Mode',
    questions: [
      pick('Which key lets you type over existing text until you press `Esc`?', '`R`', '`r`', '`c`', '`I`'),
      pick('What does each character you type do in Replace mode?', 'Overwrites the one under the cursor', 'Goes in before the cursor', 'Deletes the word', 'Goes to the end of the line'),
      pick('The cursor is at the start of `8080`. What do you get from `R30` and `Esc`?', '`3080`', '`308080`', '`30`', '`8030`'),
      pick('You typed over a letter in Replace mode. What does `Backspace` do?', 'Brings the old letter back', 'Deletes both letters', 'Leaves a space', 'Ends Replace mode'),
      pick('Which key replaces one character and stays in Normal mode?', '`r`', '`R`', '`s`', '`c`'),
    ],
  },
  {
    slug: 'increment-numbers',
    title: 'Increment & Decrement',
    questions: [
      pick('Which keys subtract 1 from a number?', '`Ctrl-x`', '`Ctrl-a`', '`Ctrl-d`', '`Ctrl-r`'),
      pick('The line is `size = 10`. What do `5` and `Ctrl-a` make it?', '`size = 15`', '`size = 11`', '`size = 510`', '`size = 105`'),
      fact('`Ctrl-a` works only when the cursor is on the number.', false),
      pick('The line is `x = 0`. What does `Ctrl-x` make it?', '`x = -1`', '`x = 0`', '`x = 9`', '`x = 1`'),
    ],
  },
  {
    slug: 'line-starts',
    title: 'First Non-Blank',
    questions: [
      pick('Which key goes straight to the first non-blank character of the next line?', '`+`', '`-`', '`^`', '`$`'),
      pick('Which key goes straight to the first non-blank character of the line above?', '`-`', '`+`', '`^`', '`0`'),
      pick('A line starts with four spaces. Where does `0` go?', 'To the first space', 'To the first letter', 'To the last letter', 'To the line above'),
      pick('Which command deletes from the cursor back to the first non-blank character?', '`d^`', '`d0`', '`d$`', '`dd`'),
    ],
  },
  {
    slug: 'backward-word-ends',
    title: 'Backward Word Ends',
    questions: [
      pick('The line is `one two` and the cursor is on the `t`. Where does `ge` land?', 'On the `e` of `one`', 'On the `o` of `one`', 'On the `n` of `one`', 'On the `o` of `two`'),
      pick('Which keys jump back to the end of the previous WORD, skipping punctuation?', '`gE`', '`ge`', '`B`', '`E`'),
      pick('The line is `a.b c` and the cursor is on the `c`. Where does `2ge` land?', 'On the `.`', 'On the `a`', 'On the `b`', 'It does not move'),
      pick('Which key jumps forward to a word’s end, as `ge` does backward?', '`e`', '`w`', '`b`', '`$`'),
    ],
  },
  {
    slug: 'bracket-objects',
    title: 'Brackets & Blocks',
    questions: [
      pick('The cursor is inside `[1, 2]`. Which command deletes the brackets too?', '`da[`', '`di[`', '`ci[`', '`yi[`'),
      pick('The cursor is on the `K` of `Pair<Key, Value>`. Which command leaves `Pair<>`?', '`di<`', '`da<`', '`diw`', '`dt,`'),
      pick('What does `ci{` do?', 'Clears the inside of the braces and starts Insert mode', 'Deletes the braces but keeps the code', 'Copies the code inside the braces', 'Jumps to the closing brace'),
      fact('`di(` and `di)` do the same thing.', true),
    ],
  },
  {
    slug: 'swap-duplicate',
    title: 'Swap & Duplicate',
    questions: [
      pick('Which keys swap the current line with the one below?', '`ddp`', '`yyp`', '`ddP`', '`xp`'),
      pick('Why does `xp` swap two characters?', '`x` deletes one, and `p` puts it after the next', '`x` marks one, and `p` moves it', '`x` copies both, and `p` reverses them', '`x` swaps them, and `p` confirms'),
      pick('Which keys put three copies of the current line below it?', '`yy3p`', '`3yyp`', '`yyp`', '`3ddp`'),
    ],
  },
  {
    slug: 'quote-objects',
    title: 'Quote Objects',
    questions: [
      pick('Which command deletes a single-quoted string and its quotes?', '`da\'`', '`di\'`', '`da"`', '`ci\'`'),
      pick('The line is `say("hi")` and the cursor is on the `s`. What does `di"` do?', 'Deletes `hi`', 'Deletes `say`', 'Nothing', 'Deletes the whole line'),
      pick('Which command copies the text inside double quotes, without the quotes?', '`yi"`', '`ya"`', '`yi(`', '`yy`'),
      pick('The line is `x = "a b"` and the cursor is on the `a`. What is left after `di"`?', '`x = ""`', '`x =`', '`x = " b"`', '`x = "a"`'),
    ],
  },
  {
    slug: 'sentence-motions',
    title: 'Sentences',
    questions: [
      pick('Which key jumps to the start of the next sentence?', '`)`', '`(`', '`}`', '`w`'),
      pick('The cursor is in the middle of a sentence. Which key jumps back to its start?', '`(`', '`)`', '`{`', '`b`'),
      pick('Which command deletes a sentence and the space after it?', '`das`', '`dis`', '`dap`', '`daw`'),
      pick('What does `cis` do?', 'Clears the sentence and starts Insert mode', 'Clears the word and starts Insert mode', 'Copies the sentence', 'Joins two sentences'),
      pick('Where does a sentence end for Vim?', 'At `.`, `!` or `?` before a space or the line end', 'At every comma', 'At the end of every line', 'Only at a blank line'),
    ],
  },
  {
    slug: 'ex-line-commands',
    title: 'Ex Line Ranges',
    questions: [
      pick('Which command deletes line 3, wherever the cursor is?', '`:3d`', '`3dd`', '`:d`', '`3G`'),
      pick('In `:.,$d`, what does the `.` mean?', 'The current line', 'The first line', 'The last line', 'Every line'),
      pick('In `:.,$d`, what does the `$` mean?', 'The last line of the file', 'The end of the current line', 'The current line', 'The first line of the file'),
      pick('Which command replaces `a` with `b` only on lines 2 and 3?', '`:2,3s/a/b/g`', '`:%s/a/b/g`', '`:s/a/b/g`', '`:3s/a/b/g`'),
    ],
  },
  {
    slug: 'global-commands',
    title: 'Global Commands',
    questions: [
      pick('Which command deletes every line that does not contain `keep`?', '`:v/keep/d`', '`:g/keep/d`', '`:%s/keep//`', '`:%d`'),
      pick('What does `:g/^$/d` delete?', 'Every empty line', 'Every line with a `$` in it', 'The first and last lines', 'Every line'),
      pick('What does `:g/foo/normal A;` do?', 'Adds `;` to the end of each line containing `foo`', 'Adds `;` to the end of every line', 'Replaces `foo` with `;`', 'Deletes each line containing `foo`'),
    ],
  },
  {
    slug: 'sort-lines',
    title: 'Sorting Lines',
    questions: [
      pick('Which command sorts the lines in reverse order?', '`:sort!`', '`:sort`', '`:sort n`', '`:sort u`'),
      pick('The lines are `10`, `9` and `1`. Which command puts them in the order 1, 9, 10?', '`:sort n`', '`:sort`', '`:sort!`', '`:sort u`'),
      pick('Why does plain `:sort` put `10` before `9`?', 'It compares text, and `1` comes before `9`', 'It sorts in reverse', 'It ignores the last digit', 'It puts longer lines first'),
      pick('Which command sorts only lines 2 to 4?', '`:2,4sort`', '`:%sort`', '`:4sort`', '`:sort`'),
    ],
  },
  {
    slug: 'visual-block',
    title: 'Visual Block',
    questions: [
      pick('You selected a column, pressed `I` and typed. When does Vim put the text on every line?', 'When you press `Esc`', 'When you save the file', 'When you press `Enter`', 'Never'),
      pick('In a block selection, which keys add text at the end of every line, whatever its length?', '`$A`', '`A`', '`I`', '`$y`'),
      pick('You selected a column with `Ctrl-v`. What does `d` do?', 'Deletes the column from every line', 'Deletes the whole lines', 'Deletes only the first line of the block', 'Copies the column'),
    ],
  },
  {
    slug: 'join-delete-variants',
    title: 'X & gJ',
    questions: [
      pick('Which key deletes the character before the cursor?', '`X`', '`x`', '`D`', '`h`'),
      pick('What does `3X` do?', 'Deletes the three characters before the cursor', 'Deletes three characters from the cursor on', 'Deletes three lines', 'Types `X` three times'),
      pick('Which command joins two lines without adding a space?', '`gJ`', '`J`', '`j`', '`gg`'),
      pick('The lines are `foo` and `bar`. What does `J` make of them?', '`foo bar`', '`foobar`', '`bar foo`', '`foo`'),
      pick('The cursor is on the `c` of `abc`. What is left after `X`?', '`ac`', '`ab`', '`bc`', '`abc`'),
    ],
  },
  {
    slug: 'backward-search',
    title: 'Search Backward',
    questions: [
      pick('You searched with `/foo`. Which key jumps to the previous match?', '`N`', '`n`', '`*`', '`;`'),
      pick('You searched with `?foo`. Which way does `n` go?', 'Up the file', 'Down the file', 'To the first line', 'To the last line'),
      pick('Which key searches backward for the word under the cursor?', '`#`', '`*`', '`%`', '`&`'),
      pick('You searched with `?foo`. Which key goes to the match below instead?', '`N`', '`n`', '`#`', '`.`'),
    ],
  },
];
