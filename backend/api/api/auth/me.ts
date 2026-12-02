import handler from '../[...route]';

export default async function me(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/prod/auth/me' };
  return handler(req, res);
}
