import handler from '../../[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/flats/${String(req.query?.id || '')}/freeup-check`,
  };
  return handler(req, res);
}
