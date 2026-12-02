import handler from '../[...route]';

export default async function login(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/prod/auth/login' };
  return handler(req, res);
}
