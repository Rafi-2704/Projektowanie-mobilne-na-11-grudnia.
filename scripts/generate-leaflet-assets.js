const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const distDir = path.join(root, 'node_modules', 'leaflet', 'dist')
const outFile = path.join(root, 'src', 'infrastructure', 'map', 'leafletAssets.ts')

const { version } = require(path.join(root, 'node_modules', 'leaflet', 'package.json'))

// Znacznik </script> / </style> wewnątrz osadzonego kodu zamknąłby tag HTML.
const js = fs
	.readFileSync(path.join(distDir, 'leaflet.js'), 'utf8')
	.replace(/\/\/# sourceMappingURL=.*$/m, '')
	.replace(/<\/script/gi, '<\\/script')

const css = fs.readFileSync(path.join(distDir, 'leaflet.css'), 'utf8').replace(/<\/style/gi, '<\\/style')

const output = `/* eslint-disable */
// PLIK GENEROWANY przez scripts/generate-leaflet-assets.js – nie edytuj ręcznie.
// Źródło: leaflet@${version} (licencja BSD-2-Clause).

export const LEAFLET_VERSION = ${JSON.stringify(version)};

export const LEAFLET_JS = ${JSON.stringify(js)};

export const LEAFLET_CSS = ${JSON.stringify(css)};
`

fs.writeFileSync(outFile, output)
console.log(`Zapisano ${path.relative(root, outFile)} (leaflet ${version}, ${Math.round(output.length / 1024)} kB)`)
