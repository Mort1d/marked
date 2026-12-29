// An embedded image is one long run of characters. Rules that repeated a group for
// every one of them used up the backtracking stack of the regex engine, and V8 threw
// "RangeError: Maximum call stack size exceeded".
const image = `data:image/png;base64,${'A'.repeat(9000000)}`;
const img = `<img src="${image}" alt="photo">`;
const options = { renderExact: true };

module.exports = [
  {
    // inline.link and block.lheading
    markdown: `![photo](${image})\n\ntext`,
    html: `<p>${img}</p>\n<p>text</p>\n`,
    options,
  },
  {
    // a destination in angle brackets
    markdown: `![photo](<${image}>)`,
    html: `<p>${img}</p>\n`,
    options,
  },
  {
    // link text
    markdown: `[![photo](${image})](/photo)`,
    html: `<p><a href="/photo">${img}</a></p>\n`,
    options,
  },
  {
    // block.def
    markdown: `![photo][image]\n\n[image]: <${image}>`,
    html: `<p>${img}</p>\n`,
    options,
  },
  {
    // block.lheadingAfterDef and inline.blockSkip
    markdown: `[a]: /b\n![photo](${image})\n*text*`,
    html: `<p>${img}\n<em>text</em></p>\n`,
    options,
  },
];
