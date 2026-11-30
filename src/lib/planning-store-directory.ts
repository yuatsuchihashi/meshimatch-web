import path from 'node:path';

export function planningStoreDirectory(name:'schedules'|'area-polls'|'shop-polls') {
  const root=process.env.MESHIMATCH_BETA_DATA_DIR;
  if(root&&!path.isAbsolute(root))throw new Error('Beta data directory must be absolute');
  return path.join(root??path.join(process.cwd(),'.localdb'),name);
}
