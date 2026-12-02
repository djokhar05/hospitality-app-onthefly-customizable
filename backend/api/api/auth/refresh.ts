import handler from '../[...route]';

export default async function refresh(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/prod/auth/refresh' };
  return handler(req, res);
}
