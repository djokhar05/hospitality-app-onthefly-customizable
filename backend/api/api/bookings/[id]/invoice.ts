import handler from '../../[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/bookings/${String(req.query?.id || '')}/invoice`,
  };
  return handler(req, res);
}
