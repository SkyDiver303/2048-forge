/* Inline CSS and JS into one HTML file for standalone play and dist/. */
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const jsFiles = [
  'format.js',
  'registry/icons.js',
  'registry/boards.js',
  'registry/local.js',
  'registry/global.js',
  'registry/prestige.js',
  'registry/achievements.js',
  'registry/lore.js',
  'balance.js', 'lore.js', 'engine.js', 'storage.js', 'particles.js', 'ui.js', 'main.js'
];

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8').replace(/<\/style/gi, '<\\/style');
const js = jsFiles.map(function (file) {
  return fs.readFileSync(path.join(root, 'js', file), 'utf8');
}).join('\n;\n').replace(/<\/script/gi, '<\\/script');

html = html.replace(
  '<link rel="stylesheet" href="css/styles.css">',
  '<style>\n' + css + '\n</style>'
);
const tags = jsFiles.map(function (file) { return '<script src="js/' + file + '"></script>'; }).join('\n  ');
html = html.replace(tags, '<script>\n' + js + '\n</script>');

if (html.indexOf('src="js/') !== -1) {
  console.error('build failed: a script tag was left behind');
  process.exit(1);
}

fs.mkdirSync(path.join(root, 'standalone'), { recursive: true });
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'standalone/2048-tycoon.html'), html);
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
console.log('wrote standalone/2048-tycoon.html and dist/index.html (' + html.length + ' bytes)');
