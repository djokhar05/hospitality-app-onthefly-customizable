import handler from '../[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/admin/${String(req.query?.id || '')}`,
  };
  return handler(req, res);
}
