import handler from './[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/housekeeping`,
  };
  return handler(req, res);
}
