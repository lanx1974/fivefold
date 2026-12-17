// Inlines words.js into index.html so the app is a single self-contained page.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/src.html', 'utf8');
const words = fs.readFileSync(__dirname + '/words.js', 'utf8');
fs.writeFileSync(__dirname + '/index.html', src.replace('<script src="words.js"></script>', () => '<script>' + words.trim() + '</script>'));
console.log('index.html built');
