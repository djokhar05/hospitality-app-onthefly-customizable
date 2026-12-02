import handler from './[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/testimonials`,
  };
  return handler(req, res);
}
