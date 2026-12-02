import { loadInputs, databaseClient, upsertBatches, writeReport, fail } from './io.mjs';
try {
  const inputs = await loadInputs();
  if (process.argv.includes('--write')) {
    const rows=inputs.catalogue.entities.map(({fame,fame_components,model_version,...row})=>row);
    await upsertBatches(databaseClient(), 'daily_entities', rows, 'id');
    console.log(`Imported ${inputs.catalogue.entities.length} entities.`);
  }
  await writeReport(inputs);
} catch (error) { fail(error); }
