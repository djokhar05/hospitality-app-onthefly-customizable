import handler from './[...route]';

export default async function scheduler(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/scheduler' };
  return handler(req, res);
}
