import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { buildN02Catalog, snapshot } from './station-master-n02.mjs';

const source = process.argv[2];
if (!source || process.argv.length !== 3) throw new Error('Usage: node scripts/station-master-export-search.mjs /path/to/N02-25_Station.geojson');
const bytes = await readFile(source);
if (createHash('sha256').update(bytes).digest('hex') !== snapshot.sha256) {
  throw new Error('Unexpected N02 source checksum; verify and review any replacement before updating.');
}
const catalog = buildN02Catalog(JSON.parse(bytes));
const opNames = catalog.operators.map(operator => operator.name_ja);
const opIndexes = new Map(catalog.operators.map((op, index) => [op.id, index]));
const lineNames = catalog.lines.map(line => line.name_ja);
const lineIndexes = new Map(catalog.lines.map((line, index) => [line.id, index]));
const assignments = new Map();
for (const link of catalog.links) {
  const ids = assignments.get(link.station_id) ?? [];
  ids.push(lineIndexes.get(link.line_id));
  assignments.set(link.station_id, ids);
}
const stations = catalog.stations.map(({id, name_ja, operator_id}) =>
  [id, name_ja, opIndexes.get(operator_id), assignments.get(id)]);
const data = { source: snapshot, opNames, lineNames, stations };
await writeFile(new URL('../data/station-master-search.n02.json', import.meta.url), JSON.stringify(data) + '\n');
console.log('Exported ' + stations.length + ' station records from ' + snapshot.id);
