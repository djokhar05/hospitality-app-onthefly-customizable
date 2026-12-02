import handler from '../[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/tracking/request-otp`,
  };
  return handler(req, res);
}
