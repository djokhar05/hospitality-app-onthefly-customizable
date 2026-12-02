import handler from './[...route]';

export default async function root(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/healthz' };
  return handler(req, res);
}
