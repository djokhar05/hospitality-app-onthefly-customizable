import handler from '../[...route]';

export default async function logout(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/prod/auth/logout' };
  return handler(req, res);
}
