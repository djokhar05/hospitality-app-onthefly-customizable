import handler from './[...route]';

export default async function health(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/healthz' };
  return handler(req, res);
}
